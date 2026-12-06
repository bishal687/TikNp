import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Award,
  Briefcase,
  CheckCircle2,
  Clock,
  Crown,
  Filter,
  Info,
  MessageSquareOff,
  Moon,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  UserCheck,
  UserMinus,
  VolumeX,
  X,
} from 'lucide-react';
import { useAVYRA } from '../context/AVYRAContext';
import { useFrontendGaps } from '../context/FrontendGapsContext';
import {
  PREVIEW_MARKETPLACE_CAMPAIGNS,
  PREVIEW_MEMBERSHIP_TIERS,
  REGIONAL_LANGUAGES,
} from '../data/previewFixtures';
import { AppRoute, VideoPost } from '../types/AVYRA';
import { formatT, useAVYRAI18n } from '../i18n/translations';
import {
  ENGLISH_LANGUAGE_OPTION,
  NEPAL_LOCAL_LANGUAGES,
} from '../i18n/nepalLanguages';
import { CreatorAvatar } from './CommonComponents';
import { CreatorCard } from './creator/CreatorCard';
import { AVYRAButton, AVYRACard, AVYRAIconButton, AVYRAMetricTile, AVYRAPageHeader } from './DesignSystem';
import { UsageLimitCard } from './BusinessRuleCards';

const ALL_TOPICS = ['travel', 'food', 'music', 'comedy', 'technology', 'gaming', 'sports', 'fashion', 'lifestyle'];

export const FeedPersonalizationModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { showMessage } = useAVYRA();
  const {
    feedPersonalization,
    toggleTopicInterest,
    togglePreferredLanguage,
    addMutedFeedKeyword,
    removeMutedFeedKeyword,
    restoreHiddenPosts,
  } = useFrontendGaps();
  const { t } = useAVYRAI18n();
  const [kwInput, setKwInput] = useState('');

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[var(--z-modal-elevated)] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-md p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-3xl lg-frosted overflow-hidden gift-pop-3d"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--border-color)]">
          <div className="flex items-center gap-2">
            <Sliders size={16} className="text-[#25F4EE]" />
            <h3 className="font-display text-base font-extrabold">{t.feedManageTopicsTitle}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.modalCloseAria}
            className="w-8 h-8 rounded-full bg-[var(--bg-tertiary)] flex items-center justify-center cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-5">
          <div className="space-y-2">
            <div className="text-xs font-bold text-[var(--text-primary)]">{t.onboardingStepTopics}</div>
            <div className="flex flex-wrap gap-2">
              {ALL_TOPICS.map((topic) => {
                const active = feedPersonalization.selectedTopics.includes(topic);
                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => toggleTopicInterest(topic)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold capitalize border cursor-pointer ${
                      active
                        ? 'bg-[#F23868] border-[#F23868] text-white'
                        : 'bg-[var(--bg-primary)] border-[var(--border-color)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {topic}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-[var(--text-primary)]">{t.settingsLanguageSection}</div>
            <div className="flex flex-wrap gap-2">
              {['English', ...REGIONAL_LANGUAGES].map((lang) => {
                const active = feedPersonalization.preferredLanguages.includes(lang);
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => togglePreferredLanguage(lang)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                      active
                        ? 'bg-[#25F4EE] border-[#25F4EE] text-[#0B0C10]'
                        : 'bg-[var(--bg-primary)] border-[var(--border-color)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {lang}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-[var(--text-primary)]">{t.feedMutedKeywordsTitle}</div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!kwInput.trim()) return;
                addMutedFeedKeyword(kwInput);
                setKwInput('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={kwInput}
                onChange={(e) => setKwInput(e.target.value)}
                placeholder="Mute keyword in captions/hashtags..."
                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs"
              />
              <AVYRAButton type="submit" size="sm">
                <Plus size={14} /> Add
              </AVYRAButton>
            </form>
            <div className="flex flex-wrap gap-1.5">
              {feedPersonalization.mutedKeywords.map((kw) => (
                <button
                  key={kw}
                  type="button"
                  onClick={() => removeMutedFeedKeyword(kw)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--bg-tertiary)] border border-[var(--border-color)] text-xs cursor-pointer"
                >
                  <span>#{kw}</span>
                  <X size={11} />
                </button>
              ))}
            </div>
          </div>

          {feedPersonalization.notInterestedPostIds.length > 0 && (
            <div className="flex items-center justify-between p-3 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
              <span className="text-xs text-[var(--text-secondary)]">
                {feedPersonalization.notInterestedPostIds.length} videos marked Not Interested
              </span>
              <AVYRAButton
                size="sm"
                variant="secondary"
                onClick={() => {
                  restoreHiddenPosts();
                  showMessage(t.feedRestoreHidden);
                }}
              >
                {t.feedRestoreHidden}
              </AVYRAButton>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

export const WhySeeingThisModal: React.FC<{
  post: VideoPost | null;
  onClose: () => void;
  onOpenManage: () => void;
}> = ({ post, onClose, onOpenManage }) => {
  const { feedPersonalization } = useFrontendGaps();
  const { t } = useAVYRAI18n();
  if (!post || typeof document === 'undefined') return null;
  const topics = feedPersonalization.selectedTopics.slice(0, 3).join(', ') || post.genreKey;

  return createPortal(
    <div
      className="fixed inset-0 z-[var(--z-modal-elevated)] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl lg-frosted p-5 space-y-4 gift-pop-3d"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[#25F4EE]">
            <Info size={18} />
            <h3 className="font-display text-sm font-extrabold text-[var(--text-primary)]">
              {t.feedWhySeeingThis}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.modalCloseAria}
            className="w-8 h-8 rounded-full bg-[var(--bg-tertiary)] flex items-center justify-center cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          {formatT(t.feedWhySeeingDesc, { topics })}
        </p>
        <div className="p-3 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs space-y-1">
          <div className="font-bold text-[var(--text-primary)]">@{post.creatorUsername}</div>
          <div className="text-[var(--text-secondary)] capitalize">
            Category: {post.genreKey} Â· Sound: {post.soundTitle}
          </div>
        </div>
        <AVYRAButton
          className="w-full"
          onClick={() => {
            onClose();
            onOpenManage();
          }}
        >
          {t.feedManageTopicsTitle}
        </AVYRAButton>
      </div>
    </div>,
    document.body
  );
};

export const DigitalWellbeingScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { updatePrivacyAndPrefs, showMessage } = useAVYRA();
  const { wellbeing, updateWellbeing } = useFrontendGaps();
  const { t } = useAVYRAI18n();

  const progressPct = Math.min(100, Math.round((wellbeing.todayUsageMin / Math.max(1, wellbeing.dailyGoalMin)) * 100));

  return (
    <div className="AVYRA-page-container space-y-5">
      <AVYRAPageHeader
        onBack={onBack}
        title={t.wellbeingTitle}
        subtitle={t.settingsScreenTimeSub}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <AVYRAMetricTile label="Today's Screen Time" value={`${wellbeing.todayUsageMin}m`} accentColor="#25F4EE" />
        <AVYRAMetricTile label={t.wellbeingDailyGoal} value={`${wellbeing.dailyGoalMin}m`} accentColor="#FFD166" />
        <AVYRAMetricTile label={t.wellbeingBreakReminder} value={wellbeing.breakIntervalMin ? `${wellbeing.breakIntervalMin}m` : 'Off'} accentColor="#B388FF" />
      </div>

      <UsageLimitCard
        title={t.wellbeingTitle}
        subtitle={t.settingsScreenTimeSub}
        limitLabel={`${wellbeing.dailyGoalMin} min limit`}
        currentValueLabel={`${wellbeing.todayUsageMin} min used today (${progressPct}%)`}
        progressPct={progressPct}
      />

      <AVYRACard level={2} className="p-5 space-y-4">
        <div className="flex items-center justify-between text-xs font-bold">
          <span>Daily Usage Progress</span>
          <span className="font-mono-num text-[#25F4EE]">{progressPct}%</span>
        </div>
        <div className="h-3 rounded-full bg-[var(--bg-primary)] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#25F4EE] to-[#F23868]"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="space-y-2 pt-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="inline-flex items-center gap-1.5">
              <Clock size={14} className="text-[#FFD166]" /> {t.wellbeingDailyGoal}
            </span>
            <select
              value={wellbeing.dailyGoalMin}
              onChange={(e) => {
                const val = Number(e.target.value);
                updateWellbeing({ dailyGoalMin: val });
                updatePrivacyAndPrefs({ screenTimeLimitMin: val });
                showMessage('Daily goal updated');
              }}
              className="px-3 py-1.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-bold"
            >
              {[30, 45, 60, 90, 120].map((m) => (
                <option key={m} value={m}>
                  {m} min
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between text-xs font-bold">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-[#22C55E]" /> {t.wellbeingBreakReminder}
            </span>
            <select
              value={wellbeing.breakIntervalMin}
              onChange={(e) => updateWellbeing({ breakIntervalMin: Number(e.target.value) as 0 | 15 | 30 | 60 })}
              className="px-3 py-1.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-bold"
            >
              <option value={0}>Off</option>
              <option value={15}>Every 15 min</option>
              <option value={30}>Every 30 min</option>
              <option value={60}>Every 60 min</option>
            </select>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[var(--border-color)]">
            <div className="flex items-center gap-2">
              <Moon size={15} className="text-[#B388FF]" />
              <div>
                <div className="text-xs font-bold">{t.wellbeingQuietMode}</div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  {wellbeing.quietStart} â€“ {wellbeing.quietEnd} NPT
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={wellbeing.quietHoursEnabled}
              onChange={(e) => updateWellbeing({ quietHoursEnabled: e.target.checked })}
              className="w-5 h-5 accent-[#F23868] cursor-pointer"
            />
          </div>
        </div>
      </AVYRACard>
    </div>
  );
};

export const CreatorSafetyCenterScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { showMessage } = useAVYRA();
  const {
    creatorCare,
    updateCreatorCare,
    addBlockedCommentKeyword,
    removeBlockedCommentKeyword,
    toggleMuteUsername,
    addModerator,
    removeModerator,
  } = useFrontendGaps();
  const { t } = useAVYRAI18n();

  const [kw, setKw] = useState('');
  const [muteUser, setMuteUser] = useState('');
  const [modUser, setModUser] = useState('');

  return (
    <div className="AVYRA-page-container space-y-5">
      <AVYRAPageHeader
        onBack={onBack}
        title={t.creatorCareTitle}
        subtitle="Comment filtering, keyword guardrails, muted viewers & LIVE channel moderators"
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <AVYRACard level={2} className="p-5 space-y-3.5">
          <div className="flex items-center gap-2 text-xs font-extrabold">
            <Filter size={15} className="text-[#F23868]" /> {t.creatorCareKeywords}
          </div>
          <select
            value={creatorCare.commentFilterMode}
            onChange={(e) =>
              updateCreatorCare({
                commentFilterMode: e.target.value as 'all' | 'hold_keywords' | 'followers_only',
              })
            }
            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-semibold"
          >
            <option value="all">Allow all public comments</option>
            <option value="hold_keywords">Auto-hold messages containing blocked keywords</option>
            <option value="followers_only">Only followers can comment</option>
          </select>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!kw.trim()) return;
              addBlockedCommentKeyword(kw);
              setKw('');
              showMessage('Blocked keyword added');
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={kw}
              onChange={(e) => setKw(e.target.value)}
              placeholder="Add blocked word..."
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs"
            />
            <AVYRAButton type="submit" size="sm">
              <Plus size={14} /> Add
            </AVYRAButton>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {creatorCare.blockedKeywords.map((word) => (
              <button
                key={word}
                type="button"
                onClick={() => removeBlockedCommentKeyword(word)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EF4444]/15 border border-[#EF4444]/35 text-xs text-[#FCA5A5] cursor-pointer"
              >
                <MessageSquareOff size={11} /> {word} <X size={11} />
              </button>
            ))}
          </div>
        </AVYRACard>

        <AVYRACard level={2} className="p-5 space-y-3.5">
          <div className="flex items-center gap-2 text-xs font-extrabold">
            <UserCheck size={15} className="text-[#25F4EE]" /> {t.creatorCareModerators}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!modUser.trim()) return;
              addModerator(modUser, modUser, 'Chat Mod');
              setModUser('');
              showMessage('Moderator assigned');
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={modUser}
              onChange={(e) => setModUser(e.target.value)}
              placeholder="@username..."
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs"
            />
            <AVYRAButton type="submit" size="sm" variant="cyan">
              Assign
            </AVYRAButton>
          </form>

          <div className="space-y-2">
            {creatorCare.moderators.map((m) => (
              <div
                key={m.username}
                className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)]"
              >
                <div className="text-xs font-bold">
                  @{m.username} <span className="text-[11px] text-[#25F4EE]">Â· {m.role}</span>
                </div>
                <button
                  type="button"
                  onClick={() => removeModerator(m.username)}
                  className="text-[#EF4444] p-1 cursor-pointer"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </AVYRACard>

        <AVYRACard level={2} className="p-5 space-y-3.5 lg:col-span-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold">
              <VolumeX size={15} className="text-[#FFD166]" /> {t.creatorCareMutedUsers}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--text-secondary)]">{t.creatorCareSlowMode}</span>
              <select
                value={creatorCare.liveSlowModeSec}
                onChange={(e) =>
                  updateCreatorCare({ liveSlowModeSec: Number(e.target.value) as 0 | 5 | 15 | 30 })
                }
                className="px-3 py-1.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-bold"
              >
                <option value={0}>Off</option>
                <option value={5}>5 sec</option>
                <option value={15}>15 sec</option>
                <option value={30}>30 sec</option>
              </select>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!muteUser.trim()) return;
              toggleMuteUsername(muteUser);
              setMuteUser('');
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={muteUser}
              onChange={(e) => setMuteUser(e.target.value)}
              placeholder="Mute @username from comments & LIVE chat..."
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs"
            />
            <AVYRAButton type="submit" size="sm" variant="secondary">
              <UserMinus size={14} /> Mute
            </AVYRAButton>
          </form>

          {creatorCare.mutedUsernames.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {creatorCare.mutedUsernames.map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => toggleMuteUsername(u)}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs cursor-pointer"
                >
                  <span>@{u}</span>
                  <X size={11} />
                </button>
              ))}
            </div>
          )}
        </AVYRACard>
      </div>
    </div>
  );
};

export const ContentAppealsScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { showMessage } = useAVYRA();
  const { appeals, submitAppealPreview, showContentWarnings, setShowContentWarnings } = useFrontendGaps();
  const { t } = useAVYRAI18n();

  const [targetType, setTargetType] = useState<'Short Video' | 'LIVE Stream' | 'Comment'>('Short Video');
  const [targetTitle, setTargetTitle] = useState('');
  const [policyArea, setPolicyArea] = useState('Audio Attribution Check');
  const [statement, setStatement] = useState('');

  return (
    <div className="AVYRA-page-container space-y-5">
      <AVYRAPageHeader
        onBack={onBack}
        title={t.appealsTitle}
        subtitle="Content warnings, community guidelines & moderation appeal tracker"
      />

      <AVYRACard level={2} className="p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ShieldAlert size={18} className="text-[#F59E0B]" />
          <div>
            <div className="text-xs font-bold">{t.appealsContentWarningToggle}</div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              Show tap-to-reveal caution layer over flagged stunt/sensitive clips
            </div>
          </div>
        </div>
        <input
          type="checkbox"
          checked={showContentWarnings}
          onChange={(e) => setShowContentWarnings(e.target.checked)}
          className="w-5 h-5 accent-[#F23868] cursor-pointer"
        />
      </AVYRACard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <AVYRACard level={2} className="p-5 space-y-3">
          <h2 className="font-display text-sm font-extrabold">{t.appealsSubmitTitle}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              value={targetType}
              onChange={(e) =>
                setTargetType(e.target.value as 'Short Video' | 'LIVE Stream' | 'Comment')
              }
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs"
            >
              <option value="Short Video">Short Video</option>
              <option value="LIVE Stream">LIVE Stream</option>
              <option value="Comment">Comment</option>
            </select>
            <select
              value={policyArea}
              onChange={(e) => setPolicyArea(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs"
            >
              <option value="Audio Attribution Check">Audio Attribution Check</option>
              <option value="Safety Misclassification">Safety Misclassification</option>
              <option value="Spam / Automated Flag">Spam / Automated Flag</option>
            </select>
          </div>
          <input
            type="text"
            value={targetTitle}
            onChange={(e) => setTargetTitle(e.target.value)}
            placeholder="Video title or post reference..."
            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs"
          />
          <textarea
            rows={3}
            value={statement}
            onChange={(e) => setStatement(e.target.value)}
            placeholder="Explain context or ownership details..."
            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs"
          />
          <AVYRAButton
            disabled={!targetTitle.trim() || !statement.trim()}
            onClick={() => {
              submitAppealPreview({ targetType, targetTitle, policyArea, statement });
              setTargetTitle('');
              setStatement('');
              showMessage('Appeal submitted');
            }}
          >
            Submit Appeal
          </AVYRAButton>
        </AVYRACard>

        <AVYRACard level={2} className="p-5 space-y-3">
          <h2 className="font-display text-sm font-extrabold">Appeal Status Tracker ({appeals.length})</h2>
          <div className="space-y-2.5">
            {appeals.map((ap) => (
              <div
                key={ap.id}
                className="p-3 rounded-2xl lg-primary space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                    {ap.targetTitle}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#FFD166]/15 text-[#FFD166] text-[10px] font-bold shrink-0">
                    {ap.status}
                  </span>
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  {ap.targetType} Â· {ap.policyArea} Â· {ap.createdAtLabel}
                </div>
                <p className="text-xs text-[var(--text-primary)]/90">{ap.statement}</p>
              </div>
            ))}
          </div>
        </AVYRACard>
      </div>
    </div>
  );
};

export const CreatorMembershipsScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { showMessage } = useAVYRA();
  const { previewMembershipIds, toggleMembershipPreview } = useFrontendGaps();
  const { t } = useAVYRAI18n();

  return (
    <div className="AVYRA-page-container space-y-5">
      <AVYRAPageHeader
        onBack={onBack}
        title={t.membershipsTitle}
        subtitle={t.membershipsSub}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {PREVIEW_MEMBERSHIP_TIERS.map((tier) => {
          const active = previewMembershipIds.includes(tier.id);
          return (
            <AVYRACard key={tier.id} level={2} className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl"
                    style={{ backgroundColor: `${tier.accentColor}22`, border: `1px solid ${tier.accentColor}55` }}
                  >
                    {tier.badgeEmoji}
                  </div>
                  <div>
                    <div className="font-display text-base font-extrabold">{tier.name}</div>
                    <div className="font-mono-num text-xs text-[#FFD166]">
                      {tier.priceCoinsPerMonth} {t.coins}/mo Â· {tier.subscriberCountPreview} supporters
                    </div>
                  </div>
                </div>
                {active && (
                  <span className="px-2.5 py-1 rounded-full bg-[#22C55E]/15 text-[#22C55E] text-[10px] font-bold">
                    {t.membershipsJoinedBadge}
                  </span>
                )}
              </div>

              <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                {tier.perks.map((perk) => (
                  <li key={perk} className="flex items-start gap-2">
                    <CheckCircle2 size={14} className="text-[#25F4EE] shrink-0 mt-0.5" />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>

              <AVYRAButton
                variant={active ? 'secondary' : 'primary'}
                className="w-full"
                onClick={() => {
                  const next = toggleMembershipPreview(tier.id);
                  showMessage(next ? `${tier.name} membership activated` : `${tier.name} membership cancelled`);
                }}
              >
                <Crown size={14} /> {active ? 'Cancel Membership' : t.membershipsJoinPreview}
              </AVYRAButton>
            </AVYRACard>
          );
        })}
      </div>
    </div>
  );
};

export const CreatorMarketplaceScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { preferences, showMessage } = useAVYRA();
  const { appliedCampaignIds, applyToCampaignPreview } = useFrontendGaps();
  const { t } = useAVYRAI18n();
  const [pitchNote, setPitchNote] = useState('');

  return (
    <div className="AVYRA-page-container space-y-5">
      <AVYRAPageHeader
        onBack={onBack}
        title={t.marketplaceTitle}
        subtitle={t.marketplaceSub}
      />

      <AVYRACard level={2} className="p-4 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <CreatorAvatar displayName={preferences.myDisplayName} size={44} />
          <div>
            <div className="text-sm font-extrabold">
              {preferences.myDisplayName} <span className="text-xs text-[var(--text-secondary)]">@{preferences.myUsername}</span>
            </div>
            <div className="text-xs text-[var(--text-secondary)]">{preferences.myLocation} Â· Creator Portfolio Card</div>
          </div>
        </div>
        <input
          type="text"
          value={pitchNote}
          onChange={(e) => setPitchNote(e.target.value)}
          placeholder="Optional campaign pitch note..."
          className="w-full sm:w-64 px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs"
        />
      </AVYRACard>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {PREVIEW_MARKETPLACE_CAMPAIGNS.map((camp) => {
          const applied = appliedCampaignIds.includes(camp.id);
          return (
            <AVYRACard key={camp.id} level={2} className="p-4 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-[#25F4EE] truncate">{camp.brandName}</span>
                  <span className="text-[var(--text-secondary)] shrink-0">{camp.deadlineLabel}</span>
                </div>
                <h3 className="font-display text-sm font-extrabold">{camp.title}</h3>
                <div className="font-mono-num text-xs font-bold text-[#FFD166]">{camp.budgetBandNpr}</div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  {camp.category} Â· {camp.province}
                </div>
                <div className="space-y-1 pt-1 text-[11px] text-[var(--text-secondary)]">
                  {camp.deliverables.map((d) => (
                    <div key={d}>â€¢ {d}</div>
                  ))}
                </div>
              </div>

              <AVYRAButton
                variant={applied ? 'secondary' : 'primary'}
                size="sm"
                disabled={applied}
                onClick={() => {
                  applyToCampaignPreview(camp.id);
                  showMessage(`Campaign application saved locally for ${camp.title}`);
                }}
              >
                <Briefcase size={13} /> {applied ? t.marketplaceAppliedBadge : t.marketplaceApplyBtn}
              </AVYRAButton>
            </AVYRACard>
          );
        })}
      </div>
    </div>
  );
};

export const OnboardingWizardScreen: React.FC<{
  onDone: (route: AppRoute) => void;
}> = ({ onDone }) => {
  const { state, toggleFollow, showMessage } = useAVYRA();
  const { languageCode, setLanguageCode, t } = useAVYRAI18n();
  const {
    feedPersonalization,
    toggleTopicInterest,
    setHasCompletedOnboarding,
  } = useFrontendGaps();
  const [step, setStep] = useState(0);

  const steps = [t.onboardingStepLang, t.onboardingStepTopics, t.onboardingStepCreators, t.onboardingStepPerms];
  const suggestedCreators = useMemo(() => state.creators.slice(0, 6), [state.creators]);

  return (
    <div className="AVYRA-page-container max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#25F4EE]">
            <Sparkles size={14} /> AVYRA
          </span>
          <h1 className="font-display text-2xl font-extrabold mt-0.5">{t.onboardingTitle}</h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setHasCompletedOnboarding(true);
            onDone({ name: 'Home' });
          }}
          className="text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          Skip
        </button>
      </div>

      {/* Step Indicator */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {steps.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(idx)}
            className={`py-2 px-2 rounded-xl text-[11px] font-bold border cursor-pointer truncate ${
              step === idx
                ? 'border-[#F23868] bg-[#F23868]/15 text-[var(--text-primary)]'
                : idx < step
                  ? 'border-[#25F4EE]/50 bg-[#25F4EE]/10 text-[#25F4EE]'
                  : 'border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
            }`}
          >
            {idx + 1}. {label}
          </button>
        ))}
      </div>

      <AVYRACard level={2} className="p-5 space-y-4">
        {step === 0 && (
          <div className="space-y-3">
            <h2 className="font-display text-base font-extrabold">{t.onboardingStepLang}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[ENGLISH_LANGUAGE_OPTION, ...NEPAL_LOCAL_LANGUAGES.slice(0, 5)].map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguageCode(opt.code)}
                  className={`p-3.5 rounded-2xl border text-left cursor-pointer transition-colors ${
                    languageCode === opt.code
                      ? 'border-[#25F4EE] bg-[#25F4EE]/12'
                      : 'border-[var(--border-color)] bg-[var(--bg-primary)] hover:border-[var(--secondary-accent)]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold">
                      {opt.code === 'en' ? opt.nativeName : `${opt.nativeName} (${opt.name})`}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] mt-1">
                    {opt.code === 'en'
                      ? 'English Â· Bilingual interface'
                      : opt.greeting}
                  </div>
                </button>
              ))}
            </div>

            <div className="pt-1 space-y-1.5">
              <label
                htmlFor="onboarding-language-select"
                className="block text-xs font-semibold text-[var(--text-secondary)]"
              >
                {t.languageLabel}
              </label>
              <select
                id="onboarding-language-select"
                value={languageCode}
                onChange={(e) => setLanguageCode(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] cursor-pointer"
              >
                <option value={ENGLISH_LANGUAGE_OPTION.code}>
                  {t.settingsLanguageEnglish}
                </option>
                <optgroup label={t.settingsLanguageNepalOptGroup}>
                  {NEPAL_LOCAL_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.nativeName} â€” {lang.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-3">
            <h2 className="font-display text-base font-extrabold">{t.onboardingStepTopics}</h2>
            <div className="flex flex-wrap gap-2">
              {ALL_TOPICS.map((topic) => {
                const active = feedPersonalization.selectedTopics.includes(topic);
                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => toggleTopicInterest(topic)}
                    className={`px-4 py-2 rounded-full text-xs font-bold capitalize border cursor-pointer ${
                      active
                        ? 'bg-[#F23868] border-[#F23868] text-white'
                        : 'bg-[var(--bg-primary)] border-[var(--border-color)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {topic}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <h2 className="font-display text-base font-extrabold">{t.onboardingStepCreators}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {suggestedCreators.map((c) => (
                <CreatorCard
                  key={c.id}
                  creator={c}
                  variant="compact"
                  onToggleFollow={toggleFollow}
                />
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <h2 className="font-display text-base font-extrabold">{t.onboardingStepPerms}</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              AVYRA requests Camera and Microphone access only when you open Create Short or Go LIVE. You can always upload local videos without granting device hardware access.
            </p>
            <div className="p-3.5 rounded-2xl lg-primary flex items-center gap-3 text-xs">
              <Award size={18} className="text-[#FFD166] shrink-0" />
              <span>Ready to explore Nepal Shorts, 3D Gifts, LIVE PK Battles & AVYRA AI Studio.</span>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-3 border-t border-[var(--border-color)]">
          <AVYRAIconButton
            variant="surface"
            disabled={step === 0}
            aria-label={t.back}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
          >
            <ArrowLeft size={17} />
          </AVYRAIconButton>
          {step < 3 ? (
            <AVYRAButton onClick={() => setStep((s) => Math.min(3, s + 1))}>
              {t.createNextStep}
            </AVYRAButton>
          ) : (
            <AVYRAButton
              onClick={() => {
                setHasCompletedOnboarding(true);
                showMessage('Preferences saved');
                onDone({ name: 'Home' });
              }}
            >
              {t.onboardingFinishBtn}
            </AVYRAButton>
          )}
        </div>
      </AVYRACard>
    </div>
  );
};

