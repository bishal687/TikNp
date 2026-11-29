# TikNP Sidebar Style Audit

## Audit date
2026-11-12

## Source files inspected
- `apps/user/src/styles/sidebar.css` (871 lines)
- `apps/user/src/index.css` (3921 lines, tokens + shared classes)
- `apps/user/src/components/Shell.tsx` (sidebar component)
- `apps/user/src/pages/Feed.tsx` (Home/Feed page to upgrade)

## Design tokens discovered

### Colors
- Background: `#0b0c10` (root), `#101116` (sidebar surface)
- Surface: `rgba(18,20,27,0.72)` / `#14161c`
- Elevated: `rgba(28,31,39,0.82)`
- Border: `rgba(255,255,255,0.08)`
- Border hover: `rgba(255,255,255,0.14)`
- Pink: `#F23868` (primary), `#DE2858` (hover), `#FF6B91` (soft)
- Violet: `#8B7CFF`
- Text: `#F8F9FC` primary, `#A7AAB5` secondary, `#747986` muted

### Gradients
- Sidebar background: `linear-gradient(180deg, rgba(18,20,28,0.92), rgba(11,12,16,0.96))`
- Pink top radial: `radial-gradient(140% 40% at -10% 0%, rgba(242,56,104,0.22), transparent)`
- Violet bottom radial: `radial-gradient(90% 35% at 110% 100%, rgba(139,124,255,0.14), transparent)`
- Active nav item: `linear-gradient(135deg, rgba(242,56,104,0.22), rgba(255,107,145,0.10), rgba(139,124,255,0.06))`
- Primary button: `linear-gradient(135deg, #F23868, #FF6B91)`
- Gradient border: `linear-gradient(135deg, rgba(242,56,104,0.4), rgba(139,124,255,0.3))`

### Typography
- Font: Inter
- Weights: 400,500,600,700,800,900
- H1: clamp(1.75rem,3.5vw,2.5rem), weight 800, tracking -0.03em
- Body: 1rem, weight 400
- Small: 0.875rem
- Muted: 0.8125rem, weight 500

### Glassmorphism
- backdrop-filter: blur(28px) saturate(160%)
- Border: 1px solid rgba(255,255,255,0.08)
- Shadow: inset 0 1px 0 rgba(255,255,255,0.05)

### Shadows
- Soft: 0 8px 32px rgba(0,0,0,0.24)
- Card: 0 4px 24px rgba(0,0,0,0.2)
- Pink glow: 0 8px 40px rgba(242,56,104,0.25)

### Transitions
- Standard: 160ms-180ms ease
- Nav hover: 160ms
- Active: 220ms

### Reusable classes
- `.glass-panel`, `.glass-card`, `.glass-nav`, `.glass-elevated`
- `.tn-h1`..`.tn-h4`, `.tn-body`, `.tn-body-sm`, `.tn-muted`, `.tn-meta`, `.tn-micro`
- `.tn-btn-text`, `.tn-emphasis`
- `.border-animated`, `.text-gradient`, `.glow-pink`
- `.stat-card`, `.video-card`

## Key interaction patterns
- Active nav: pink gradient background + left 3px gradient bar + glow
- Hover: brightness lift + translateY(-1px) + border lightening
- Gradient border on hover via mask-composite: exclude
- Pink focus ring: 0 0 0 3px rgba(242,56,104,0.32)