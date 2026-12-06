export interface HighlightMarker {
  id: string;
  atSec: number;
  label: string;
  createdAt: string;
}

export interface VerifiedRecordingRecord {
  id: string;
  creatorUsername: string;
  roomId: string | null;
  title: string;
  gameCategory: string;
  captureSource: 'browser_display' | 'browser_camera' | 'obs_local';
  mimeType: string;
  durationSec: number;
  sizeBytes: number;
  localBlobKey: string;
  verified: boolean;
  retentionDays: number;
  highlights: HighlightMarker[];
  clipStartSec: number;
  clipEndSec: number;
  publishedPostId: string | null;
  createdAt: string;
}

export class RecordingsRepository {
  private items = new Map<string, VerifiedRecordingRecord>();

  list(creatorUsername?: string): VerifiedRecordingRecord[] {
    let all = Array.from(this.items.values());
    if (creatorUsername) {
      const target = creatorUsername.toLowerCase();
      all = all.filter((r) => r.creatorUsername.toLowerCase() === target);
    }
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  registerRecording(params: {
    id?: string;
    creatorUsername: string;
    roomId?: string | null;
    title: string;
    gameCategory?: string;
    captureSource: 'browser_display' | 'browser_camera' | 'obs_local';
    mimeType: string;
    durationSec: number;
    sizeBytes: number;
    localBlobKey: string;
    highlights?: HighlightMarker[];
  }): VerifiedRecordingRecord {
    const durationSec = Number(params.durationSec);
    const sizeBytes = Number(params.sizeBytes);
    if (!Number.isFinite(durationSec) || durationSec < 1) {
      throw new Error('Recording verification failed: duration must be at least 1 second.');
    }
    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
      throw new Error('Recording verification failed: recorded file size must be > 0 bytes.');
    }
    if (!params.localBlobKey.trim()) {
      throw new Error('Recording verification failed: missing verifiable blob storage key.');
    }

    const id = params.id?.trim() || `rec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const record: VerifiedRecordingRecord = {
      id,
      creatorUsername: params.creatorUsername.trim().slice(0, 64),
      roomId: params.roomId ?? null,
      title: params.title.trim().slice(0, 120) || 'LIVE Studio Recording',
      gameCategory: params.gameCategory?.trim().slice(0, 48) || 'Gaming',
      captureSource: params.captureSource,
      mimeType: params.mimeType.trim().slice(0, 64) || 'video/webm',
      durationSec: Math.round(durationSec),
      sizeBytes: Math.round(sizeBytes),
      localBlobKey: params.localBlobKey.trim(),
      verified: true,
      retentionDays: 30,
      highlights: Array.isArray(params.highlights) ? params.highlights.slice(0, 50) : [],
      clipStartSec: 0,
      clipEndSec: Math.min(Math.round(durationSec), 60),
      publishedPostId: null,
      createdAt: new Date().toISOString(),
    };

    this.items.set(id, record);
    return record;
  }

  addHighlight(recordingId: string, atSec: number, label: string): VerifiedRecordingRecord {
    const rec = this.items.get(recordingId);
    if (!rec) throw new Error('Recording not found.');
    const safeSec = Math.max(0, Math.min(rec.durationSec, Math.round(atSec)));
    rec.highlights.push({
      id: `hl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      atSec: safeSec,
      label: label.trim().slice(0, 80) || `Highlight @ ${safeSec}s`,
      createdAt: new Date().toISOString(),
    });
    return rec;
  }

  updateTrim(recordingId: string, clipStartSec: number, clipEndSec: number): VerifiedRecordingRecord {
    const rec = this.items.get(recordingId);
    if (!rec) throw new Error('Recording not found.');
    const start = Math.max(0, Math.min(rec.durationSec - 1, Math.round(clipStartSec)));
    const end = Math.max(start + 1, Math.min(rec.durationSec, Math.round(clipEndSec)));
    rec.clipStartSec = start;
    rec.clipEndSec = end;
    return rec;
  }

  markPublished(recordingId: string, postId: string): VerifiedRecordingRecord {
    const rec = this.items.get(recordingId);
    if (!rec) throw new Error('Recording not found.');
    rec.publishedPostId = postId;
    return rec;
  }

  deleteRecording(recordingId: string): boolean {
    return this.items.delete(recordingId);
  }
}

export const recordingsRepo = new RecordingsRepository();

import { registerStore } from './jsonStore.ts';
registerStore({
  name: 'recordings',
  dump: () => ({ items: Array.from((recordingsRepo as any).items.entries()) }),
  restore: (d: any) => {
    if (d?.items) (recordingsRepo as any).items = new Map(d.items);
    return true;
  },
});
