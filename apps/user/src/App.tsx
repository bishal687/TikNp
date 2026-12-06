import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clapperboard,
  Compass,
  Film,
  Gamepad2,
  Home,
  MessageSquare,
  Plus,
  Radio,
  Settings,
  User,
  Video,
  Wallet,
} from 'lucide-react';
import { AppRoute } from './types/AVYRA';
import { AVYRAProvider, useAVYRA } from './context/AVYRAContext';
import { AVYRAPlayLogo, AVYRAWordmark } from './components/CommonComponents';
import {
  CreateMenuBottomSheet,
  GiftCelebrationOverlay,
  MoreMenuBottomSheet,
} from './components/ModalsAndSheets';
import { GiftComboHUD } from './components/GiftComboHUD';
import { GiftSendingAnimation } from './components/GiftSendingAnimation';
import { OfflineIndicator } from './components/PWAComponents';
import { triggerHaptic, usePowerEfficiency } from './services/AVYRAEffects';
import { I18nProvider, useI18n } from './i18n/I18nContext';
import { giftAnimationEngine } from './engine/GiftAnimationEngine';
import { AuthScreen, SplashGateScreen } from './screens/AuthScreen';
import { FeedScreen } from './screens/FeedScreen';
import {
  DiscoverScreen,
  HashtagDetailScreen,
  SoundDetailScreen,
  VideoDetailScreen,
} from './screens/DiscoverScreen';
import { CreateScreen } from './screens/CreateScreen';
import { GoLivePreviewScreen, LiveDiscoveryScreen, LiveFeedScreen, LiveRoomScreen } from './screens/LiveScreens';
import { ChatThreadScreen, InboxScreen, NotificationsScreen } from './screens/InboxScreens';
import {
  CoinRechargeScreen,
  EarningsScreen,
  WalletScreen,
} from './screens/WalletScreens';
import {
  CreatorStudioScreen,
  ProfileScreen,
  SettingsScreen,
  UserProfileScreen,
} from './screens/ProfileAndSettingsScreens';
import { BackendCenterScreen } from './screens/BackendCenterScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { AiStudioScreen } from './screens/AiStudioScreen';
import { GamingDiscoveryScreen } from './screens/GamingDiscoveryScreen';
import { RecordingsScreen } from './screens/RecordingsScreen';
import { FrontendGapsProvider } from './context/FrontendGapsContext';
import { StoryCreatorModal, StoryViewerModal } from './components/StoriesSuite';
import { PlaylistDetailScreen } from './components/PlaylistSuite';
import {
  ContentAppealsScreen,
  CreatorMarketplaceScreen,
  CreatorMembershipsScreen,
  CreatorSafetyCenterScreen,
  DigitalWellbeingScreen,
  OnboardingWizardScreen,
} from './components/SafetyWellbeingAndEconomySuite';
import { AutonomousGiftsScreen, GiftCatalogScreen } from './screens/GiftEconomyScreens';
import {
  BlockedAccountsScreen,
  HelpSupportScreen,
  LegalDocumentsScreen,
  WatchHistoryScreen,
} from './screens/LegalAndSafetyScreens';

const TOP_LEVEL_ROUTES = new Set<AppRoute['name']>([
  'Home',
  'Discover',
  'Create',
  'Inbox',
  'Profile',
]);

const AppShell: React.FC = () => {
  const {
    toast,
    clearToast,
    preferences,
    reactivateAccount,
    showMessage,
    unreadTotalCount,
    latestGiftCelebration,
    clearGiftCelebration,
    latestAutonomousGiftSend,
    clearAutonomousGiftSend,
  } = useAVYRA();

  const [history, setHistory] = useState<AppRoute[]>([{ name: 'Splash' }]);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showCreateMenu, setShowCreateMenu] = useState(false);

  const currentRoute: AppRoute = history[history.length - 1] ?? { name: 'Home' };

  const { t: tCopy } = useI18n();
  const { isPowerSaving } = usePowerEfficiency(
    preferences.powerEfficiencyAuto,
    preferences.powerEfficiencyForced
  );

  // Sync power-efficiency CSS attribute and gift engine pacing globally
  useEffect(() => {
    document.documentElement.setAttribute('data-power-save', isPowerSaving ? 'true' : 'false');
    giftAnimationEngine.setPowerSaving(isPowerSaving);
  }, [isPowerSaving]);

  // Sync sound-effects preference into gift animation audio trigger engine
  useEffect(() => {
    giftAnimationEngine.setSoundEnabled(preferences.soundEffectsEnabled);
  }, [preferences.soundEffectsEnabled]);

  // Tactile haptic pulse when gift celebration triggers
  useEffect(() => {
    if (latestGiftCelebration) {
      triggerHaptic('gift', preferences.hapticsEnabled);
    }
  }, [latestGiftCelebration, preferences.hapticsEnabled]);

  const navigate = useCallback(
    (route: AppRoute) => {
      triggerHaptic('tap', preferences.hapticsEnabled);
      if (
        preferences.accountStatus === 'deactivated_temp' &&
        (route.name === 'Create' || route.name === 'GoLivePreview')
      ) {
        showMessage(tCopy.reactivateWarn);
        return;
      }
      setHistory((prev) => {
        const top = prev[prev.length - 1];
        if (JSON.stringify(top) === JSON.stringify(route)) return prev;
        if (route.name === 'Splash' || route.name === 'Auth') return [route];
        if (TOP_LEVEL_ROUTES.has(route.name) && top?.name === 'Splash') return [route];
        return [...prev.slice(-24), route];
      });
    },
    [preferences.hapticsEnabled, preferences.accountStatus, showMessage, tCopy.reactivateWarn]
  );

  useEffect(() => {
    const handleCustomNavigate = (event: Event) => {
      const customEvent = event as CustomEvent<AppRoute>;
      if (customEvent.detail?.name) {
        navigate(customEvent.detail);
      }
    };
    window.addEventListener('AVYRA:navigate', handleCustomNavigate);
    return () => window.removeEventListener('AVYRA:navigate', handleCustomNavigate);
  }, [navigate]);

  const replaceTop = useCallback((route: AppRoute) => {
    setHistory((prev) => [...prev.slice(0, -1), route]);
  }, []);

  const goBack = useCallback(() => {
    triggerHaptic('tap', preferences.hapticsEnabled);
    setHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : [{ name: 'Home' }]));
  }, [preferences.hapticsEnabled]);

  const isPreAuthLegal = !preferences.isLoggedIn && currentRoute.name === 'LegalDocuments';
  const isAuthOrSplash = currentRoute.name === 'Splash' || currentRoute.name === 'Auth';
  const showMobileBottomNav = !isAuthOrSplash && !isPreAuthLegal && TOP_LEVEL_ROUTES.has(currentRoute.name);
  const showDesktopRail = !isAuthOrSplash && !isPreAuthLegal;

  const renderScreen = () => {
    switch (currentRoute.name) {
      case 'Splash':
        return <SplashGateScreen onDone={replaceTop} />;
      case 'Auth':
        return (
          <AuthScreen
            onAuthenticated={() => navigate({ name: 'Home' })}
            onOpenBackendCenter={() => navigate({ name: 'BackendCenter' })}
            onOpenOnboarding={() => navigate({ name: 'Onboarding' })}
            onOpenLegal={(tab) => navigate({ name: 'LegalDocuments', initialTab: tab })}
          />
        );
      case 'Onboarding':
        return <OnboardingWizardScreen onDone={navigate} />;
      case 'Home':
        return (
          <FeedScreen
            onNavigate={navigate}
            onOpenMoreMenu={() => setShowMoreMenu(true)}
          />
        );
      case 'Discover':
        return <DiscoverScreen onNavigate={navigate} />;
      case 'Create':
        return (
          <CreateScreen
            initialSoundId={currentRoute.initialSoundId}
            editPostId={currentRoute.editPostId}
            aiDraft={currentRoute.aiDraft}
            initialMode={currentRoute.initialMode}
            duetSourcePostId={currentRoute.duetSourcePostId}
            initialChallengeTag={currentRoute.initialChallengeTag}
            onNavigate={navigate}
          />
        );
      case 'AiStudio':
        return (
          <AiStudioScreen
            initialTab={currentRoute.initialTab}
            prefillSessionId={currentRoute.prefillSessionId}
            prefillPostId={currentRoute.prefillPostId}
            onBack={goBack}
            onNavigate={navigate}
          />
        );
      case 'Inbox':
        return <InboxScreen onNavigate={navigate} />;
      case 'Profile':
        return <ProfileScreen onNavigate={navigate} />;
      case 'Dashboard':
        return <DashboardScreen onBack={goBack} onNavigate={navigate} />;
      case 'LiveDiscovery':
        return <LiveDiscoveryScreen onNavigate={navigate} />;
      case 'GamingDiscovery':
        return (
          <GamingDiscoveryScreen
            initialGame={currentRoute.initialGame}
            onNavigate={navigate}
          />
        );
      case 'LiveFeed':
        return (
          <LiveFeedScreen
            initialSessionId={currentRoute.initialSessionId}
            onNavigate={navigate}
          />
        );
      case 'LiveRoom':
        return (
          <LiveRoomScreen
            sessionId={currentRoute.sessionId}
            onBack={goBack}
            onNavigate={navigate}
          />
        );
      case 'GoLivePreview':
        return (
          <GoLivePreviewScreen
            initialMode={currentRoute.initialMode}
            onBack={goBack}
            onNavigate={navigate}
          />
        );
      case 'Recordings':
        return <RecordingsScreen onBack={goBack} onNavigate={navigate} />;
      case 'Notifications':
        return <NotificationsScreen onBack={goBack} onNavigate={navigate} />;
      case 'ChatThread':
        return (
          <ChatThreadScreen
            conversationId={currentRoute.conversationId}
            onBack={goBack}
            onNavigate={navigate}
          />
        );
      case 'Wallet':
        return <WalletScreen onBack={goBack} onNavigate={navigate} />;
      case 'CoinRecharge':
        return <CoinRechargeScreen onBack={goBack} />;
      case 'GiftCatalog':
        return <GiftCatalogScreen onBack={goBack} onNavigate={navigate} />;
      case 'AutonomousGifts':
        return (
          <AutonomousGiftsScreen
            prefillCreatorId={currentRoute.prefillCreatorId}
            prefillGiftId={currentRoute.prefillGiftId}
            prefillFestivalId={currentRoute.prefillFestivalId}
            onBack={goBack}
            onNavigate={navigate}
          />
        );
      case 'Earnings':
        return <EarningsScreen onBack={goBack} />;
      case 'Studio':
        return <CreatorStudioScreen onBack={goBack} onNavigate={navigate} />;
      case 'Settings':
        return <SettingsScreen onBack={goBack} onNavigate={navigate} />;
      case 'UserProfile':
        return (
          <UserProfileScreen
            creatorId={currentRoute.creatorId}
            onBack={goBack}
            onNavigate={navigate}
          />
        );
      case 'HashtagDetail':
        return (
          <HashtagDetailScreen
            tag={currentRoute.tag}
            onBack={goBack}
            onNavigate={navigate}
          />
        );
      case 'SoundDetail':
        return (
          <SoundDetailScreen
            soundId={currentRoute.soundId}
            onBack={goBack}
            onNavigate={navigate}
          />
        );
      case 'VideoDetail':
        return (
          <VideoDetailScreen
            postId={currentRoute.postId}
            onBack={goBack}
            onNavigate={navigate}
          />
        );
      case 'PlaylistDetail':
        return (
          <PlaylistDetailScreen
            playlistId={currentRoute.playlistId}
            onBack={goBack}
            onNavigate={navigate}
          />
        );
      case 'DigitalWellbeing':
        return <DigitalWellbeingScreen onBack={goBack} />;
      case 'CreatorSafety':
        return <CreatorSafetyCenterScreen onBack={goBack} />;
      case 'ContentAppeals':
        return <ContentAppealsScreen onBack={goBack} />;
      case 'CreatorMemberships':
        return <CreatorMembershipsScreen onBack={goBack} />;
      case 'CreatorMarketplace':
        return <CreatorMarketplaceScreen onBack={goBack} />;
      case 'LegalDocuments':
        return (
          <LegalDocumentsScreen
            initialTab={currentRoute.initialTab}
            onBack={goBack}
            onNavigate={preferences.isLoggedIn ? navigate : undefined}
          />
        );
      case 'BlockedAccounts':
        return <BlockedAccountsScreen onBack={goBack} onNavigate={navigate} />;
      case 'WatchHistory':
        return <WatchHistoryScreen onBack={goBack} onNavigate={navigate} />;
      case 'HelpSupport':
        return <HelpSupportScreen onBack={goBack} onNavigate={navigate} />;
      case 'BackendCenter':
        return <BackendCenterScreen onBack={goBack} />;
      default: {
        const _exhaustive: never = currentRoute;
        return _exhaustive;
      }
    }
  };

  const primaryNav: { name: AppRoute['name']; label: string; icon: React.ReactNode; badge?: number }[] = [
    { name: 'Home', label: tCopy.home, icon: <Home size={18} /> },
    { name: 'Discover', label: tCopy.discover, icon: <Compass size={18} /> },
    { name: 'Create', label: tCopy.create, icon: <Plus size={18} /> },
    { name: 'Inbox', label: tCopy.inbox, icon: <MessageSquare size={18} />, badge: unreadTotalCount },
    { name: 'Profile', label: tCopy.profile, icon: <User size={18} /> },
  ];

  const secondaryNav: { route: AppRoute; label: string; icon: React.ReactNode; badge?: number }[] = [
    { route: { name: 'LiveDiscovery' }, label: tCopy.live, icon: <Radio size={17} className="text-[#FF3158]" /> },
    { route: { name: 'GamingDiscovery' }, label: tCopy.navGaming, icon: <Gamepad2 size={17} className="text-[#25F4EE]" /> },
    { route: { name: 'GoLivePreview', initialMode: 'gaming' }, label: 'Go LIVE', icon: <Video size={17} className="text-[#FF7B54]" /> },
    { route: { name: 'Recordings' }, label: tCopy.navRecordings, icon: <Film size={17} className="text-[#38BDF8]" /> },
    { route: { name: 'Studio' }, label: tCopy.studioTitle, icon: <Clapperboard size={17} className="text-[#B388FF]" /> },
    { route: { name: 'Wallet' }, label: tCopy.wallet, icon: <Wallet size={17} className="text-[#FFD166]" /> },
    { route: { name: 'Settings' }, label: tCopy.settings, icon: <Settings size={17} /> },
  ];

  return (
    <div className="h-dvh w-full overflow-hidden flex bg-[var(--bg-primary)] text-[var(--text-primary)] lg-ambient-canvas">
      {/* Desktop Floating Liquid Glass Sidebar */}
      {showDesktopRail && (
        <aside className="hidden md:flex flex-col md:w-56 lg:w-64 shrink-0 m-2.5 mr-0 rounded-3xl lg-primary p-3.5 lg:p-4 justify-between">
          <div className="space-y-5 overflow-y-auto no-scrollbar">
            <button
              type="button"
              onClick={() => navigate({ name: 'Home' })}
              className="flex items-center gap-2.5 px-2 py-1 text-left cursor-pointer"
            >
              <AVYRAPlayLogo size={34} />
              <div>
                <AVYRAWordmark size="sm" />
                <div className="text-[10px] text-[var(--text-secondary)]">
                  @{preferences.myUsername}
                </div>
              </div>
            </button>

            <nav className="space-y-1">
              {primaryNav.map((item) => {
                const active = currentRoute.name === item.name;
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => {
                      if (item.name === 'Create') {
                        triggerHaptic('button3d', preferences.hapticsEnabled);
                        setShowCreateMenu(true);
                      } else {
                        navigate({ name: item.name } as AppRoute);
                      }
                    }}
                    className={`w-full min-h-[44px] flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/30 shadow-[0_6px_18px_rgba(242,56,104,0.16)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      {item.icon}
                      <span>{item.label}</span>
                    </span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#F23868] text-white font-mono-num text-[10px] font-bold">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="h-px bg-[var(--border-color)]" />

            <nav className="space-y-1">
              {secondaryNav.map((item) => {
                const active = currentRoute.name === item.route.name;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => navigate(item.route)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      {item.icon}
                      <span>{item.label}</span>
                    </span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#F23868] text-white font-mono-num text-[10px] font-bold">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {preferences.isGuest && (
            <div className="pt-3 border-t border-[var(--border-color)] flex flex-col gap-2">
              <button
                type="button"
                onClick={() => navigate({ name: 'Auth' })}
                className="w-full py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-bold cursor-pointer"
              >
                {tCopy.signInSignUp}
              </button>
            </div>
          )}
        </aside>
      )}

      {/* Main Content Area */}
      <main
        className={`flex-1 min-w-0 min-h-0 h-full relative ${
          currentRoute.name === 'Home' ||
          currentRoute.name === 'LiveFeed' ||
          currentRoute.name === 'LiveRoom' ||
          currentRoute.name === 'Create' ||
          currentRoute.name === 'GoLivePreview'
            ? 'overflow-hidden'
            : 'overflow-y-auto'
        }`}
      >
        {preferences.accountStatus === 'deactivated_temp' && !isAuthOrSplash && (
          <div className="sticky top-0 z-[var(--z-banner)] px-4 py-2 bg-[#FFD166] text-[#090612] text-xs font-extrabold flex items-center justify-between gap-2 shadow-lg">
            <span>{tCopy.deactivatedBanner}</span>
            <button
              type="button"
              onClick={() => void reactivateAccount()}
              className="px-3 py-1 rounded-full bg-[#090612] text-white text-[11px] font-bold cursor-pointer shrink-0"
            >
              {tCopy.reactivateNow}
            </button>
          </div>
        )}
        {renderScreen()}
      </main>

      {/* Mobile Floating Rounded Liquid Glass Bottom Dock */}
      {showMobileBottomNav && (
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-[var(--z-nav)] min-h-[64px] lg-dock-mobile px-2 pt-1.5 pb-[max(6px,env(safe-area-inset-bottom))] flex items-center justify-around">
          {primaryNav.map((item) => {
            const active = currentRoute.name === item.name;
            if (item.name === 'Create') {
              return (
                <button
                  key="Create"
                  type="button"
                  onClick={() => {
                    triggerHaptic('button3d', preferences.hapticsEnabled);
                    setShowCreateMenu(true);
                  }}
                  aria-label={tCopy.navCreateAria}
                  className="w-14 min-h-[44px] flex items-center justify-center cursor-pointer"
                >
                  <span className="w-12 h-9 rounded-2xl bg-gradient-to-r from-[#25F4EE] via-[#F23868] to-[#B388FF] p-[2px] shadow-[0_6px_22px_rgba(242,56,104,0.48)] btn-3d block">
                    <span className="w-full h-full rounded-[14px] bg-[var(--bg-primary)] flex items-center justify-center text-[var(--text-primary)]">
                      <Plus size={18} strokeWidth={3} />
                    </span>
                  </span>
                </button>
              );
            }
            return (
              <button
                key={item.name}
                type="button"
                onClick={() => navigate({ name: item.name } as AppRoute)}
                className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] px-3 py-1 rounded-2xl transition-colors cursor-pointer ${
                  active
                    ? 'text-[var(--accent)] bg-[var(--accent)]/12'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {item.icon}
                <span className="text-[10px] font-semibold leading-none">{item.label}</span>
                {active && (
                  <span className="w-1.5 h-1 rounded-full bg-[var(--accent)] mt-0.5" aria-hidden="true" />
                )}
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute top-0.5 right-1.5 px-1.5 py-[1px] rounded-full bg-[#F23868] text-white font-mono-num text-[9px] font-bold">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      )}

      {/* Global Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          onClick={clearToast}
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[var(--z-toast)] max-w-[calc(100vw-24px)] inline-flex items-center gap-2 px-4 py-2.5 rounded-full lg-frosted gift-pop-3d border border-[var(--accent)]/50 text-xs font-bold text-[var(--text-primary)] shadow-2xl cursor-pointer whitespace-nowrap"
        >
          <CheckCircle2 size={15} className="text-[#25F4EE] shrink-0" />
          <span className="truncate">{toast.text}</span>
        </div>
      )}

      {/* Global Sheets */}
      <MoreMenuBottomSheet
        open={showMoreMenu}
        onClose={() => setShowMoreMenu(false)}
        onNavigate={navigate}
      />
      <CreateMenuBottomSheet
        open={showCreateMenu}
        onClose={() => setShowCreateMenu(false)}
        onNavigate={navigate}
      />
      <GiftCelebrationOverlay
        celebration={latestGiftCelebration}
        onDismiss={clearGiftCelebration}
      />
      <GiftComboHUD />
      <GiftSendingAnimation
        event={latestAutonomousGiftSend}
        onComplete={clearAutonomousGiftSend}
      />
      <StoryViewerModal />
      <StoryCreatorModal />
      <OfflineIndicator label={tCopy.offlineBanner} />
    </div>
  );
};

const I18nProviderBridge: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { preferences, updatePrivacyAndPrefs } = useAVYRA();
  return (
    <I18nProvider
      language={preferences.language}
      onChangeLanguage={(nextLanguage) => updatePrivacyAndPrefs({ language: nextLanguage })}
    >
      {children}
    </I18nProvider>
  );
};

export function App() {
  return (
    <AVYRAProvider>
      <FrontendGapsProvider>
        <I18nProviderBridge>
          <AppShell />
        </I18nProviderBridge>
      </FrontendGapsProvider>
    </AVYRAProvider>
  );
}

export default App;

