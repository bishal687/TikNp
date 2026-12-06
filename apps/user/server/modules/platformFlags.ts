export interface FeatureFlag {
  key: string;
  label: string;
  description: string;
  enabled: boolean;
  category: 'live' | 'gaming' | 'battle' | 'gifts' | 'ai' | 'platform';
  environmentScope: 'all' | 'desktop' | 'web' | 'mobile';
  updatedAt: string;
  updatedBy: string;
}

export interface FlagAuditEntry {
  id: string;
  flagKey: string;
  previousValue: boolean;
  nextValue: boolean;
  actor: string;
  timestamp: string;
}

const DEFAULT_FLAGS: FeatureFlag[] = [
  {
    key: 'gaming_live_studio',
    label: 'Gaming LIVE Studio',
    description: 'Desktop 3-zone Gaming LIVE workspace, display capture, and stream presets.',
    enabled: true,
    category: 'gaming',
    environmentScope: 'all',
    updatedAt: '2026-12-05T00:00:00.000Z',
    updatedBy: 'system',
  },
  {
    key: 'obs_websocket_adapter',
    label: 'OBS WebSocket v5 Companion',
    description: 'Localhost-only authenticated OBS WebSocket v5 scene & stream adapter.',
    enabled: true,
    category: 'gaming',
    environmentScope: 'desktop',
    updatedAt: '2026-12-05T00:00:00.000Z',
    updatedBy: 'system',
  },
  {
    key: 'browser_screen_capture',
    label: 'Browser Screen & Window Share',
    description: 'Web getDisplayMedia + webcam compositor and WebRTC WHIP publish flow.',
    enabled: true,
    category: 'live',
    environmentScope: 'web',
    updatedAt: '2026-12-05T00:00:00.000Z',
    updatedBy: 'system',
  },
  {
    key: 'cross_room_pk_option_b',
    label: 'Cross-Room PK Battle (Option B)',
    description: 'Server-authoritative PK battle pairing two independent LIVE rooms.',
    enabled: true,
    category: 'battle',
    environmentScope: 'all',
    updatedAt: '2026-12-05T00:00:00.000Z',
    updatedBy: 'system',
  },
  {
    key: 'recordings_clips_library',
    label: 'Recordings & Clips Workflow',
    description: 'Verified browser MediaRecorder session capture, highlight markers, and clip library.',
    enabled: true,
    category: 'gaming',
    environmentScope: 'all',
    updatedAt: '2026-12-05T00:00:00.000Z',
    updatedBy: 'system',
  },
  {
    key: 'ai_live_copilot',
    label: 'AI LIVE Copilot',
    description: 'Server-proxied Gemini LIVE assistant for titles, tags, and moderation hints.',
    enabled: true,
    category: 'ai',
    environmentScope: 'all',
    updatedAt: '2026-12-05T00:00:00.000Z',
    updatedBy: 'system',
  },
  {
    key: 'scheduled_festive_gifts',
    label: 'Scheduled Festive Autonomous Gifts',
    description: 'BS/AD Nepal festival scheduler and autonomous gift evaluation guardrails.',
    enabled: true,
    category: 'gifts',
    environmentScope: 'all',
    updatedAt: '2026-12-05T00:00:00.000Z',
    updatedBy: 'system',
  },
];

export class PlatformFlagRegistry {
  private flags = new Map<string, FeatureFlag>();
  private auditTrail: FlagAuditEntry[] = [];

  constructor(initialFlags: FeatureFlag[] = DEFAULT_FLAGS) {
    for (const f of initialFlags) {
      this.flags.set(f.key, { ...f });
    }
  }

  getAllFlags(): FeatureFlag[] {
    return Array.from(this.flags.values()).map((f) => ({ ...f }));
  }

  getPublicFlagMap(): Record<string, boolean> {
    const out: Record<string, boolean> = {};
    for (const [k, v] of this.flags.entries()) {
      out[k] = v.enabled;
    }
    return out;
  }

  isEnabled(key: string): boolean {
    return this.flags.get(key)?.enabled ?? false;
  }

  updateFlag(key: string, enabled: boolean, actor: string): FeatureFlag {
    const existing = this.flags.get(key);
    if (!existing) {
      throw new Error(`Unknown feature flag: ${key}`);
    }
    const previousValue = existing.enabled;
    const now = new Date().toISOString();
    const updated: FeatureFlag = {
      ...existing,
      enabled: Boolean(enabled),
      updatedAt: now,
      updatedBy: actor,
    };
    this.flags.set(key, updated);
    this.auditTrail.unshift({
      id: `flag_audit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      flagKey: key,
      previousValue,
      nextValue: updated.enabled,
      actor,
      timestamp: now,
    });
    if (this.auditTrail.length > 100) {
      this.auditTrail.length = 100;
    }
    return { ...updated };
  }

  getAuditTrail(): FlagAuditEntry[] {
    return this.auditTrail.map((e) => ({ ...e }));
  }
}

export const platformFlags = new PlatformFlagRegistry();

import { registerStore } from './jsonStore.ts';
registerStore({
  name: 'platform-flags',
  dump: () => ({
    flags: Array.from((platformFlags as any).flags.entries()),
    auditTrail: (platformFlags as any).auditTrail,
  }),
  restore: (d: any) => {
    if (d?.flags) (platformFlags as any).flags = new Map(d.flags);
    if (Array.isArray(d?.auditTrail)) (platformFlags as any).auditTrail = d.auditTrail;
    return true;
  },
});
