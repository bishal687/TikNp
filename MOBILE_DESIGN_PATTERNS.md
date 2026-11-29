# Mobile Design Patterns - Quick Reference

This document provides copy-paste patterns for implementing mobile-responsive glassmorphic design across the TikNP user app.

---

## Pattern 1: Responsive Container (Base)

Use this for all main page containers to establish mobile-first responsive design.

```tsx
<div className="relative w-full h-full overflow-hidden bg-[var(--ds-bg)]">
  {/* Mobile padding: none, Desktop padding: 2 units */}
  <div className="max-md:p-0 md:p-2">
    {/* Content wrapper - add content inside */}
  </div>
</div>
```

**Why**: 
- Mobile gets full-bleed layout
- Desktop gets contained padding
- Always mobile-first (no breakpoint means applies to all)

---

## Pattern 2: Responsive Grid

Use for content grids (videos, posts, users, etc.) - **REFERENCE: Explore.tsx**

```tsx
{/* Video/Post Grid - 2 cols mobile → 3 cols tablet → 4 cols desktop */}
<div className="grid grid-cols-2 gap-4 max-md:gap-3 md:grid-cols-3 xl:grid-cols-4">
  {items.map(item => (
    <article key={item.id} className="aspect-[9/16] rounded-3xl max-md:rounded-[20px] overflow-hidden">
      {/* Card content */}
    </article>
  ))}
</div>

{/* User List Grid - 1 col mobile → 2 cols tablet → 3 cols desktop */}
<div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
  {users.map(user => (
    <div key={user.id} className="p-4 rounded-xl border border-[var(--ds-border)]">
      {/* User card */}
    </div>
  ))}
</div>

{/* Flexible Grid - adapt to content */}
<div className="grid gap-3 max-md:gap-2 grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
  {/* items */}
</div>
```

**Sizes**:
- Small items (thumbnails): 1-4 cols
- Medium items (cards): 1-3 cols  
- Large items (heroes): 1-2 cols

**Gap spacing**:
- Mobile: 3 (`gap-3`)
- Mobile tighter: 2 (`gap-2`)
- Desktop: 4 (`gap-4`) or 6 (`gap-6`)

---

## Pattern 3: Responsive Layout (Stacking)

Use when you need different layout directions on mobile vs desktop.

```tsx
{/* Stack on mobile, horizontal on desktop */}
<div className="flex flex-col max-md:gap-4 gap-6 md:flex-row">
  <div className="flex-1">{/* Primary content */}</div>
  <aside className="max-md:order-first md:w-64">{/* Secondary content */}</aside>
</div>

{/* Full-width mobile, 2-column desktop */}
<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
  <div>{/* Column 1 */}</div>
  <div>{/* Column 2 */}</div>
</div>

{/* Hide sidebar on mobile, show on desktop */}
<div className="flex gap-4">
  <main className="flex-1">{/* Main content */}</main>
  <aside className="hidden xl:block w-80">{/* Desktop sidebar */}</aside>
</div>

{/* Mobile: vertical stack, Tablet: 2 col, Desktop: 3 col */}
<div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
  {/* items */}
</div>
```

**Common scenarios**:
- Messages: stack chat below conversations on mobile
- VideoDetail: stack video below details on mobile
- Messages + Notifications: show full-width on mobile, sidebar on desktop

---

## Pattern 4: Touch-Friendly Interactive Elements

Use on ALL buttons, links, and interactive elements - **REFERENCE: Feed.tsx**

```tsx
{/* Button with responsive sizing */}
<button className="max-md:min-h-11 max-md:min-w-11 px-4 py-2 rounded-lg">
  Action
</button>

{/* Icon button with guaranteed touch target */}
<button className="grid place-items-center h-10 w-10 max-md:h-11 max-md:w-11 rounded-lg">
  <IconComponent />
</button>

{/* Flexible button with text and icon */}
<button className="flex items-center gap-2 px-3 py-2 max-md:px-4 max-md:py-3 rounded-lg">
  <IconComponent />
  <span>Text</span>
</button>

{/* Minimum touch size with scaling */}
<button className="relative h-9 w-9 max-md:h-11 max-md:w-11 rounded-full">
  {/* Content: icon or text */}
</button>
```

**Rules**:
- **Minimum 44x44px** on mobile: `max-md:min-h-11 max-md:min-w-11`
- Larger on mobile helps fat-finger errors
- Space between buttons ≥ 8px (use `gap-2` or `gap-3`)
- Hover states always defined
- Focus rings always visible

---

## Pattern 5: Glassmorphic Card

Use for all card-based layouts (photos, posts, messages, etc.)

```tsx
{/* Basic card with glass effect */}
<div className="border border-[var(--ds-border)] rounded-xl bg-[var(--ds-surface)] shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)]">
  {/* content */}
</div>

{/* Card with glass overlay effect */}
<div className="border border-[var(--ds-border-subtle)]/30 rounded-2xl bg-[var(--ds-overlay)]/35 backdrop-blur-sm shadow-[var(--ds-elevation-2)]">
  {/* content - appears frosted glass style */}
</div>

{/* Gradient card (premium feel) */}
<div className="border border-[var(--ds-border)] rounded-2xl bg-[var(--ds-gradient-card)] shadow-[var(--ds-card-depth-rest),var(--ds-highlight-medium)]">
  {/* content */}
</div>

{/* Card with hover elevation */}
<div className="border border-[var(--ds-border)] rounded-xl bg-[var(--ds-surface)] shadow-[var(--ds-elevation-1)] transition-all duration-[var(--ds-motion-base)] hover:-translate-y-1 hover:shadow-[var(--ds-elevation-3)] hover:border-[var(--ds-border-hover)]">
  {/* content */}
</div>

{/* Mobile: full-bleed, Desktop: card style */}
<div className="max-md:rounded-none max-md:border-0 max-md:shadow-none md:border md:rounded-xl md:shadow-[var(--ds-elevation-1)]">
  {/* content */}
</div>
```

**Commonly stacked tokens**:
```tsx
// Often combined like this:
className="border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/75 rounded-[var(--ds-radius-xl)] shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)] transition-all hover:-translate-y-1"
```

---

## Pattern 6: Mobile Action Rail

Use for bottom-mounted action buttons on mobile - **REFERENCE: Feed.tsx**

```tsx
{/* Mobile action rail - vertical column of buttons, hidden on desktop */}
<div className="flex flex-col items-center gap-2 xl:hidden">
  <button className="bg-[var(--ds-overlay)]/35 backdrop-blur-sm border border-[var(--ds-border-subtle)]/30 rounded-2xl p-2 max-md:min-h-11 max-md:min-w-11">
    <IconComponent size="lg" />
    <span className="text-[10px] font-bold">{count}</span>
  </button>
  {/* More action buttons */}
</div>

{/* Position at bottom-right on mobile, side panel on desktop */}
<div className="fixed bottom-20 right-4 z-10 xl:static xl:absolute xl:bottom-auto xl:right-auto">
  {/* Action rail container */}
</div>
```

**Used for**:
- Like, comment, save, share buttons on Feed
- Quick actions on video cards
- Navigation on mobile when sidebar hidden

---

## Pattern 7: Responsive Typography

Use for text that needs to scale across breakpoints.

```tsx
{/* Responsive heading */}
<h1 className="text-2xl max-md:text-xl md:text-3xl font-bold">
  Heading
</h1>

{/* Responsive body text */}
<p className="text-sm max-md:text-xs md:text-base leading-relaxed">
  Body text that scales smoothly across devices
</p>

{/* Line clamping for mobile */}
<p className="line-clamp-2 max-md:line-clamp-1 md:line-clamp-3">
  Description text limited to 1 line on mobile, 2-3 on desktop
</p>

{/* Responsive font weight */}
<span className="font-semibold max-md:font-bold md:font-semibold">
  Accent text
</span>
```

**Scale recommendations**:
- Mobile: smaller by 1-2 steps (xs → sm → base)
- Desktop: larger or same size
- Always test readability

---

## Pattern 8: Responsive Tables (Convert to Cards)

Tables don't work on mobile - convert to card layout.

```tsx
{/* Desktop: Table layout (using CSS Grid to look like table) */}
<div className="hidden md:grid gap-4">
  <div className="grid grid-cols-5 gap-4 font-semibold pb-4 border-b">
    <div>Column 1</div>
    <div>Column 2</div>
    <div>Column 3</div>
    <div>Column 4</div>
    <div>Column 5</div>
  </div>
  {items.map(item => (
    <div key={item.id} className="grid grid-cols-5 gap-4 items-center py-4 border-b">
      <div>{item.col1}</div>
      <div>{item.col2}</div>
      <div>{item.col3}</div>
      <div>{item.col4}</div>
      <div>{item.col5}</div>
    </div>
  ))}
</div>

{/* Mobile: Card layout */}
<div className="md:hidden space-y-4">
  {items.map(item => (
    <div key={item.id} className="border border-[var(--ds-border)] rounded-lg p-4 space-y-2">
      <div className="flex justify-between">
        <span className="text-xs text-[var(--ds-text-secondary)]">Column 1</span>
        <span className="font-semibold">{item.col1}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-xs text-[var(--ds-text-secondary)]">Column 2</span>
        <span>{item.col2}</span>
      </div>
      {/* More rows */}
    </div>
  ))}
</div>
```

**Used for**:
- Payment/transaction history (Earnings, PaymentHistory, PayoutHistory)
- Any data table that gets too wide on mobile

---

## Pattern 9: Responsive Hero Section

Use for feature cards, featured content, or large displays.

```tsx
{/* Full-bleed mobile hero, contained desktop hero */}
<section className="max-md:rounded-none md:rounded-3xl overflow-hidden">
  <div className="relative aspect-video max-md:h-[240px] md:h-[360px] lg:h-[480px] overflow-hidden bg-[var(--ds-media-bg)]">
    <img src={image} alt="" className="w-full h-full object-cover" />
    <div className="absolute inset-0 bg-gradient-to-t from-[var(--ds-overlay-strong)] via-transparent" />
    <div className="absolute bottom-0 left-0 right-0 p-4 md:p-6">
      <h2 className="text-xl max-md:text-lg md:text-2xl font-bold text-white">
        {title}
      </h2>
    </div>
  </div>
</section>
```

**Used for**:
- Featured posts on Explore
- Video player backgrounds on Feed
- Featured sections on pages

---

## Pattern 10: Mobile Navigation Toggle

Use when sidebar or navigation needs to be hidden on mobile.

```tsx
{/* Collapsible sidebar navigation */}
<div className="flex gap-4">
  <main className="flex-1 min-w-0">{/* Main content */}</main>
  
  {/* Desktop sidebar */}
  <aside className="hidden lg:block w-80 border-l border-[var(--ds-border)] px-4">
    {/* Sidebar content - always visible on desktop */}
  </aside>
  
  {/* Mobile navigation */}
  <div className="lg:hidden fixed bottom-0 left-0 right-0 border-t border-[var(--ds-border)] bg-[var(--ds-bg)] p-4 flex gap-2">
    {/* Mobile nav buttons */}
  </div>
</div>

{/* OR: Toggle modal on mobile */}
{navOpen && (
  <div className="fixed inset-0 z-50 bg-black/50 md:hidden">
    <div className="absolute bottom-0 left-0 right-0 bg-[var(--ds-bg)] p-4 rounded-t-2xl max-h-[80vh] overflow-auto">
      {/* Navigation menu */}
    </div>
  </div>
)}
```

**Used for**:
- Messages: show conversations full-width on mobile, sidebar on desktop
- Notifications: show main feed on mobile, filters on desktop

---

## Pattern 11: Responsive Form

Use for forms, inputs, and submission flows.

```tsx
{/* Full-width form on mobile, contained on desktop */}
<form className="space-y-4 max-w-md md:max-w-lg">
  <div className="space-y-2">
    <label className="block text-sm font-semibold text-[var(--ds-text-primary)]">
      Label
    </label>
    <input 
      type="text"
      className="w-full px-4 py-3 max-md:py-4 rounded-lg border border-[var(--ds-border)] bg-[var(--ds-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]"
      placeholder="Larger touch target on mobile"
    />
  </div>
  
  <button className="w-full py-3 max-md:py-4 rounded-lg bg-[var(--ds-accent)] text-[var(--ds-accent-foreground)] font-bold">
    Submit
  </button>
</form>
```

**Key points**:
- Inputs need larger `py` on mobile for touch
- Full-width on mobile, constrained on desktop
- Clear labels above inputs
- Adequate spacing between form fields

---

## Pattern 12: Empty State (Mobile-Responsive)

Use when no content to display.

```tsx
<div className="flex flex-col items-center justify-center gap-4 py-16 max-md:py-12 px-4">
  <IconComponent size="lg" className="text-[var(--ds-text-secondary)]" />
  <div className="text-center">
    <h3 className="text-lg font-semibold text-[var(--ds-text-primary)] mb-1">
      No content found
    </h3>
    <p className="text-sm text-[var(--ds-text-secondary)] max-md:text-xs">
      Try searching for something different
    </p>
  </div>
  <button className="mt-4 px-4 py-2 max-md:min-h-11 rounded-lg bg-[var(--ds-accent)] text-[var(--ds-accent-foreground)]">
    Browse all
  </button>
</div>
```

---

## Pattern 13: Loading State

Use for skeleton loaders and loading states.

```tsx
{/* Loading skeleton - card grid */}
<div className="grid grid-cols-2 gap-4 max-md:gap-3 md:grid-cols-3 xl:grid-cols-4">
  {Array.from({ length: 8 }, (_, i) => (
    <div key={i} className="aspect-[9/16] rounded-3xl max-md:rounded-[20px] bg-[var(--ds-surface)] animate-pulse" />
  ))}
</div>

{/* Loading skeleton - list items */}
<div className="space-y-3">
  {Array.from({ length: 5 }, (_, i) => (
    <div key={i} className="flex gap-3 p-3 rounded-lg bg-[var(--ds-surface)] animate-pulse">
      <div className="h-12 w-12 rounded-full bg-[var(--ds-bg)]" />
      <div className="flex-1 space-y-2">
        <div className="h-4 bg-[var(--ds-bg)] rounded w-24" />
        <div className="h-3 bg-[var(--ds-bg)] rounded w-32" />
      </div>
    </div>
  ))}
</div>
```

---

## Pattern 14: Modal/Dialog (Mobile-Optimized)

Use for modals that need to work on all screen sizes.

```tsx
{/* Full-screen mobile, centered desktop modal */}
<div className="fixed inset-0 z-50 bg-black/50 flex items-end md:items-center justify-center p-0 md:p-4">
  <div className="w-full max-md:max-h-[80vh] max-w-md bg-[var(--ds-bg)] rounded-t-3xl max-md:rounded-none md:rounded-2xl shadow-2xl overflow-auto max-md:max-w-none">
    {/* Modal content */}
    <div className="p-4 md:p-6 space-y-4">
      <h2 className="text-xl font-bold">Modal title</h2>
      <p>Modal content</p>
      <div className="flex gap-2">
        <button className="flex-1 py-3 max-md:py-4 rounded-lg bg-[var(--ds-surface)] border border-[var(--ds-border)]">
          Cancel
        </button>
        <button className="flex-1 py-3 max-md:py-4 rounded-lg bg-[var(--ds-accent)] text-[var(--ds-accent-foreground)]">
          Confirm
        </button>
      </div>
    </div>
  </div>
</div>
```

**Mobile modal behavior**:
- Slide up from bottom on mobile
- Centered overlay on desktop
- Full width on mobile, constrained on desktop
- Touch-friendly close button

---

## Quick Checklist

For every page update, verify:

- [ ] Mobile-first responsive: rules apply to all, then `md:`, `lg:`, `xl:` override
- [ ] No fixed widths breaking layout
- [ ] All buttons/inputs: `max-md:min-h-11 max-md:min-w-11` or similar
- [ ] Grids responsive: different col counts per breakpoint
- [ ] Touch spacing: `gap-2` to `gap-4` between interactive elements
- [ ] Glass effects: `backdrop-blur-sm`, `--ds-overlay`, appropriate transparency
- [ ] Text readable: responsive font sizes, adequate line-height
- [ ] No horizontal overflow on mobile
- [ ] Tested on 320px, 375px, 768px, 1024px, 1440px
- [ ] All interactive elements have hover/focus states

---

## Design Tokens Reference

```
Colors:
  --ds-bg ..................... Page background
  --ds-surface ................ Card/surface background
  --ds-overlay ................ Semi-transparent overlay
  --ds-text-primary ........... Main text
  --ds-text-secondary ......... Secondary text
  --ds-accent ................. Primary accent color
  --ds-glass .................. Glassmorphic effect
  --ds-gradient-card .......... Gradient for cards

Sizing (Tailwind):
  11 = 44px (min touch target)
  10 = 40px
  9  = 36px

Spacing (Tailwind):
  1 = 4px,  2 = 8px,  3 = 12px,  4 = 16px
  6 = 24px, 8 = 32px

Breakpoints:
  max-md: < 768px (mobile)
  md:    ≥ 768px (tablet)
  lg:    ≥ 1024px (desktop)
  xl:    ≥ 1280px (large desktop)
```

---

## Common Mistakes to Avoid

❌ **Don't**: Use desktop-first approach
✅ **Do**: Write base styles for mobile, add `md:` for desktop overrides

❌ **Don't**: Mix breakpoints (sometimes `sm:`, sometimes `md:`)
✅ **Do**: Stick to `max-md:`, `md:`, `lg:`, `xl:` consistently

❌ **Don't**: Use fixed pixel widths
✅ **Do**: Use fluid layouts with `flex`, `grid`, percentages

❌ **Don't**: Make buttons/inputs too small
✅ **Do**: Ensure 44x44px minimum touch targets

❌ **Don't**: Ignore hover/focus states on interactive elements
✅ **Do**: Always define all interactive states

❌ **Don't**: Use hardcoded colors
✅ **Do**: Use design system CSS variables

❌ **Don't**: Skip testing on actual devices
✅ **Do**: Test on real phones (320px, 375px minimum)
