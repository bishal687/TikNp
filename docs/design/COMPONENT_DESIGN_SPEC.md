# Minimalist Component Design Specification

> **Source of truth** for all component visual design in the TikNP minimalist design system.
> All components must use `--ds-*` tokens only. No hardcoded hex, no gradients, no glassmorphism.

---

## Design Principles

| Principle | Rule |
|---|---|
| **Single accent** | Only `--ds-accent` (#3B82F6) for interactive states |
| **Solid surfaces** | `.surface` / `.surface-elevated` — no backdrop-filter, no transparency layers |
| **Minimal depth** | 2 shadow levels only (`--ds-shadow-sm`, `--ds-shadow-md`) |
| **No decoration** | No gradients, glows, animated borders, shimmer, float, pulse |
| **Consistent radius** | 3 sizes: `--ds-radius-sm` (6px), `--ds-radius-md` (10px), `--ds-radius-lg` (14px) |
| **Typography scale** | 7 steps only, 3 line heights, 4 weights |
| **Motion restraint** | 3 transition speeds, respect `prefers-reduced-motion` |

---

## Color Application Rules

| Element | Token |
|---|---|
| App background | `--ds-bg` |
| Card/panel background | `--ds-surface` |
| Modal/popover background | `--ds-surface-elevated` |
| Primary text | `--ds-text-primary` |
| Secondary text | `--ds-text-secondary` |
| Placeholder/muted text | `--ds-text-muted` |
| Borders | `--ds-border` |
| Hover/focus borders | `--ds-border-hover` |
| Primary actions (CTA) | `--ds-accent` bg, white text |
| Primary hover | `--ds-accent-hover` |
| Focus rings | `--ds-accent` |
| Success states | `--ds-success` |
| Warning states | `--ds-warning` |
| Error states | `--ds-error` |
| Accent backgrounds (badges, tags) | `--ds-accent-muted` |

---

## Component Specifications

### 1. Button

**Variants:**
| Variant | Background | Text | Border | Hover |
|---|---|---|---|---|
| `primary` | `--ds-accent` | white | none | `--ds-accent-hover` |
| `secondary` | `--ds-surface-elevated` | `--ds-text-primary` | `--ds-border` | `--ds-surface`, `--ds-border-hover` |
| `outline` | transparent | `--ds-text-primary` | `--ds-border-hover` | `--ds-accent-muted`, `--ds-accent` |
| `ghost` | transparent | `--ds-text-secondary` | none | `--ds-text-primary`, `--ds-surface` |
| `danger` | `--ds-error` | white | none | `#DC2626` |

**States:**
- `loading`: show spinner, disable, keep width
- `disabled`: `opacity-50`, `cursor-not-allowed`
- `focus-visible`: 2px `--ds-accent` ring, 2px offset

**Sizes:** Single size only (`px-4 py-2`, `text-sm` / `tn-btn-text`)

**Icons:** `iconLeft` / `iconRight` — 18×18, `gap-2`

---

### 2. IconButton

**Base:** `p-2`, `rounded-[var(--ds-radius-md)]`, `text-[var(--ds-text-secondary)]`

**Hover:** `bg-[var(--ds-surface)]`, `text-[var(--ds-text-primary)]`

**Focus:** 2px `--ds-accent` ring

**Required:** `label` prop for accessibility

**Icon size:** 18×18 (default), 20×20 (large)

---

### 3. Input / Textarea

**Base:**
```
bg-[var(--ds-surface)]
border-[var(--ds-border)]
rounded-[var(--ds-radius-md)]
px-4 py-2.5
text-[var(--ds-text-primary)]
placeholder-[var(--ds-text-muted)]
tn-body
```

**Focus:**
```
border-[var(--ds-accent)]
ring-2 ring-[var(--ds-accent)]
outline-none
```

**Error:**
```
border-[var(--ds-error)]
focus: border-[var(--ds-error)]
focus: ring-[var(--ds-error)]
```

**Label:** `tn-body-sm font-medium text-[var(--ds-text-secondary)] mb-1.5`

**Helper text:** `tn-body-sm text-[var(--ds-text-muted)] mt-1`

**Error text:** `tn-body-sm text-[var(--ds-error)] mt-1`

**Textarea:** Same as Input, add `resize-none`, `min-height: 90px`

---

### 4. Card / Surface

| Class | Background | Border | Radius | Shadow | Use |
|---|---|---|---|---|---|
| `.surface` | `--ds-surface` | `--ds-border` | `--ds-radius-md` | none | Default cards, panels |
| `.surface-elevated` | `--ds-surface-elevated` | `--ds-border` | `--ds-radius-lg` | `--ds-shadow-md` | Modals, dropdowns, popovers |
| `.surface-hover` | (transition) | `--ds-border-hover` on hover | — | `--ds-shadow-md` on hover | Interactive cards |

**Padding:** Internal content uses `p-4` (16px) or `p-5` (20px) for larger cards

---

### 5. Badge

**Variants:**
| Variant | Background | Text | Border |
|---|---|---|---|
| `default` | `--ds-surface-elevated` | `--ds-text-secondary` | `--ds-border` |
| `accent` | `--ds-accent-muted` | `--ds-accent` | `--ds-accent` |
| `success` | `rgba(34,197,94,0.12)` | `--ds-success` | `--ds-success` |
| `warning` | `rgba(245,158,11,0.12)` | `--ds-warning` | `--ds-warning` |
| `error` | `rgba(239,68,68,0.12)` | `--ds-error` | `--ds-error` |

**Base:** `inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--ds-radius-md)] text-xs font-medium`

**Icons:** 12×12, `gap-1`

---

### 6. Avatar

**Sizes:** 32, 36, 40 (default), 48, 56, 64, 80, 120

**Base:** `rounded-full object-cover ring-2 ring-[var(--ds-border)]`

**Status indicator:** `absolute bottom-1 right-1 w-3 h-3 rounded-full border-2 border-[var(--ds-bg)]`
- `online`: `bg-[var(--ds-success)]`
- `offline`: `bg-[var(--ds-text-muted)]`

**Fallback (no src):** Centered initial, `bg-[var(--ds-surface-elevated)]`, `text-[var(--ds-text-secondary)]`, `font-medium`

---

### 7. Tabs

**Container:** `overflow-x-auto -mb-px`

**Tab list:** `flex gap-1 border-b border-[var(--ds-border)] min-w-max`, `role="tablist"`

**Tab button:**
```
px-4 py-2 text-sm font-medium border-b-2 -mb-px
tn-body-sm whitespace-nowrap transition-colors duration-150
role="tab" aria-selected tabIndex={0/-1}
```

**Active:** `border-[var(--ds-accent)] text-[var(--ds-accent)]`

**Inactive:** `border-transparent text-[var(--ds-text-secondary)] hover:text-[var(--ds-text-primary)] hover:bg-[var(--ds-surface)] rounded-t-[var(--ds-radius-sm)]`

**Focus:** Standard focus-visible ring

---

### 8. Dialog

**Backdrop:** `fixed inset-0 bg-black/60 z-50`

**Panel:**
```
surface-elevated
rounded-[var(--ds-radius-lg)]
p-6
w-full max-w-md
```

**Header:** `flex items-center justify-between mb-4`
- Title: `tn-h3`
- Close: `IconButton` with `×`, `aria-label="Close dialog"`

**Focus trap:** Implemented (Tab cycles within panel, Escape closes, focus restored on close)

**ARIA:** `role="dialog"`, `aria-modal="true"`, `aria-labelledby="title-id"`

---

### 9. Toast

**Position:** `fixed bottom-6 left-1/2 -translate-x-1/2 z-50`

**Base:** `surface-elevated px-4 py-3 rounded-[var(--ds-radius-md)] shadow-[var(--ds-shadow-md)] flex items-center gap-3`

**Border accent:** `border-l-4` with variant color:
- `default`: `--ds-border`
- `success`: `--ds-success`
- `warning`: `--ds-warning`
- `error`: `--ds-error`

**Content:** `tn-body-sm font-medium text-[var(--ds-text-primary)]`

**Close:** `IconButton` (18×18), `aria-label="Dismiss notification"`

**ARIA:** `role="status"`, `aria-live="polite"`

---

### 10. Spinner

**Base:** `animate-spin text-[var(--ds-accent)]`

**Sizes:** 16, 20 (default), 24, 32

**SVG:** 24×24 viewBox, `strokeWidth="4"`, `strokeLinecap="round"`

---

### 11. Progress

**Track:** `w-full h-2 bg-[var(--ds-surface-elevated)] rounded-full overflow-hidden`

**Fill:** `h-full bg-[var(--ds-accent)] transition-all duration-300`

**ARIA:** `role="progressbar"`, `aria-valuenow`, `aria-valuemin=0`, `aria-valuemax=100`

---

### 12. Toggle (Switch)

**Track:** `relative w-11 h-6 rounded-[var(--ds-radius-pill)] transition-colors duration-150`
- `unchecked`: `bg-[var(--ds-surface-elevated)]`
- `checked`: `bg-[var(--ds-accent)]`

**Thumb:** `block w-4 h-4 bg-white rounded-full transition-transform duration-150`
- `unchecked`: `translate-x-1`
- `checked`: `translate-x-6`

**Focus:** 2px `--ds-accent` ring

**ARIA:** `role="switch"`, `aria-checked`, `aria-label`

---

### 13. Tooltip

**Trigger:** `group inline-flex`, `tabIndex=0`, `focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)]`

**Tooltip:** `absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs rounded-[var(--ds-radius-sm)] bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] text-[var(--ds-text-primary)] whitespace-nowrap z-50 tn-body-sm`

**Visibility:** `opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity`

**ARIA:** `role="tooltip"`

---

### 14. SearchInput

**Wrapper:** `relative w-full`

**Icon:** `absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)]` (16×16)

**Input:**
```
w-full bg-[var(--ds-surface)] border border-[var(--ds-border)]
rounded-[var(--ds-radius-md)] pl-10 pr-4 py-2
text-sm text-[var(--ds-text-primary)] placeholder-[var(--ds-text-muted)]
focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)] focus:border-[var(--ds-accent)]
transition-colors duration-150
```

---

### 15. Select (Native)

**Same as Input**, add:
- `appearance-none`
- `background-image: url("data:image/svg+xml,<svg>...</svg>")` for custom chevron
- `pr-10` for chevron space

---

### 16. Checkbox / Radio

**Base:** `w-4 h-4 rounded-[var(--ds-radius-sm)] border-[var(--ds-border)] text-[var(--ds-accent)] bg-[var(--ds-surface)]`

**Focus:** `ring-2 ring-[var(--ds-accent)] ring-offset-2 ring-offset-[var(--ds-bg)]`

**Checked:** `bg-[var(--ds-accent)] border-[var(--ds-accent)]`

**Label:** `tn-body text-[var(--ds-text-primary)] ml-2 cursor-pointer`

---

### 17. Divider / Separator

**Horizontal:** `h-px bg-[var(--ds-border)]` or `border-t border-[var(--ds-border)]`

**Vertical:** `w-px bg-[var(--ds-border)]` or `border-l border-[var(--ds-border)]`

**With label:** `flex items-center gap-4` — label in center, dividers flex-1

---

### 18. Table

**Container:** `overflow-x-auto`

**Table:** `w-full border-collapse`

**Header:** `text-left tn-body-sm font-semibold text-[var(--ds-text-secondary)] pb-2 border-b border-[var(--ds-border)]`

**Cell:** `tn-body text-[var(--ds-text-primary)] py-3 border-b border-[var(--ds-border)]`

**Row hover:** `hover:bg-[var(--ds-surface-elevated)]` (on tbody tr)

**Responsive:** Horizontal scroll on mobile, no column hiding

---

### 19. Dropdown / Popover

**Trigger:** Button or IconButton

**Panel:** `.surface-elevated` positioned via floating UI / Radix

**Items:** `px-3 py-2 tn-body text-[var(--ds-text-primary)] hover:bg-[var(--ds-surface)]`

**Divider:** `h-px bg-[var(--ds-border)] my-1`

**Danger item:** `text-[var(--ds-error)] hover:bg-[rgba(239,68,68,0.12)]`

**Focus:** Keyboard navigation (ArrowUp/Down, Enter, Escape)

---

### 20. EmptyState

**Container:** `flex flex-col items-center justify-center text-center py-16 px-6 text-[var(--ds-text-secondary)]`

**Icon:** 48×48 SVG, `stroke-[var(--ds-accent)]`, `strokeWidth="1.5"`

**Title:** `tn-h3 text-center text-[var(--ds-text-primary)]`

**Description:** `tn-body-sm mt-2 max-w-sm text-center text-[var(--ds-text-secondary)]`

**Action:** `mt-6` — Button or link

---

### 21. SectionHeader

**Layout:** `flex items-center justify-between gap-4 mb-4`

**Title area:** `flex items-center gap-2`
- Icon (optional): `text-[var(--ds-accent)]`, 20×20
- Title: `tn-h3`

**Action area:** Right-aligned, accepts Button/IconButton

---

### 22. SectionCard

**Container:** `surface-elevated`

**Header (optional):** `p-4 border-b border-[var(--ds-border)]`
- `flex items-center gap-2`
- Icon: `text-[var(--ds-accent)]`
- Title: `tn-h3`

**Content:** `p-4`

---

### 23. StatCard

**Container:** `surface p-4`

**Label:** `tn-body-sm font-medium text-[var(--ds-text-secondary)] flex items-center gap-2`

**Value:** `tn-h3 font-bold text-[var(--ds-text-primary)] mt-1 tn-nums`

**Change:** `tn-body-sm mt-1`
- Positive: `text-[var(--ds-success)]`
- Negative: `text-[var(--ds-error)]`

**Icon:** 20×20, `text-[var(--ds-accent)]`

---

### 24. FollowButton

**Base:** `px-3 py-1.5 text-xs font-semibold rounded-[var(--ds-radius-md)] transition-colors flex-shrink-0`

**Following:** `bg-[var(--ds-surface-elevated)] text-[var(--ds-text-primary)] border border-[var(--ds-border)] hover:bg-[var(--ds-surface)] hover:border-[var(--ds-border-hover)]`

**Not following:** `bg-[var(--ds-accent)] text-white hover:bg-[var(--ds-accent-hover)]`

**ARIA:** `aria-label`, `aria-pressed`

---

### 25. FollowListItem

**Container:** `flex items-center justify-between gap-3 p-3 rounded-[var(--ds-radius-md)] bg-[var(--ds-surface)] border border-[var(--ds-border)] hover:bg-[var(--ds-surface-elevated)] transition-colors duration-150`

**Avatar:** `Avatar size=36`

**Name:** `tn-body-sm font-semibold text-[var(--ds-text-primary)] truncate`

**Username:** `tn-body-sm text-[var(--ds-text-muted)]`

**Verified:** `VerifiedBadge` (accent color, 10×10)

**Action:** `FollowButton` compact (`text-[11px] px-2.5 py-1`)

---

### 26. Logo

**Mark:** `rounded-[var(--ds-radius-md)] bg-[var(--ds-accent)] flex items-center justify-center shrink-0`

**Mark sizes:** 24, 28, 32 (default), 40, 48, 56

**Mark icon:** 50% of size, white, play triangle in rounded square

**Label (optional):** `min-w-0`
- Text: `text-lg font-bold tracking-tight text-[var(--ds-text-primary)] tn-h3`
- "NP" in `--ds-accent`, weight `extrabold`

---

### 27. Navigation (Shell)

**Sidebar:** `w-[var(--ds-layout-sidebar-width)] bg-[var(--ds-bg)] border-r border-[var(--ds-border)]`

**Nav item:** `flex items-center gap-3 px-3 py-2.5 rounded-[var(--ds-radius-md)] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text-primary)] hover:bg-[var(--ds-surface)] transition-colors tn-body-sm`

**Active item:** `text-[var(--ds-accent)] bg-[var(--ds-accent-muted)]`

**Mobile bottom nav:** `h-[var(--ds-layout-header-height)] bg-[var(--ds-surface)] border-t border-[var(--ds-border)] fixed bottom-0 left-0 right-0 z-40`

---

### 28. Modal (AuthModal, etc.)

**Same as Dialog** but:
- Full-screen on mobile (`max-w-full mx-4 my-4`)
- Custom header/body/footer slots
- Backdrop: `bg-black/60 backdrop-blur-sm`

---

### 29. Form Field Group

**Layout:** `space-y-4` or `grid gap-4` (2-col on md+)

**Field:** `Input` / `Textarea` / `Select` / `Checkbox` / `Radio` / `Toggle`

**Inline label + input:** `flex items-center gap-3` — label `w-24 shrink-0 tn-body-sm text-[var(--ds-text-secondary)]`

---

### 30. Pagination

**Container:** `flex items-center gap-1`

**Button:** `px-3 py-1.5 text-sm font-medium rounded-[var(--ds-radius-md)] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text-primary)] hover:bg-[var(--ds-surface)] transition-colors`

**Active:** `bg-[var(--ds-accent)] text-white`

**Ellipsis:** `px-2 text-[var(--ds-text-muted)]`

**ARIA:** `nav aria-label="Pagination"`, buttons `aria-label="Page X"`, active `aria-current="page"`

---

## Component Implementation Checklist

| Component | Status | Notes |
|---|---|---|
| Button | ✅ Done | In `ui.tsx` |
| IconButton | ✅ Done | In `ui.tsx` |
| Input | ✅ Done | In `ui.tsx` |
| Textarea | ✅ Done | In `ui.tsx` |
| Card/Surface | ✅ Done | In `ui.tsx` |
| Badge | ✅ Done | In `ui.tsx` |
| Avatar | ✅ Done | In `ui.tsx` |
| Tabs | ✅ Done | In `ui.tsx` |
| Dialog | ✅ Done | In `ui.tsx` (focus trap) |
| Toast | ✅ Done | In `ui.tsx` |
| Spinner | ✅ Done | In `ui.tsx` |
| Progress | ✅ Done | In `ui.tsx` |
| Toggle | ✅ Done | In `ui.tsx` |
| Tooltip | ✅ Done | In `ui.tsx` |
| SearchInput | ✅ Done | In `ui.tsx` |
| Select | ✅ Done | In `ui.tsx` |
| Checkbox | ✅ Done | In `ui.tsx` |
| Radio / RadioGroup | ✅ Done | In `ui.tsx` |
| Divider | ⬜ Pending | CSS utility only |
| Table | ✅ Done | In `ui.tsx` + CSS utilities |
| Dropdown/Popover | ✅ Done | In `ui.tsx` |
| EmptyState | ✅ Done | In `ui.tsx` |
| SectionHeader | ✅ Done | In `ui.tsx` |
| SectionCard | ✅ Done | In `ui.tsx` |
| StatCard | ✅ Done | In `ui.tsx` |
| FollowButton | ✅ Done | In `ui.tsx` |
| FollowListItem | ✅ Done | In `ui.tsx` |
| Logo | ✅ Done | In `ui.tsx` |
| Navigation | ⬜ Partial | `Shell.tsx` uses legacy |
| Modal | ⬜ Partial | `AuthModal.tsx` uses legacy |
| Form Field Group | ⬜ Pending | Pattern, not component |
| Pagination | ✅ Done | In `ui.tsx` + CSS utilities |

---

## Migration Priority

1. **Medium** — Feature-specific: `Shell` navigation, `AuthModal`, wallet/upload/live components
2. **Low** — Admin-only, deprecated: admin centre components

---

## Usage Examples

### Button Group
```tsx
<div className="flex gap-2">
  <Button variant="primary">Primary</Button>
  <Button variant="secondary">Secondary</Button>
  <Button variant="ghost">Ghost</Button>
  <Button variant="danger">Danger</Button>
</div>
```

### Form Field
```tsx
<Input
  label="Email"
  placeholder="you@example.com"
  error={errors.email}
  helperText="We'll never share your email"
/>
```

### Card with Action
```tsx
<Card hover>
  <div className="p-4">
    <SectionHeader title="Section" action={<Button variant="ghost" size="sm">View all</Button>} />
    <p className="tn-body text-[var(--ds-text-secondary)] mt-2">Content here</p>
  </div>
</Card>
```

### Status Badges
```tsx
<div className="flex gap-2">
  <Badge variant="default">Default</Badge>
  <Badge variant="accent">New</Badge>
  <Badge variant="success">Active</Badge>
  <Badge variant="warning">Pending</Badge>
  <Badge variant="error">Failed</Badge>
</div>
```

### Table
```tsx
<Table>
  <TableHeader>
    <TableRow>
      <TableHead>Name</TableHead>
      <TableHead align="right">Status</TableHead>
      <TableHead align="right">Actions</TableHead>
    </TableRow>
  </TableHeader>
  <TableBody>
    {items.map((item, i) => (
      <TableRow key={item.id} index={i} striped>
        <TableCell>{item.name}</TableCell>
        <TableCell align="right"><Badge variant={item.status}>{item.status}</Badge></TableCell>
        <TableCell align="right"><IconButton label="Edit" onClick={() => edit(item.id)}><Edit size={16} /></IconButton></TableCell>
      </TableRow>
    ))}
  </TableBody>
</Table>
```

### Pagination
```tsx
<Pagination
  currentPage={page}
  totalPages={totalPages}
  onPageChange={setPage}
  showFirstLast
  showPrevNext
  maxVisible={5}
/>
```

---

## Do Not Use

| ❌ Avoid | ✅ Use Instead |
|---|---|
| `bg-gradient-to-r`, `from-*`, `to-*` | Solid `--ds-accent` or `--ds-surface` |
| `backdrop-blur`, `backdrop-filter` | Solid surfaces |
| `shadow-[var(--ds-shadow-glow-*)]` | `--ds-shadow-sm` / `--ds-shadow-md` |
| `animate-pulse`, `animate-spin` (custom) | `Spinner` component |
| `text-gradient`, `bg-clip-text` | Solid `--ds-text-primary` or `--ds-accent` |
| `rounded-xl`, `rounded-2xl`, `rounded-full` (except pills) | `--ds-radius-sm/md/lg` |
| `text-white/50`, `text-white/40` | `--ds-text-secondary`, `--ds-text-muted` |
| `border-white/10`, `border-white/5` | `--ds-border`, `--ds-border-hover` |
| `#9CA3B4`, `#F23868`, `#8B7CFF` (hardcoded) | Token variables |
| `glass-card`, `glass-panel`, `glass-elevated` | `.surface`, `.surface-elevated` |
| `hover-lift` (transform) | `surface-hover` (border/shadow only) |
| `stat-card`, `video-card`, `profile-*` (legacy classes) | Composed from primitives |