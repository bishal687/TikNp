import { useRef, type KeyboardEvent } from 'react';

interface FeedTabProps {
  label: string;
  isActive: boolean;
  onClick: () => void;
  className: string;
  activeClassName: string;
  inactiveClassName: string;
  useTabRole?: boolean;
  tabIndex?: number;
  buttonRef?: (node: HTMLButtonElement | null) => void;
  live?: boolean;
}

function FeedTab({ label, isActive, onClick, className, activeClassName, inactiveClassName, useTabRole, tabIndex, buttonRef, live = false }: FeedTabProps) {
  return (
    <button
      ref={buttonRef}
      type="button"
      role={useTabRole ? "tab" : undefined}
      aria-selected={useTabRole ? isActive : undefined}
      aria-pressed={useTabRole ? undefined : isActive}
      tabIndex={tabIndex}
      onClick={onClick}
      className={`${className} ${isActive ? activeClassName : inactiveClassName}`}
    >
      {live && <span className="mr-1.5 inline-block h-1.5 w-1.5 animate-pulse rounded-full" style={{background:'#F23868', boxShadow:'0 0 8px #F23868, 0 0 14px rgba(242,56,104,0.6)'}} aria-hidden />}
      {label}
      {isActive && (
        <span
          className={`absolute bottom-0 left-1/2 h-0.5 w-6 -translate-x-1/2 rounded-full ${live ? '' : 'bg-white'}`}
          style={live ? {background:'linear-gradient(90deg, #F23868, #FF5C9E, #B388FF)', boxShadow:'0 0 10px rgba(242,56,104,0.8)'} : undefined}
          aria-hidden
        />
      )}
    </button>
  );
}

type FeedTabId = "following" | "forYou" | "live";

const FEED_TABS: Array<{ id: FeedTabId; label: string }> = [
  { id: "following", label: "Following" },
  { id: "forYou", label: "For You" },
  { id: "live", label: "LIVE" },
];

interface FeedTabBarProps {
  activeFeed: "following" | "forYou";
  liveMode: boolean;
  wrapperClassName: string;
  tabClassName: string;
  tabActiveClassName: string;
  tabInactiveClassName: string;
  useTabRole?: boolean;
  onFollowing: () => void;
  onForYou: () => void;
  onLive: () => void;
}

export function FeedTabBar({
  activeFeed, liveMode, wrapperClassName, tabClassName, tabActiveClassName, tabInactiveClassName, useTabRole = false,
  onFollowing, onForYou, onLive,
}: FeedTabBarProps) {
  const activeTab: FeedTabId = liveMode ? "live" : activeFeed;
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activateTab = (tab: FeedTabId) => {
    if (tab === "following") onFollowing();
    else if (tab === "forYou") onForYou();
    else onLive();
    tabRefs.current[FEED_TABS.findIndex(item => item.id === tab)]?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const currentIndex = FEED_TABS.findIndex(tab => tab.id === activeTab);
    let nextIndex = currentIndex;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % FEED_TABS.length;
    else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + FEED_TABS.length) % FEED_TABS.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = FEED_TABS.length - 1;
    else return;
    event.preventDefault();
    activateTab(FEED_TABS[nextIndex].id);
  };

  return (
    <div className={wrapperClassName} role="tablist" aria-label="Feed" onKeyDown={handleKeyDown}>
      {FEED_TABS.map((tab, index) => (
        <FeedTab
          key={tab.id}
          buttonRef={node => { tabRefs.current[index] = node; }}
          label={tab.label}
          isActive={activeTab === tab.id}
          live={tab.id === "live"}
          onClick={() => activateTab(tab.id)}
          className={tabClassName}
          activeClassName={tabActiveClassName}
          inactiveClassName={tabInactiveClassName}
          useTabRole={useTabRole}
          tabIndex={activeTab === tab.id ? 0 : -1}
        />
      ))}
    </div>
  );
}
