export interface MediaEndpoints {
  provider: 'mediamtx';
  streamKeyMasked: string;
  whipPublishUrl: string;
  whepPlaybackUrl: string;
  hlsPlaybackUrl: string;
  rtmpIngestServerUrl: string;
  rtspUrl: string;
  requiresExternalMediaServer: true;
}

export interface MediaMtxProbeResult {
  reachable: boolean;
  provider: 'mediamtx';
  apiUrl: string;
  activePathsCount: number;
  activePathNames: string[];
  latencyMs: number | null;
  checkedAt: string;
  detail: string;
}

const BLOCKED_PROBE_HOSTS = new Set([
  '169.254.169.254',
  'metadata.google.internal',
  'metadata.goog',
]);

export function sanitizeProbeHost(rawHost?: string): string {
  const cleaned = String(rawHost ?? '127.0.0.1')
    .trim()
    .replace(/^https?:\/\//i, '')
    .split('/')[0]
    .split(':')[0]
    .toLowerCase();
  if (!cleaned || BLOCKED_PROBE_HOSTS.has(cleaned)) {
    return '127.0.0.1';
  }
  if (!/^[a-z0-9.-]{1,120}$/.test(cleaned)) {
    return '127.0.0.1';
  }
  return cleaned;
}

export function maskStreamKey(streamKey: string): string {
  if (!streamKey || streamKey.length <= 8) return '••••••••';
  return `${streamKey.slice(0, 4)}••••${streamKey.slice(-4)}`;
}

export class MediaMtxAdapter {
  buildEndpoints(params: {
    streamPath: string;
    host?: string;
    useTls?: boolean;
    webrtcPort?: number;
    hlsPort?: number;
    rtmpPort?: number;
    rtspPort?: number;
    ingestToken?: string;
    includeRawToken?: boolean;
  }): MediaEndpoints {
    const host = sanitizeProbeHost(params.host || process.env.MEDIAMTX_PUBLIC_HOST || '127.0.0.1');
    const httpProto = params.useTls ? 'https' : 'http';
    const webrtcPort = params.webrtcPort ?? 8889;
    const hlsPort = params.hlsPort ?? 8888;
    const rtmpPort = params.rtmpPort ?? 1935;
    const rtspPort = params.rtspPort ?? 8554;
    const safePath = encodeURIComponent(params.streamPath.replace(/[^a-zA-Z0-9_-]/g, '_'));
    const tokenSuffix =
      params.includeRawToken && params.ingestToken
        ? `?token=${encodeURIComponent(params.ingestToken)}`
        : '';

    return {
      provider: 'mediamtx',
      streamKeyMasked: maskStreamKey(params.ingestToken || safePath),
      whipPublishUrl: `${httpProto}://${host}:${webrtcPort}/${safePath}/whip${tokenSuffix}`,
      whepPlaybackUrl: `${httpProto}://${host}:${webrtcPort}/${safePath}/whep`,
      hlsPlaybackUrl: `${httpProto}://${host}:${hlsPort}/${safePath}/index.m3u8`,
      rtmpIngestServerUrl: `rtmp://${host}:${rtmpPort}/${safePath}`,
      rtspUrl: `rtsp://${host}:${rtspPort}/${safePath}`,
      requiresExternalMediaServer: true,
    };
  }

  async probeControlApi(options?: {
    host?: string;
    apiPort?: number;
    useTls?: boolean;
    timeoutMs?: number;
  }): Promise<MediaMtxProbeResult> {
    const envUrl = process.env.MEDIAMTX_API_URL?.trim();
    const host = sanitizeProbeHost(options?.host);
    const apiPort = Math.min(65535, Math.max(1, Number(options?.apiPort ?? 9997)));
    const proto = options?.useTls ? 'https' : 'http';
    const baseUrl = envUrl ? envUrl.replace(/\/+$/, '') : `${proto}://${host}:${apiPort}`;
    const targetUrl = `${baseUrl}/v3/paths/list`;
    const checkedAt = new Date().toISOString();

    const startedAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options?.timeoutMs ?? 1500);

    try {
      const resp = await fetch(targetUrl, {
        method: 'GET',
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      const latencyMs = Date.now() - startedAt;
      if (!resp.ok) {
        return {
          reachable: false,
          provider: 'mediamtx',
          apiUrl: targetUrl,
          activePathsCount: 0,
          activePathNames: [],
          latencyMs,
          checkedAt,
          detail: `MediaMTX Control API responded HTTP ${resp.status}.`,
        };
      }
      const data = (await resp.json()) as {
        items?: Array<{ name?: string; ready?: boolean }>;
      };
      const items = Array.isArray(data.items) ? data.items : [];
      return {
        reachable: true,
        provider: 'mediamtx',
        apiUrl: targetUrl,
        activePathsCount: items.length,
        activePathNames: items
          .map((it) => String(it.name ?? ''))
          .filter(Boolean)
          .slice(0, 20),
        latencyMs,
        checkedAt,
        detail: `MediaMTX reachable (${items.length} active path${items.length === 1 ? '' : 's'}).`,
      };
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'AbortError'
          ? 'Timed out connecting to MediaMTX Control API.'
          : 'MediaMTX daemon not reachable from this server.';
      return {
        reachable: false,
        provider: 'mediamtx',
        apiUrl: targetUrl,
        activePathsCount: 0,
        activePathNames: [],
        latencyMs: null,
        checkedAt,
        detail: msg,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

export const mediaMtxAdapter = new MediaMtxAdapter();
