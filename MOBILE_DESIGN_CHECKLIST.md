# Mobile Design Update Checklist

## Phase 2: Core Pages (HIGH PRIORITY)

### Search.tsx
- [ ] Add `max-md:` responsive classes to tab bar
- [ ] Convert search results grid to 1-2 columns on mobile
- [ ] Responsive search input sizing
- [ ] Touch-friendly sort/filter controls
- [ ] Simplify video result cards for mobile

### Profile.tsx
- [ ] Responsive profile header (stack on mobile)
- [ ] Mobile-first video grid (1-2 cols)
- [ ] Touch-friendly tab navigation
- [ ] Responsive stats display
- [ ] Mobile-optimized action buttons

### Messages.tsx
- [ ] Convert 2-column layout to mobile stacking
- [ ] Option 1: Conversations full-width, chat below on mobile
- [ ] Option 2: Toggle between conversations and chat on mobile
- [ ] Mobile-optimized message bubbles
- [ ] Responsive chat input area
- [ ] Touch-friendly reply/delete actions

### Wallet.tsx
- [ ] Responsive balance card (stack elements on mobile)
- [ ] Mobile-friendly coin package grid (1-2 cols)
- [ ] Convert transaction table to card layout on mobile
- [ ] Touch-friendly action buttons
- [ ] Mobile-optimized pricing display

---

## Phase 3: Content/Social Pages (MEDIUM PRIORITY)

### Followers.tsx
- [ ] Responsive user cards (1 col mobile, 2+ desktop)
- [ ] Touch-friendly follow/unfollow buttons
- [ ] Mobile-optimized search input
- [ ] Add glassmorphic card styling
- [ ] Responsive menu interactions

### Notifications.tsx
- [ ] Add `max-md:` breakpoints to notification items
- [ ] Responsive tab bar
- [ ] Mobile-optimized icon sizing
- [ ] Touch-friendly action buttons
- [ ] Readable text sizing on small screens

### Saved.tsx
- [ ] Mobile-first video grid (1-2 cols)
- [ ] Responsive filter/sort controls
- [ ] Mobile-optimized card layout
- [ ] Touch-friendly action buttons
- [ ] Responsive pagination controls

### Hashtag.tsx
- [ ] Responsive hashtag header (stack stats)
- [ ] Mobile-first video grid
- [ ] Touch-friendly tabs
- [ ] Mobile-optimized hashtag info display
- [ ] Responsive sort controls

### Comments.tsx
- [ ] Responsive comment card layout
- [ ] Mobile-friendly reply form
- [ ] Larger touch targets for actions (like, reply, delete)
- [ ] Add glassmorphic styling to cards
- [ ] Mobile-optimized nesting visualization

### VideoDetail.tsx
- [ ] Responsive video player container
- [ ] Stacked layout on mobile (video full-width, details below)
- [ ] Mobile-friendly metadata display
- [ ] Touch-optimized action buttons
- [ ] Responsive related videos grid

### MessageRequests.tsx
- [ ] Responsive request card layout
- [ ] Touch-friendly accept/reject buttons
- [ ] Mobile-optimized user info display
- [ ] Add glass effects to cards
- [ ] Responsive pagination

### Create.tsx
- [ ] Responsive stage selector buttons
- [ ] Mobile-optimized video preview sizing
- [ ] Touch-friendly editor controls
- [ ] Responsive file input area
- [ ] Mobile-friendly stage transitions

### Upload.tsx
- [ ] Responsive form layout (stack on mobile)
- [ ] Mobile-friendly file input area
- [ ] Larger input fields for touch input
- [ ] Mobile-optimized preview sizing
- [ ] Responsive submit/cancel buttons

### EditPost.tsx
- [ ] Responsive editor layout
- [ ] Mobile-optimized preview sizing
- [ ] Touch-friendly form inputs
- [ ] Responsive caption editor
- [ ] Mobile-friendly hashtag input

---

## Phase 4: Account/Business Pages (LOW PRIORITY)

### Settings.tsx
- [ ] Responsive settings rows
- [ ] Touch-friendly button sizing
- [ ] Mobile-optimized icon display
- [ ] Stacked layout on mobile if needed
- [ ] Responsive category navigation

### AppearanceSettings.tsx
- [ ] Responsive theme selector grid (1-2 cols mobile)
- [ ] Mobile-friendly toggle switches
- [ ] Stacked layout for settings
- [ ] Responsive preview sizing
- [ ] Touch-friendly option selection

### PageDesignSettings.tsx
- [ ] Mobile preview sizing
- [ ] Responsive control layout
- [ ] Add glass styling if missing
- [ ] Touch-friendly design controls
- [ ] Responsive page preview

### Earnings.tsx
- [ ] Responsive stats display (stack on mobile)
- [ ] Mobile-optimized chart sizing
- [ ] Convert tables to card layout on mobile
- [ ] Touch-friendly sort/filter controls
- [ ] Readable text sizing on mobile

### PaymentHistory.tsx
- [ ] Convert transaction table to card layout on mobile
- [ ] Responsive column display
- [ ] Mobile-optimized status badges
- [ ] Touch-friendly filter controls
- [ ] Responsive date/amount display

### PayoutHistory.tsx
- [ ] Convert records table to card layout on mobile
- [ ] Responsive status display
- [ ] Touch-friendly action buttons
- [ ] Mobile-optimized record details
- [ ] Responsive pagination

### Studio.tsx
- [ ] Responsive dashboard grid (1 col mobile, multi-col desktop)
- [ ] Mobile-friendly stat cards
- [ ] Simplified mobile layout
- [ ] Mobile-optimized chart display
- [ ] Touch-friendly navigation

### Help.tsx
- [ ] Responsive accordion layout
- [ ] Mobile-friendly search input
- [ ] Add glass styling to cards
- [ ] Readable text sizing on mobile
- [ ] Touch-friendly expand/collapse

### Guidelines.tsx
- [ ] Responsive content layout
- [ ] Mobile-friendly text sizing and line-height
- [ ] Stacked sections on mobile
- [ ] Mobile-optimized image sizing
- [ ] Readable font sizes on small screens

---

## LIVE Pages (MEDIUM PRIORITY)

### LiveDiscoveryPage.tsx
- [ ] Mobile-first stream card grid (1-2 cols mobile, 3-4 cols desktop)
- [ ] Responsive category filter scroll
- [ ] Touch-friendly sort controls
- [ ] Smaller cards on mobile
- [ ] Mobile-optimized thumbnails
- [ ] Responsive search input

### LiveRoomPage.tsx
- [ ] Mobile layout: stack chat below video or side-by-side toggle
- [ ] Collapsible participant list on mobile
- [ ] Touch-friendly video player controls
- [ ] Mobile-optimized chat UI
- [ ] Responsive message input area
- [ ] Touch-friendly emoji/actions
- [ ] Responsive viewer count display

### LiveCreatorStudioPage.tsx
- [ ] Responsive dashboard layout (stack on mobile)
- [ ] Mobile-optimized settings controls
- [ ] Responsive preview window
- [ ] Touch-friendly buttons and toggles
- [ ] Stacked stat displays on mobile
- [ ] Mobile-friendly stream controls

---

## General Pattern Checklist

For each page update:

### Layout & Spacing
- [ ] Primary container has `max-md:p-0 md:p-X` responsive padding
- [ ] Gaps between items are responsive: `gap-3 max-md:gap-2`
- [ ] Margins follow responsive pattern
- [ ] No fixed-width elements breaking layout

### Responsive Breakpoints
- [ ] Mobile-first: rules apply to all screens, then overridden with `md:`, `lg:`, `xl:`
- [ ] Uses Tailwind breakpoints: `max-md:` (< 768px), `md:` (768px+), `lg:` (1024px+), `xl:` (1280px+)
- [ ] Grid layouts responsive: `grid-cols-1 md:grid-cols-2 lg:grid-cols-3`

### Touch Targets
- [ ] All buttons: `min-h-11 min-w-11` on mobile (44px)
- [ ] Interactive elements have `max-md:min-h-11 max-md:min-w-11`
- [ ] Spacing between buttons is sufficient for touch
- [ ] Icons scaled up on mobile if needed

### Typography
- [ ] Text sizes responsive on small screens
- [ ] Line-height sufficient for readability on mobile
- [ ] Font sizing scales with breakpoints if needed
- [ ] Long text wraps properly on mobile

### Glassmorphic Design
- [ ] Cards use: `border border-[var(--ds-border)] bg-[var(--ds-surface)]`
- [ ] Overlay effects: `bg-[var(--ds-overlay)]/35 backdrop-blur-sm`
- [ ] Shadows consistent: `shadow-[var(--ds-elevation-X)]`
- [ ] Border colors responsive if needed

### Mobile-Specific Features
- [ ] No horizontal scroll issues
- [ ] All content visible without pinch-zoom
- [ ] Form inputs properly sized for mobile keyboards
- [ ] Modals/dialogs sized for mobile screens
- [ ] Menus/dropdowns positioned correctly on mobile

### Testing
- [ ] Tested on 320px (small phone)
- [ ] Tested on 375px (standard phone)
- [ ] Tested on 768px (tablet)
- [ ] Tested on 1024px+ (desktop)
- [ ] Touch interaction testing on actual device
- [ ] No layout shift issues
- [ ] No horizontal overflow

---

## Reference Examples

### Responsive Grid Pattern (from Explore.tsx)
```tsx
<div className="grid grid-cols-2 gap-4 max-md:gap-3 md:grid-cols-3 xl:grid-cols-4">
  {/* items */}
</div>
```

### Responsive Padding Pattern
```tsx
<div className="max-md:p-0 md:p-2">
  {/* Mobile: no padding, Desktop: padding */}
</div>
```

### Responsive Border/Radius Pattern
```tsx
<div className="max-md:rounded-none max-md:border-0 md:rounded-[var(--ds-radius-xl)] md:border">
  {/* Mobile: full bleed, Desktop: card style */}
</div>
```

### Touch-Friendly Button Pattern (from Feed.tsx)
```tsx
<button className="max-md:min-h-11 max-md:min-w-11 px-4 py-2">
  {/* Mobile: 44x44px minimum, then padding */}
</button>
```

### Stacking Layout Pattern (Mobile First)
```tsx
<div className="flex flex-col max-md:gap-4 gap-6">
  {/* Mobile: flex-col (stacked), gap-4 */}
  {/* Desktop (gap override): gap-6 */}
</div>

{/* OR: Hide on mobile, show on desktop */}
<aside className="hidden xl:block">
  {/* Desktop sidebar */}
</aside>
```

### Mobile Action Rail Pattern (from Feed.tsx)
```tsx
<div className="flex flex-col items-center gap-2 xl:hidden">
  {/* Mobile: vertical action rail, hidden on xl+ */}
  <button className="max-md:min-h-11 max-md:min-w-11">Action</button>
</div>
```

---

## Priority Timeline

**Week 1**: Search, Profile, Messages, Wallet (Phase 2 core)
**Week 2**: Followers, Notifications, Saved, Hashtag, Comments, VideoDetail (Phase 3 priority)
**Week 3**: Create, Upload, EditPost, LiveDiscoveryPage, LiveRoomPage (Phase 3/LIVE remaining)
**Week 4+**: Phase 4 pages, LiveCreatorStudioPage, polish & testing

---

## Notes

- All changes should follow Feed.tsx and Explore.tsx as the reference implementation
- Use design system tokens: `--ds-bg`, `--ds-glass`, `--ds-gradient-card`, `--ds-overlay`, etc.
- Maintain glassmorphic aesthetic across all mobile updates
- Focus on touch usability (larger targets, spacing)
- Test on actual mobile devices, not just browser dev tools
- Keep updates within scope: mobile wrapping only, no feature changes
