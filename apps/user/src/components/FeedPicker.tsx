import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronDownIcon } from './icons';

type FeedOption = 'forYou' | 'following';

const FEED_OPTIONS: Array<{ id: FeedOption; label: string }> = [
  { id: 'forYou', label: 'For You' },
  { id: 'following', label: 'Following' },
];

export function FeedPicker({
  activeFeed,
  onForYou,
  onFollowing,
}: {
  activeFeed: FeedOption;
  onForYou: () => void;
  onFollowing: () => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const menuId = useId();
  const activeIndex = FEED_OPTIONS.findIndex(option => option.id === activeFeed);
  const [focusedIndex, setFocusedIndex] = useState(activeIndex);
  const activeLabel = FEED_OPTIONS[activeIndex]?.label ?? 'For You';

  useEffect(() => {
    if (!open) return;
    setFocusedIndex(activeIndex);
    const frame = window.requestAnimationFrame(() => itemRefs.current[activeIndex]?.focus());
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open, activeIndex]);

  const close = (restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  };

  const select = (option: FeedOption) => {
    close();
    if (option === 'forYou') onForYou();
    else onFollowing();
  };

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    let nextIndex = focusedIndex;
    if (event.key === 'ArrowDown') nextIndex = (focusedIndex + 1) % FEED_OPTIONS.length;
    else if (event.key === 'ArrowUp') nextIndex = (focusedIndex - 1 + FEED_OPTIONS.length) % FEED_OPTIONS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = FEED_OPTIONS.length - 1;
    else if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
      return;
    } else if (event.key === 'Tab') {
      close();
      return;
    } else return;
    event.preventDefault();
    itemRefs.current[nextIndex]?.focus();
  };

  return (
    <div ref={rootRef} className="pointer-events-auto relative md:hidden">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen(value => !value)}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className="feed-picker-trigger flex h-12 items-center gap-2 rounded-full border border-white/15 bg-black/30 px-4 text-[14px] font-bold text-white shadow-[0_4px_16px_rgba(0,0,0,0.18)] backdrop-blur-xl transition-all duration-[var(--ds-motion-fast)] hover:bg-black/45 active:scale-95"
      >
        <span>{activeLabel}</span>
        <ChevronDownIcon
          size="sm"
          color="inherit"
          duotone={false}
          className={`transition-transform duration-[var(--ds-motion-fast)] ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Choose feed"
          onKeyDown={handleMenuKeyDown}
          className="absolute left-0 top-full z-50 mt-2 w-36 rounded-2xl border border-white/10 bg-[rgba(12,12,18,0.9)] p-1.5 shadow-2xl backdrop-blur-xl"
        >
          {FEED_OPTIONS.map((option, index) => {
            const selected = option.id === activeFeed;
            return (
              <button
                key={option.id}
                ref={node => { itemRefs.current[index] = node; }}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                tabIndex={-1}
                onFocus={() => setFocusedIndex(index)}
                onClick={() => select(option.id)}
                className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[13px] font-semibold transition-colors focus:bg-white/10 focus:text-white focus:outline-none ${selected ? 'bg-white/10 text-white' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${selected ? 'bg-white' : 'bg-transparent'}`} aria-hidden />
                {option.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
