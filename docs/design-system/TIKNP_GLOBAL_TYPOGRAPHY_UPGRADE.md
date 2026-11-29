# TikNP Global Typography Upgrade

## Overview

Platform-wide typography improvement across all TikNP pages. Every existing page now uses a unified, fluid typography system built on CSS custom properties and Tailwind conventions.

## Font Selection

- **Font**: Inter (Google Fonts)
- **Weights**: 400, 500, 600, 700, 800, 900
- **Stack**: `'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`

## Typography Scale

| Token | Size | Weight | Use |
|-------|------|--------|-----|
| `--step-display` | `clamp(2rem, 5.5vw, 3.25rem)` | 800 | Cinematic display headings |
| `--step-h1` | `clamp(1.75rem, 3.5vw, 2.5rem)` | 800 | Page titles |
| `--step-h2` | `clamp(1.5rem, 2.8vw, 2rem)` | 700 | Section headings |
| `--step-h3` | `clamp(1.25rem, 2.2vw, 1.625rem)` | 700 | Card headings |
| `--step-h4` | `clamp(1.125rem, 1.8vw, 1.375rem)` | 600 | Subsection headings |
| `--step-body` | 1rem | 400 | Primary body text |
| `--step-body-sm` | 0.9375rem | 400 | Secondary body |
| `--step-small` | 0.875rem | 400 | Supporting text |
| `--step-xs` | 0.8125rem | 500 | Metadata |
| `--step-xxs` | 0.75rem | 600 | Captions |
| `--step-micro` | 0.6875rem | 700 | Micro labels |

## Utility Classes

- `.tn-display` / `.tn-display-gradient` - Display headings
- `.tn-h1` through `.tn-h4` - Heading levels
- `.tn-body` / `.tn-body-sm` - Body text
- `.tn-secondary` - Secondary descriptions
- `.tn-muted` - Muted text
- `.tn-meta` - Metadata/timestamps
- `.tn-micro` - Micro labels (uppercase)
- `.tn-label` - Uppercase section labels
- `.tn-emphasis` - Pink emphasis
- `.tn-nums` / `.tn-stat` - Tabular numerics
- `.tn-btn-text` - Button text
- `.tn-nav-label` - Navigation labels
- `.tn-section-divider` - Gradient section separators

## Text Color System

| Variable | Value | Use |
|----------|-------|-----|
| `--color-text-primary` | `#F8F8FA` | Primary text |
| `--color-text-secondary` | `#A7AAB5` | Secondary text |
| `--color-text-muted` | `#747986` | Muted text |
| `--color-text-disabled` | `#50545E` | Disabled text |
| `--color-brand` | `#F23868` | Pink emphasis |
| `--color-brand-secondary` | `#FF6B91` | Soft pink |

## Files Modified

### Core Styles
- `apps/user/src/index.css` - Added typography CSS variables and utility classes
- `apps/user/src/styles/sidebar.css` - Aligned typography tokens
- `apps/user/src/styles/wallet.css` - Aligned typography tokens

### Shared Components
- `apps/user/src/components/ui.tsx` - Updated Button, EmptyState, Dialog, Input, Tabs, Textarea, Tooltip, Logo, StatCard, SectionHeader, VideoCard, SectionCard, FollowListItem, Toast

### Shell
- `apps/user/src/components/Shell.tsx` - Updated brand title and subtitle classes

### Pages Updated
- `apps/user/src/pages/Feed.tsx` - Home/For You feed typography
- `apps/user/src/pages/Explore.tsx` - Discover/Explore typography
- `apps/user/src/pages/Profile.tsx` - Profile page typography
- `apps/user/src/pages/Messages.tsx` - Messages typography
- `apps/user/src/pages/Live.tsx` - LIVE page typography
- `apps/user/src/pages/Upload.tsx` - Upload page typography
- `apps/user/src/pages/Auth.tsx` - Authentication typography
- `apps/user/src/pages/Settings.tsx` - Settings page typography
- `apps/user/src/pages/Wallet.tsx` - Wallet typography
- `apps/user/src/components/wallet/WalletBalanceCard.tsx` - Balance typography

## Responsive Rules

- **320px-480px**: Reduced font sizes for small mobile
- **768px**: Tablet breakpoint - utility class adjustments
- **1024px**: Laptop breakpoint
- **1440px**: Desktop breakpoint - enhanced display sizes
- **1920px**: Large desktop

All headings use `clamp()` for fluid scaling across breakpoints.

## Accessibility Checks

- WCAG AA contrast ratios maintained for all text colors
- Minimum font size 0.6875rem for micro labels
- Keyboard focus rings preserved
- `prefers-reduced-motion` respected for gradient animations
- Semantic heading structure (h1-h4) preserved

## Build and Test Results

- **TypeScript**: Passed (`tsc --noEmit` - no errors)
- **Production Build**: Passed (`npm run build` - 2275 modules transformed, 5.82s)
- **No breaking changes**: All existing functionality preserved

## Remaining Issues

None identified. All existing pages use the new typography system.