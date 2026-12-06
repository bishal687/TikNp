export interface ObsSceneInfo {
  sceneName: string;
  sceneUuid?: string;
}

export interface ObsStatusSnapshot {
  connected: boolean;
  connecting: boolean;
  obsVersion: string | null;
  obsWebSocketVersion: string | null;
  scenes: ObsSceneInfo[];
  currentProgramScene: string | null;
  streamingActive: boolean;
  recordingActive: boolean;
  outputBytes: number;
  droppedFrames: number;
  lastError: string | null;
}

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);

export function isLoopbackHost(host: string): boolean {
  const clean = String(host || '').trim().toLowerCase();
  return LOOPBACK_HOSTS.has(clean);
}

export function validateObsLoopbackUrl(rawHost: string, rawPort: number): {
  valid: boolean;
  url?: string;
  error?: string;
} {
  const host = String(rawHost || '127.0.0.1').trim().toLowerCase();
  if (!isLoopbackHost(host)) {
    return {
      valid: false,
      error:
        'Security policy blocks non-local OBS connections. Use 127.0.0.1 or localhost only.',
    };
  }
  const port = Math.floor(Number(rawPort));
  if (!Number.isFinite(port) || port < 1 || port > 65535) {
    return { valid: false, error: 'OBS WebSocket port must be between 1 and 65535.' };
  }
  const formattedHost = host === '::1' ? '[::1]' : host;
  return { valid: true, url: `ws://${formattedHost}:${port}` };
}

async function sha256Base64(input: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('WebCrypto subtle SHA-256 is required for OBS WebSocket v5 authentication.');
  }
  const bytes = new TextEncoder().encode(input);
  const digest = await subtle.digest('SHA-256', bytes);
  const arr = new Uint8Array(digest);
  let binary = '';
  for (let i = 0; i < arr.length; i += 1) {
    binary += String.fromCharCode(arr[i]);
  }
  return btoa(binary);
}

/**
 * Official OBS WebSocket v5 Challenge-Response Auth:
 * secret = Base64(SHA256(password + salt))
 * auth   = Base64(SHA256(secret + challenge))
 */
export async function computeObsWebSocketAuthDigest(
  password: string,
  salt: string,
  challenge: string
): Promise<string> {
  const base64Secret = await sha256Base64(`${password}${salt}`);
  return sha256Base64(`${base64Secret}${challenge}`);
}

export class LocalObsWebSocketClient {
  private ws: WebSocket | null = null;
  private pending = new Map<
    string,
    { resolve: (data: Record<string, unknown>) => void; reject: (err: Error) => void }
  >();
  private reqCounter = 0;
  private state: ObsStatusSnapshot = {
    connected: false,
    connecting: false,
    obsVersion: null,
    obsWebSocketVersion: null,
    scenes: [],
    currentProgramScene: null,
    streamingActive: false,
    recordingActive: false,
    outputBytes: 0,
    droppedFrames: 0,
    lastError: null,
  };
  private listeners = new Set<(snapshot: ObsStatusSnapshot) => void>();

  subscribe(fn: (snapshot: ObsStatusSnapshot) => void): () => void {
    this.listeners.add(fn);
    fn({ ...this.state });
    return () => {
      this.listeners.delete(fn);
    };
  }

  private update(patch: Partial<ObsStatusSnapshot>) {
    this.state = { ...this.state, ...patch };
    const copy = { ...this.state };
    this.listeners.forEach((fn) => fn(copy));
  }

  getSnapshot(): ObsStatusSnapshot {
    return { ...this.state };
  }

  async connect(params: { host: string; port: number; password: string }): Promise<void> {
    const check = validateObsLoopbackUrl(params.host, params.port);
    if (!check.valid || !check.url) {
      this.update({ connected: false, connecting: false, lastError: check.error ?? 'Invalid host' });
      throw new Error(check.error);
    }
    if (!params.password.trim()) {
      const msg = 'OBS WebSocket authentication password is required (unauthenticated mode blocked).';
      this.update({ connected: false, connecting: false, lastError: msg });
      throw new Error(msg);
    }

    this.disconnect();
    this.update({ connecting: true, lastError: null });

    return new Promise<void>((resolve, reject) => {
      let settled = false;
      let ws: WebSocket;
      try {
        ws = new WebSocket(check.url!, 'obswebsocket.json');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to open OBS WebSocket.';
        this.update({ connected: false, connecting: false, lastError: msg });
        reject(new Error(msg));
        return;
      }

      this.ws = ws;
      const timeout = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          this.disconnect();
          const msg =
            'OBS WebSocket not reachable on localhost. Ensure OBS Studio v28+ is open with WebSocket Server enabled.';
          this.update({ lastError: msg });
          reject(new Error(msg));
        }
      }, 4500);

      ws.onmessage = async (evt) => {
        try {
          const msg = JSON.parse(String(evt.data)) as {
            op: number;
            d: Record<string, unknown>;
          };

          if (msg.op === 0) {
            // Op 0: Hello
            const d = msg.d;
            const rpcVersion = Number(d.rpcVersion ?? 1);
            const obsWebSocketVersion = String(d.obsWebSocketVersion ?? '5.x');
            const auth = d.authentication as { challenge?: string; salt?: string } | undefined;
            if (!auth?.challenge || !auth?.salt) {
              settled = true;
              window.clearTimeout(timeout);
              this.disconnect();
              const errMsg =
                'OBS WebSocket Server Authentication is disabled. Enable OBS authentication before connecting.';
              this.update({ lastError: errMsg });
              reject(new Error(errMsg));
              return;
            }
            const authentication = await computeObsWebSocketAuthDigest(
              params.password,
              auth.salt,
              auth.challenge
            );
            ws.send(
              JSON.stringify({
                op: 1,
                d: {
                  rpcVersion,
                  authentication,
                  eventSubscriptions: 1 << 2 | (1 << 6), // Scenes + Outputs
                },
              })
            );
            this.update({ obsWebSocketVersion });
          } else if (msg.op === 2) {
            // Op 2: Identified
            if (!settled) {
              settled = true;
              window.clearTimeout(timeout);
            }
            this.update({ connected: true, connecting: false, lastError: null });
            void this.refreshAll();
            resolve();
          } else if (msg.op === 7) {
            // Op 7: RequestResponse
            const d = msg.d;
            const requestId = String(d.requestId ?? '');
            const reqEntry = this.pending.get(requestId);
            if (reqEntry) {
              this.pending.delete(requestId);
              const status = d.requestStatus as { result?: boolean; comment?: string; code?: number } | undefined;
              if (status?.result) {
                reqEntry.resolve((d.responseData as Record<string, unknown>) ?? {});
              } else {
                reqEntry.reject(
                  new Error(status?.comment || `OBS request failed (code ${status?.code ?? 'unknown'})`)
                );
              }
            }
          } else if (msg.op === 5) {
            // Op 5: Event
            const eventType = String(msg.d?.eventType ?? '');
            const eventData = (msg.d?.eventData as Record<string, unknown>) ?? {};
            if (eventType === 'CurrentProgramSceneChanged' && typeof eventData.sceneName === 'string') {
              this.update({ currentProgramScene: eventData.sceneName });
            } else if (eventType === 'StreamStateChanged') {
              this.update({ streamingActive: Boolean(eventData.outputActive) });
            } else if (eventType === 'RecordStateChanged') {
              this.update({ recordingActive: Boolean(eventData.outputActive) });
            }
          }
        } catch (err) {
          if (!settled) {
            settled = true;
            window.clearTimeout(timeout);
            reject(err instanceof Error ? err : new Error('OBS message error'));
          }
        }
      };

      ws.onerror = () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timeout);
          const msg =
            'Cannot reach local OBS WebSocket. Make sure OBS Studio desktop app is running with WebSocket enabled.';
          this.update({ connected: false, connecting: false, lastError: msg });
          reject(new Error(msg));
        }
      };

      ws.onclose = (ev) => {
        const authFailed = ev.code === 4009;
        const msg = authFailed
          ? 'OBS WebSocket authentication failed. Check your OBS password.'
          : ev.reason || this.state.lastError;
        this.ws = null;
        this.pending.forEach((p) => p.reject(new Error('OBS WebSocket closed.')));
        this.pending.clear();
        this.update({
          connected: false,
          connecting: false,
          lastError: msg || null,
        });
        if (!settled) {
          settled = true;
          window.clearTimeout(timeout);
          reject(new Error(msg || 'OBS WebSocket connection closed.'));
        }
      };
    });
  }

  disconnect() {
    if (this.ws) {
      try {
        this.ws.close(1000, 'User disconnected');
      } catch {
        // Ignore close error
      }
      this.ws = null;
    }
    this.pending.clear();
    this.update({
      connected: false,
      connecting: false,
      scenes: [],
      currentProgramScene: null,
      streamingActive: false,
      recordingActive: false,
      obsVersion: null,
      lastError: null,
    });
  }

  async callRequest(requestType: string, requestData?: Record<string, unknown>): Promise<Record<string, unknown>> {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error('OBS WebSocket is not connected.');
    }
    const requestId = `AVYRA_obs_${++this.reqCounter}`;
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => {
        this.pending.delete(requestId);
        reject(new Error(`OBS request timed out: ${requestType}`));
      }, 4000);
      this.pending.set(requestId, {
        resolve: (data) => {
          window.clearTimeout(timer);
          resolve(data);
        },
        reject: (err) => {
          window.clearTimeout(timer);
          reject(err);
        },
      });
      this.ws!.send(
        JSON.stringify({
          op: 6,
          d: { requestType, requestId, requestData },
        })
      );
    });
  }

  async refreshAll(): Promise<void> {
    if (!this.state.connected) return;
    try {
      const [ver, sceneData, streamStatus, recordStatus] = await Promise.all([
        this.callRequest('GetVersion'),
        this.callRequest('GetSceneList'),
        this.callRequest('GetStreamStatus'),
        this.callRequest('GetRecordStatus'),
      ]);
      const rawScenes = Array.isArray(sceneData.scenes) ? sceneData.scenes : [];
      const scenes: ObsSceneInfo[] = rawScenes
        .map((s) => {
          const item = s as { sceneName?: string; sceneUuid?: string };
          return { sceneName: String(item.sceneName ?? ''), sceneUuid: item.sceneUuid };
        })
        .filter((s) => Boolean(s.sceneName))
        .reverse();

      this.update({
        obsVersion: String(ver.obsVersion ?? 'OBS'),
        scenes,
        currentProgramScene:
          typeof sceneData.currentProgramSceneName === 'string'
            ? sceneData.currentProgramSceneName
            : null,
        streamingActive: Boolean(streamStatus.outputActive),
        outputBytes: Number(streamStatus.outputBytes ?? 0),
        droppedFrames: Number(streamStatus.outputSkippedFrames ?? 0),
        recordingActive: Boolean(recordStatus.outputActive),
      });
    } catch (err) {
      this.update({
        lastError: err instanceof Error ? err.message : 'Failed reading OBS status.',
      });
    }
  }

  async setCurrentScene(sceneName: string): Promise<void> {
    await this.callRequest('SetCurrentProgramScene', { sceneName });
    this.update({ currentProgramScene: sceneName });
  }

  async toggleStream(): Promise<boolean> {
    if (this.state.streamingActive) {
      await this.callRequest('StopStream');
      this.update({ streamingActive: false });
      return false;
    }
    await this.callRequest('StartStream');
    this.update({ streamingActive: true });
    return true;
  }

  async toggleRecord(): Promise<boolean> {
    if (this.state.recordingActive) {
      await this.callRequest('StopRecord');
      this.update({ recordingActive: false });
      return false;
    }
    await this.callRequest('StartRecord');
    this.update({ recordingActive: true });
    return true;
  }
}

export const localObsClient = new LocalObsWebSocketClient();

