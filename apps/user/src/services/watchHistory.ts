import type { VideoPost } from '../types/AVYRA';

export interface WatchHistoryItem {
  postId: string;
  caption: string;
  creatorUsername: string;
  creatorDisplayName: string;
  genreKey: string;
  soundTitle: string;
  watchedAt: number;
}

export interface SupportTicketItem {
  id: string;
  category: 'bug' | 'account' | 'payments' | 'safety' | 'creator' | 'privacy';
  subject: string;
  details: string;
  status: 'Submitted' | 'Under Review';
  createdAt: number;
}

export interface LegalAcceptanceRecord {
  termsVersion: string;
  privacyVersion: string;
  acceptedAt: number;
}

const WATCH_HISTORY_KEY = 'AVYRA_watch_history_v1';
const SUPPORT_TICKETS_KEY = 'AVYRA_support_tickets_v1';
const LEGAL_ACCEPTANCE_KEY = 'AVYRA_legal_acceptance_v1';
const MAX_WATCH_HISTORY = 120;

export const CURRENT_TERMS_VERSION = '2026-06';
export const CURRENT_PRIVACY_VERSION = '2026-06';

export function readWatchHistory(): WatchHistoryItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(WATCH_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WatchHistoryItem[]) : [];
  } catch {
    return [];
  }
}

export function recordVideoWatch(post: Pick<
  VideoPost,
  'id' | 'caption' | 'creatorUsername' | 'creatorDisplayName' | 'genreKey' | 'soundTitle'
>): void {
  if (typeof window === 'undefined' || !post?.id) return;
  try {
    const existing = readWatchHistory().filter((item) => item.postId !== post.id);
    const next: WatchHistoryItem[] = [
      {
        postId: post.id,
        caption: post.caption,
        creatorUsername: post.creatorUsername,
        creatorDisplayName: post.creatorDisplayName,
        genreKey: post.genreKey,
        soundTitle: post.soundTitle,
        watchedAt: Date.now(),
      },
      ...existing,
    ].slice(0, MAX_WATCH_HISTORY);
    window.localStorage.setItem(WATCH_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function removeWatchHistoryItem(postId: string): WatchHistoryItem[] {
  const next = readWatchHistory().filter((item) => item.postId !== postId);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(WATCH_HISTORY_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function clearWatchHistory(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(WATCH_HISTORY_KEY);
  } catch {
    // Ignore
  }
}

export function readSupportTickets(): SupportTicketItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SUPPORT_TICKETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SupportTicketItem[]) : [];
  } catch {
    return [];
  }
}

export function createSupportTicket(
  input: Pick<SupportTicketItem, 'category' | 'subject' | 'details'>
): SupportTicketItem[] {
  const item: SupportTicketItem = {
    id: `tkt_${Date.now().toString(36)}`,
    category: input.category,
    subject: input.subject.trim(),
    details: input.details.trim(),
    status: 'Submitted',
    createdAt: Date.now(),
  };
  const next = [item, ...readSupportTickets()].slice(0, 40);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SUPPORT_TICKETS_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }
  return next;
}

export function readLegalAcceptance(): LegalAcceptanceRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LEGAL_ACCEPTANCE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LegalAcceptanceRecord;
  } catch {
    return null;
  }
}

export function saveLegalAcceptance(): LegalAcceptanceRecord {
  const record: LegalAcceptanceRecord = {
    termsVersion: CURRENT_TERMS_VERSION,
    privacyVersion: CURRENT_PRIVACY_VERSION,
    acceptedAt: Date.now(),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LEGAL_ACCEPTANCE_KEY, JSON.stringify(record));
    } catch {
      // Ignore
    }
  }
  return record;
}
