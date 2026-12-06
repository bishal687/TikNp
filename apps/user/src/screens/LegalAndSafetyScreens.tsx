import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  FileText,
  HelpCircle,
  History,
  Lock,
  Play,
  QrCode,
  Scale,
  Send,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type { AppRoute, LegalDocTab } from '../types/AVYRA';
import { useAVYRA } from '../context/AVYRAContext';
import { getGenreCoverUrl } from '../data/seedData';
import {
  AVYRAButton,
  AVYRAPageHeader,
  AVYRATabs,
} from '../components/DesignSystem';
import { AVYRAEmptyState, CreatorAvatar } from '../components/CommonComponents';
import {
  clearWatchHistory,
  createSupportTicket,
  CURRENT_PRIVACY_VERSION,
  CURRENT_TERMS_VERSION,
  readLegalAcceptance,
  readSupportTickets,
  readWatchHistory,
  removeWatchHistoryItem,
  saveLegalAcceptance,
  type SupportTicketItem,
  type WatchHistoryItem,
} from '../services/watchHistory';

interface LegalSection {
  id: string;
  heading: string;
  summary: string;
  paragraphs: string[];
}

const LEGAL_DOC_CONTENT: Record<
  LegalDocTab,
  {
    title: string;
    subtitle: string;
    version: string;
    updatedLabel: string;
    sections: LegalSection[];
  }
> = {
  terms: {
    title: 'Terms of Service',
    subtitle: 'Rules for using AVYRA Short Videos, LIVE Streaming, PK Battles & Wallet Services',
    version: CURRENT_TERMS_VERSION,
    updatedLabel: 'Effective June 2026',
    sections: [
      {
        id: 'eligibility',
        heading: '1. Eligibility & Account Responsibilities',
        summary: 'You must be at least 13 years old to browse and 18+ to purchase Coins or receive creator payouts.',
        paragraphs: [
          'By creating an account or accessing AVYRA, you confirm that you are at least 13 years of age (or the minimum legal age in your jurisdiction) and legally capable of entering into these Terms.',
          'Creator monetization, Virtual Coin recharges (Khalti / eSewa / ConnectIPS), LIVE Gift host payouts, and brand marketplace campaigns require users to be at least 18 years old and complete identity verification where applicable.',
          'You are responsible for keeping your login credentials and active sessions secure and for all activity conducted through your account.',
        ],
      },
      {
        id: 'content-license',
        heading: '2. Your Content & Platform License',
        summary: 'You keep ownership of your videos and sounds; you grant AVYRA permission to host, stream, and format them.',
        paragraphs: [
          'You retain full ownership of the original short videos, LIVE broadcasts, audio tracks, thumbnails, and captions you upload or create on AVYRA.',
          'By publishing public content, you grant AVYRA a non-exclusive, royalty-free, worldwide license to host, transcode, distribute, display, and allow Duets, Stitch/Reactions, or Playlist curation strictly inside the platform.',
          'When you delete a published post or permanently delete your account, AVYRA schedules removal of stored media files and indexes within our standard deletion window.',
        ],
      },
      {
        id: 'virtual-economy',
        heading: '3. Virtual Coins, Gifts & Creator Withdrawals',
        summary: 'Virtual Coins hold no real-world currency value and are generally non-refundable once delivered.',
        paragraphs: [
          'AVYRA Coins are digital entertainment credits redeemable solely for in-app Virtual Gifts on Short Videos and LIVE/PK streams. Coins are not bank deposits, legal tender, or transferable outside the platform.',
          'All Coin purchases via Khalti, eSewa, or ConnectIPS display the exact NPR total, base Coins, bonus Coins, and applicable service fees before checkout confirmation.',
          'Creator revenue shares apply when Virtual Gifts are received by eligible hosts. Payout withdrawals remain subject to anti-fraud review, minimum payout thresholds, and verification under Nepal NRB/AML rules.',
        ],
      },
      {
        id: 'conduct',
        heading: '4. Prohibited Conduct & Enforcement',
        summary: 'Automated scraping, impersonation, coin-laundering, and abusive streams lead to immediate suspension.',
        paragraphs: [
          'You may not upload illegal content, non-consensual imagery, hate speech, harassment, sexually explicit material, or deceptive financial scams, nor circumvent moderation controls using alternate accounts.',
          'Coordinated artificial engagement, fake gift loops, self-gifting for money-laundering, and unauthorized third-party bots are strictly prohibited and may result in forfeiture of pending balances and permanent termination.',
        ],
      },
      {
        id: 'termination-law',
        heading: '5. Account Termination & Governing Law',
        summary: 'You may deactivate or delete your account anytime in Settings; disputes follow applicable Nepal law.',
        paragraphs: [
          'You can temporarily deactivate or permanently delete your account at any time from Settings -> Account Lifecycle.',
          'These Terms are governed by the laws of Nepal, including the Electronic Transactions Act and applicable consumer protection statutes, without prejudice to mandatory local consumer protections.',
        ],
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'How AVYRA collects, uses, secures, and lets you control your personal information',
    version: CURRENT_PRIVACY_VERSION,
    updatedLabel: 'Effective June 2026',
    sections: [
      {
        id: 'data-collected',
        heading: '1. Information We Collect',
        summary: 'Profile details, created videos/messages, engagement signals, and basic device session metadata.',
        paragraphs: [
          'Account & Profile Data: Display name, @username, email or phone handle, optional bio, location tag, and social links you choose to publish.',
          'Content & Activity: Short videos, drafts, comments, LIVE chat messages, direct messages, watch history, liked/saved posts, and playlist collections.',
          'Transaction Records: Coin recharge receipts, payment provider reference IDs (Khalti/eSewa), gift ledgers, and creator payout eligibility metadata. AVYRA never stores raw banking passwords or card PINs.',
        ],
      },
      {
        id: 'permissions',
        heading: '2. Camera, Microphone, Storage & Offline Cache',
        summary: 'Hardware permissions are only requested when you explicitly shoot Shorts, record screen, or Go LIVE.',
        paragraphs: [
          'Camera and Microphone permissions are requested strictly on demand when opening Create Studio or LIVE Studio. You can browse Feeds, Discover, Wallet, and Inbox without enabling camera or microphone.',
          'Offline PWA storage and browser IndexedDB store locally cached clips and your recorded Gaming Studio clips only on your device until you choose to publish or delete them.',
        ],
      },
      {
        id: 'sharing',
        heading: '3. How We Use & Share Data',
        summary: 'We never sell your personal data. Sharing is limited to payment verification, safety moderation, and legal orders.',
        paragraphs: [
          'We process telemetry and engagement signals to rank your For You and Following feeds, filter blocked keywords, enforce responsible daily gifting guardrails, and detect account takeover attempts.',
          'We share strictly necessary transaction parameters with licensed payment partners (Khalti, eSewa) when you initiate a Coin recharge or Creator Payout.',
        ],
      },
      {
        id: 'controls',
        heading: '4. Your Privacy Controls & Data Deletion',
        summary: 'Switch to a Private Account, manage comment filters, clear watch history, revoke device sessions, or delete your account.',
        paragraphs: [
          'In Settings -> Privacy & Safety, you can toggle Private Account, limit comments and Duets, block/unblock creators, manage muted keywords, and clear your Watch History.',
          'Permanent Account Deletion clears your personal profile identifiers, active sessions, and local caches immediately on confirmation.',
        ],
      },
    ],
  },
  guidelines: {
    title: 'Community Guidelines',
    subtitle: 'Keeping AVYRA safe, creative, and respectful for every viewer and creator',
    version: CURRENT_TERMS_VERSION,
    updatedLabel: 'Updated June 2026',
    sections: [
      {
        id: 'safety-zero-tolerance',
        heading: '1. Zero Tolerance Safety Standards',
        summary: 'No child exploitation, self-harm encouragement, graphic violence, or credible threats.',
        paragraphs: [
          'AVYRA enforces zero tolerance against child sexual abuse or exploitation (CSAE), suicide or self-harm encouragement, non-consensual intimate content, human trafficking, and graphic violence.',
          'Sensitive stunts or intense themes must not pose real-world danger to minors or encourage hazardous challenges.',
        ],
      },
      {
        id: 'respectful-community',
        heading: '2. Anti-Harassment & Civic Integrity',
        summary: 'Debate ideas freely without slurs, doxxing, impersonation, or targeted brigading.',
        paragraphs: [
          'We remove hate speech targeting protected characteristics, coordinated harassment, doxxing of private addresses or phone numbers, and malicious impersonation.',
          'Use Creator Safety Center in Settings to set blocked comment keywords, LIVE slow-mode intervals, and trusted channel moderators.',
        ],
      },
      {
        id: 'appeals-process',
        heading: '3. Attribution, AI Disclosures & Appeals',
        summary: 'Credit original sounds and creators; appeal any moderation mistake in Appeals Center.',
        paragraphs: [
          'Disclose synthetic or AI-altered media when depicting realistic people or news events, and respect audio and video copyright.',
          'If your clip or comment is flagged in error, submit an ownership or context appeal from Content Appeals Center for human review.',
        ],
      },
    ],
  },
  coins: {
    title: 'Coins & Gift Policy',
    subtitle: 'Transparent pricing, creator revenue split, and responsible gifting guardrails',
    version: CURRENT_TERMS_VERSION,
    updatedLabel: 'Updated June 2026',
    sections: [
      {
        id: 'pricing-fees',
        heading: '1. Coin Packs, Pricing & 10% Platform Fee',
        summary: '10% service margin is shown transparently prior to checkout and in every wallet ledger entry.',
        paragraphs: [
          'Coin recharges display NPR total cost, base Coins, promotional bonus Coins, and applicable platform processing fees before payment authorization.',
          'Autonomous Scheduled Gifts respect user-configured Daily Gift Quota caps (100 to 50,000 Coins/day) to prevent accidental overspending.',
        ],
      },
      {
        id: 'creator-split',
        heading: '2. Creator Revenue Share & Withdrawals',
        summary: 'Creators earn credited Coins on qualifying Short Feed, LIVE, and PK Battle gifts.',
        paragraphs: [
          'Creator earnings become withdrawable via eSewa, Khalti, or ConnectIPS bank transfer once your account clears minimum withdrawal thresholds and identity verification checks.',
          'Pending earnings under fraud or chargeback investigation are held temporarily until settlement completes.',
        ],
      },
    ],
  },
};

export const LegalDocumentsScreen: React.FC<{
  initialTab?: LegalDocTab;
  onBack: () => void;
  onNavigate?: (route: AppRoute) => void;
}> = ({ initialTab = 'terms', onBack, onNavigate }) => {
  const { showMessage } = useAVYRA();
  const [activeTab, setActiveTab] = useState<LegalDocTab>(initialTab);
  const [acceptance, setAcceptance] = useState(() => readLegalAcceptance());

  const doc = LEGAL_DOC_CONTENT[activeTab];

  const handleAcknowledge = () => {
    const saved = saveLegalAcceptance();
    setAcceptance(saved);
    showMessage(`Acknowledged Terms & Privacy Policy (v${saved.termsVersion})`);
  };

  const handleCopySummary = () => {
    const text = [
      `AVYRA ${doc.title} (${doc.updatedLabel}, v${doc.version})`,
      ...doc.sections.map((s) => `${s.heading}\n${s.summary}\n${s.paragraphs.join('\n')}`),
    ].join('\n\n');
    navigator.clipboard?.writeText(text).catch(() => {});
    showMessage(`${doc.title} copied to clipboard`);
  };

  return (
    <div className="AVYRA-page-container space-y-5">
      <AVYRAPageHeader
        onBack={onBack}
        title={doc.title}
        subtitle={`${doc.updatedLabel} · Version ${doc.version}`}
        actions={
          <AVYRAButton size="sm" variant="secondary" onClick={handleCopySummary}>
            <Copy size={13} /> Copy text
          </AVYRAButton>
        }
      />

      <AVYRATabs
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as LegalDocTab)}
        tabs={[
          { id: 'terms', label: 'Terms of Service', icon: <Scale size={14} /> },
          { id: 'privacy', label: 'Privacy Policy', icon: <Lock size={14} /> },
          { id: 'guidelines', label: 'Community Guidelines', icon: <ShieldCheck size={14} /> },
          { id: 'coins', label: 'Coins & Gifts', icon: <Coins size={14} /> },
        ]}
      />

      {/* Quick Jump Index */}
      <nav aria-label="Document sections" className="flex flex-wrap gap-2">
        {doc.sections.map((sec) => (
          <a
            key={sec.id}
            href={`#legal-${sec.id}`}
            className="min-h-[36px] inline-flex items-center px-3 py-1.5 rounded-xl bg-[var(--surface-2)] border border-[var(--border-color)] hover:border-[#25F4EE] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            {sec.heading}
          </a>
        ))}
      </nav>

      {/* Main Document Reader */}
      <article className="rounded-3xl lg-primary divide-y divide-[var(--border-color)]/60 overflow-hidden">
        <header className="px-5 py-4 space-y-1">
          <div className="text-xs font-bold text-[#25F4EE] uppercase tracking-wider">
            {doc.updatedLabel} · Nepal &amp; Global Compliance
          </div>
          <p className="text-sm text-[var(--text-secondary)]">{doc.subtitle}</p>
        </header>

        {doc.sections.map((sec) => (
          <section
            key={sec.id}
            id={`legal-${sec.id}`}
            className="px-5 py-5 space-y-2.5 scroll-mt-20"
          >
            <h2 className="font-display text-base font-extrabold text-[var(--text-primary)]">
              {sec.heading}
            </h2>
            <p className="text-xs font-semibold text-[#25F4EE]">{sec.summary}</p>
            <div className="space-y-2 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
              {sec.paragraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
          </section>
        ))}
      </article>

      {/* Acceptance & Action Bar */}
      <div className="rounded-2xl lg-frosted p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <CheckCircle2
            size={18}
            className={acceptance ? 'text-[#22C55E] shrink-0' : 'text-[var(--text-secondary)] shrink-0'}
          />
          <div className="min-w-0 text-xs">
            <div className="font-bold text-[var(--text-primary)]">
              {acceptance
                ? `Policies accepted (${new Date(acceptance.acceptedAt).toLocaleDateString()})`
                : 'Review and acknowledge current AVYRA policies'}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              Terms v{CURRENT_TERMS_VERSION} · Privacy v{CURRENT_PRIVACY_VERSION}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onNavigate && (
            <AVYRAButton
              size="sm"
              variant="secondary"
              onClick={() => onNavigate({ name: 'HelpSupport' })}
            >
              <HelpCircle size={13} /> Help &amp; Support
            </AVYRAButton>
          )}
          <AVYRAButton size="sm" variant="primary" onClick={handleAcknowledge}>
            {acceptance ? 'Re-acknowledge' : 'I Understand & Accept'}
          </AVYRAButton>
        </div>
      </div>
    </div>
  );
};

export const BlockedAccountsScreen: React.FC<{
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ onBack, onNavigate }) => {
  const { state, unblockCreator } = useAVYRA();
  const blocked = useMemo(
    () => state.creators.filter((c) => c.isBlocked),
    [state.creators]
  );

  return (
    <div className="AVYRA-page-container space-y-5">
      <AVYRAPageHeader
        onBack={onBack}
        title="Blocked Accounts"
        subtitle={`${blocked.length} account${blocked.length === 1 ? '' : 's'} currently blocked`}
        actions={
          <AVYRAButton
            size="sm"
            variant="secondary"
            onClick={() => onNavigate({ name: 'CreatorSafety' })}
          >
            <ShieldAlert size={13} /> Keyword Filters
          </AVYRAButton>
        }
      />

      {blocked.length === 0 ? (
        <AVYRAEmptyState
          title="No blocked accounts"
          subtitle="Blocked creators won't appear in your feed, LIVE discovery, or direct messages. You can block someone anytime from their profile."
          actionLabel="Open Creator Safety Center"
          onAction={() => onNavigate({ name: 'CreatorSafety' })}
        />
      ) : (
        <div className="rounded-3xl lg-primary divide-y divide-[var(--border-color)]/60 overflow-hidden">
          {blocked.map((creator) => (
            <div
              key={creator.id}
              className="p-4 flex items-center justify-between gap-3"
            >
              <button
                type="button"
                onClick={() => onNavigate({ name: 'UserProfile', creatorId: creator.id })}
                className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
              >
                <CreatorAvatar
                  displayName={creator.displayName}
                  avatarUrl={creator.avatarUrl}
                  size={44}
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[var(--text-primary)] truncate">
                    {creator.displayName}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] truncate">
                    @{creator.username} · {creator.location || creator.genreKey}
                  </div>
                </div>
              </button>

              <AVYRAButton
                size="sm"
                variant="secondary"
                onClick={() => unblockCreator(creator.id)}
              >
                <UserCheck size={13} /> Unblock
              </AVYRAButton>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-2xl lg-frosted p-4 flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
        <ShieldOff size={15} className="text-[#F59E0B] shrink-0 mt-0.5" />
        <span>
          Blocking prevents an account from messaging you, viewing your private updates, or appearing in your personalized feeds.
        </span>
      </div>
    </div>
  );
};

export const WatchHistoryScreen: React.FC<{
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ onBack, onNavigate }) => {
  const { showMessage } = useAVYRA();
  const [items, setItems] = useState<WatchHistoryItem[]>(() => readWatchHistory());
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) =>
      `${item.caption} ${item.creatorUsername} ${item.soundTitle}`.toLowerCase().includes(q)
    );
  }, [items, query]);

  return (
    <div className="AVYRA-page-container space-y-5">
      <AVYRAPageHeader
        onBack={onBack}
        title="Watch History"
        subtitle="Shorts you viewed recently on this device"
        actions={
          items.length > 0 ? (
            <AVYRAButton
              size="sm"
              variant="danger"
              onClick={() => {
                clearWatchHistory();
                setItems([]);
                showMessage('Watch history cleared');
              }}
            >
              <Trash2 size={13} /> Clear all
            </AVYRAButton>
          ) : undefined
        }
      />

      {items.length > 0 && (
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search watched clips, creators, or sounds..."
          className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-[var(--surface-2)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[#25F4EE]"
        />
      )}

      {filtered.length === 0 ? (
        <AVYRAEmptyState
          title={items.length === 0 ? 'No watch history yet' : 'No matching videos'}
          subtitle="Videos you watch in the For You, Following, or Discover feeds will appear here so you can replay them anytime."
          actionLabel="Explore Feed"
          onAction={() => onNavigate({ name: 'Home' })}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((item) => (
            <div
              key={item.postId}
              className="rounded-2xl lg-primary overflow-hidden flex items-stretch gap-3 p-3"
            >
              <button
                type="button"
                onClick={() => onNavigate({ name: 'VideoDetail', postId: item.postId })}
                className="relative w-20 h-24 rounded-xl overflow-hidden bg-black shrink-0 cursor-pointer group"
              >
                <img
                  src={getGenreCoverUrl(item.genreKey)}
                  alt={item.caption}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                />
                <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                  <Play size={16} className="text-white" fill="currentColor" />
                </div>
              </button>

              <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'VideoDetail', postId: item.postId })}
                  className="text-left cursor-pointer space-y-1 min-w-0"
                >
                  <div className="text-xs font-bold text-[var(--text-primary)] line-clamp-2 leading-snug">
                    {item.caption}
                  </div>
                  <div className="text-[11px] text-[#25F4EE] font-semibold truncate">
                    @{item.creatorUsername}
                  </div>
                </button>

                <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--text-secondary)]">
                  <span className="inline-flex items-center gap-1 font-mono-num">
                    <Clock size={10} />
                    {new Date(item.watchedAt).toLocaleDateString()}
                  </span>
                  <button
                    type="button"
                    aria-label="Remove from watch history"
                    onClick={() => setItems(removeWatchHistoryItem(item.postId))}
                    className="min-w-[32px] min-h-[32px] rounded-lg hover:bg-[#EF4444]/15 text-[var(--text-secondary)] hover:text-[#EF4444] flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const FAQ_ITEMS = [
  {
    q: 'How do Khalti & eSewa Coin recharges work?',
    a: 'Select any Coin pack in Wallet -> Recharge Coins, choose Khalti or eSewa, review the NPR breakdown, and confirm. Coins are credited immediately upon verified payment.',
  },
  {
    q: 'Why can’t I withdraw Coins immediately after receiving a gift?',
    a: 'Creator gift revenue undergoes anti-fraud verification and requires meeting the platform minimum withdrawal threshold and verified payout identity.',
  },
  {
    q: 'How do I appeal a removed Short or muted LIVE audio?',
    a: 'Open Content Appeals Center from Settings or Safety Help, choose your content type, and explain ownership or context.',
  },
  {
    q: 'How do Autonomous Scheduled Gifts avoid overspending?',
    a: 'Every user has an adjustable Daily Gift Quota cap (100–50,000 Coins). Rules exceeding your remaining daily quota or minimum Coin reserve are automatically paused.',
  },
];

export const HelpSupportScreen: React.FC<{
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ onBack, onNavigate }) => {
  const { showMessage } = useAVYRA();
  const [tickets, setTickets] = useState<SupportTicketItem[]>(() => readSupportTickets());
  const [category, setCategory] = useState<SupportTicketItem['category']>('account');
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !details.trim()) return;
    setTickets(createSupportTicket({ category, subject, details }));
    setSubject('');
    setDetails('');
    showMessage('Report submitted to AVYRA Support');
  };

  return (
    <div className="AVYRA-page-container space-y-6">
      <AVYRAPageHeader
        onBack={onBack}
        title="Help & Support"
        subtitle="Report a problem, check FAQs, or access safety and legal tools"
      />

      {/* Quick Resource Links */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: 'Terms & Privacy',
            sub: 'Full legal & data policies',
            route: { name: 'LegalDocuments', initialTab: 'terms' } as AppRoute,
            icon: <FileText size={16} className="text-[#25F4EE]" />,
          },
          {
            label: 'Content Appeals',
            sub: 'Dispute flagged videos or audio',
            route: { name: 'ContentAppeals' } as AppRoute,
            icon: <ShieldAlert size={16} className="text-[#FFD166]" />,
          },
          {
            label: 'Creator Safety',
            sub: 'Comment filters & moderators',
            route: { name: 'CreatorSafety' } as AppRoute,
            icon: <ShieldCheck size={16} className="text-[#22C55E]" />,
          },
          {
            label: 'Blocked Accounts',
            sub: 'Manage blocked creators',
            route: { name: 'BlockedAccounts' } as AppRoute,
            icon: <ShieldOff size={16} className="text-[#F23868]" />,
          },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onNavigate(item.route)}
            className="min-h-[68px] p-4 rounded-2xl lg-primary hover:border-[#25F4EE]/60 flex items-center gap-3 text-left cursor-pointer transition-colors"
          >
            <div className="shrink-0">{item.icon}</div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                {item.label}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] truncate">
                {item.sub}
              </div>
            </div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* Report a Problem Form */}
        <form onSubmit={handleSubmit} className="rounded-3xl lg-primary p-5 space-y-3.5">
          <div className="flex items-center gap-2">
            <HelpCircle size={17} className="text-[#F23868]" />
            <h2 className="font-display text-sm font-extrabold text-[var(--text-primary)]">
              Report a Problem
            </h2>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
              Topic
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as SupportTicketItem['category'])}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)]"
            >
              <option value="account">Account &amp; Sign-in</option>
              <option value="payments">Coins, Gifts &amp; Payouts</option>
              <option value="safety">Safety, Harassment &amp; Abuse</option>
              <option value="creator">Video Upload, Sound or LIVE Issue</option>
              <option value="privacy">Privacy &amp; Data Request</option>
              <option value="bug">App Bug / Performance</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
              Subject
            </label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Briefly describe what happened..."
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
              Details
            </label>
            <textarea
              rows={4}
              required
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Include steps to reproduce, creator handle, or transaction reference if applicable..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs text-[var(--text-primary)]"
            />
          </div>

          <AVYRAButton type="submit" disabled={!subject.trim() || !details.trim()}>
            <Send size={13} /> Submit Report
          </AVYRAButton>
        </form>

        {/* FAQs & Recent Tickets */}
        <div className="space-y-4">
          <div className="rounded-3xl lg-primary divide-y divide-[var(--border-color)]/60 overflow-hidden">
            <div className="px-5 py-3.5 font-display text-sm font-extrabold text-[var(--text-primary)]">
              Frequently Asked Questions
            </div>
            {FAQ_ITEMS.map((item) => (
              <div key={item.q} className="px-5 py-3.5 space-y-1">
                <div className="text-xs font-bold text-[var(--text-primary)]">{item.q}</div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>

          {tickets.length > 0 && (
            <div className="rounded-3xl lg-primary divide-y divide-[var(--border-color)]/60 overflow-hidden">
              <div className="px-5 py-3.5 font-display text-sm font-extrabold text-[var(--text-primary)]">
                Your Recent Reports ({tickets.length})
              </div>
              {tickets.slice(0, 5).map((tkt) => (
                <div key={tkt.id} className="px-5 py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                      {tkt.subject}
                    </span>
                    <span className="text-[11px] font-bold text-[#22C55E] shrink-0">
                      {tkt.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] capitalize">
                    {tkt.category} · {new Date(tkt.createdAt).toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Watch History shortcut */}
      <button
        type="button"
        onClick={() => onNavigate({ name: 'WatchHistory' })}
        className="w-full min-h-[48px] px-4 py-3 rounded-2xl lg-frosted hover:border-[#25F4EE]/50 flex items-center justify-between text-xs font-bold text-[var(--text-primary)] cursor-pointer"
      >
        <span className="inline-flex items-center gap-2">
          <History size={15} className="text-[#25F4EE]" /> Open Watch History
        </span>
        <span className="text-[var(--text-secondary)]">View or clear →</span>
      </button>
    </div>
  );
};

function buildDeterministicMatrix(seedText: string, size = 15): boolean[][] {
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const isFinder = (r: number, c: number) =>
    (r < 5 && c < 5) || (r < 5 && c >= size - 5) || (r >= size - 5 && c < 5);

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (isFinder(r, c)) {
        const lr = r >= size - 5 ? r - (size - 5) : r;
        const lc = c >= size - 5 ? c - (size - 5) : c;
        grid[r][c] = lr === 0 || lr === 4 || lc === 0 || lc === 4 || (lr === 2 && lc === 2);
      } else {
        hash ^= (r * 31 + c * 17) & 0xff;
        hash = Math.imul(hash, 16777619);
        grid[r][c] = (hash >>> 28) % 2 === 0;
      }
    }
  }
  return grid;
}

export const QrProfileCardModal: React.FC<{
  open: boolean;
  displayName: string;
  username: string;
  bio: string;
  onClose: () => void;
}> = ({ open, displayName, username, bio, onClose }) => {
  const { showMessage } = useAVYRA();
  const profileUrl = `https://avyra.np/@${username}`;
  const matrix = useMemo(() => buildDeterministicMatrix(profileUrl, 15), [profileUrl]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[var(--z-modal-base)] flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl lg-frosted p-6 space-y-5 shadow-2xl text-center"
      >
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#25F4EE]">
            <QrCode size={15} /> Profile QR Pass
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR card"
            className="w-9 h-9 rounded-full lg-floating flex items-center justify-center cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <div className="space-y-1">
          <div className="font-display text-lg font-extrabold text-[var(--text-primary)]">
            {displayName}
          </div>
          <div className="text-xs font-semibold text-[#25F4EE]">@{username}</div>
          {bio && <p className="text-xs text-[var(--text-secondary)] line-clamp-2">{bio}</p>}
        </div>

        <div className="mx-auto w-48 h-48 p-3.5 rounded-2xl bg-white shadow-inner flex items-center justify-center">
          <svg
            viewBox="0 0 15 15"
            className="w-full h-full"
            role="img"
            aria-label={`QR code for @${username}`}
          >
            {matrix.map((row, r) =>
              row.map((filled, c) =>
                filled ? (
                  <rect
                    key={`${r}-${c}`}
                    x={c}
                    y={r}
                    width={0.92}
                    height={0.92}
                    rx={0.18}
                    fill="#090612"
                  />
                ) : null
              )
            )}
          </svg>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <AVYRAButton
            variant="secondary"
            size="sm"
            onClick={() => {
              navigator.clipboard?.writeText(`@${username}`).catch(() => {});
              showMessage(`Copied @${username}`);
            }}
          >
            <Copy size={13} /> Copy Handle
          </AVYRAButton>
          <AVYRAButton
            variant="primary"
            size="sm"
            onClick={() => {
              navigator.clipboard?.writeText(profileUrl).catch(() => {});
              showMessage('Profile link copied');
            }}
          >
            <Copy size={13} /> Copy Link
          </AVYRAButton>
        </div>
      </div>
    </div>,
    document.body
  );
};
