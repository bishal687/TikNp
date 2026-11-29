/**
 * TikNP element-level color token catalog.
 *
 * This is the single source of truth for every user-customizable color in the
 * app. Each entry declares:
 *   - id: stable key used in persisted config + import/export
 *   - label: human label for the settings UI
 *   - cssVar: the CSS custom property the engine writes (prefixed `--tint-`)
 *   - dark / light: the default value for each fixed palette
 *
 * Components consume the `cssVar` (never a hardcoded color). The engine
 * (lib/color-customizer.ts) writes overrides as inline styles on <html>, so a
 * single style write recolors every consumer with zero React re-renders.
 */

export type PaletteKey = 'dark' | 'light' | 'pink'
/** Which stored palette a customization edit targets. */
export type PaletteTarget =
  | 'dark'
  | 'light'
  | 'pink'

export type TokenCategoryId =
  | 'brand'
  | 'buttons'
  | 'social'
  | 'navigation'
  | 'surfaces'
  | 'inputs'
  | 'typography'
  | 'badges'
  | 'media'
  | 'advanced'

export interface ColorTokenDef {
  /** Stable identifier, e.g. "social.like.active". */
  id: string
  /** UI label, e.g. "Liked". */
  label: string
  /** Longer description shown as helper text. */
  description?: string
  /** CSS custom property this token controls. */
  cssVar: string
  /** Default for the dark palette. */
  dark: string
  /** Default for the light palette. */
  light: string
  /** Optional: token is a "state" variant of another (for grouping/reset). */
  group?: string
}

export interface TokenCategoryDef {
  id: TokenCategoryId
  label: string
  /** Lucide icon name resolved by the settings UI. */
  icon: string
  /** Short description. */
  description: string
  tokens: ColorTokenDef[]
}

/* ------------------------------------------------------------------ */
/* Helpers to keep the catalog terse and consistent                    */
/* ------------------------------------------------------------------ */

const v = (name: string) => `var(--${name})`

/** Build a token whose dark/light defaults reference existing --ds-* tokens. */
function t(
  id: string,
  label: string,
  cssVar: string,
  darkRef: string,
  lightRef: string,
  description?: string,
  group?: string,
): ColorTokenDef {
  return { id, label, cssVar: `--tint-${cssVar}`, dark: darkRef, light: lightRef, description, group }
}

/* ------------------------------------------------------------------ */
/* Catalog                                                            */
/* ------------------------------------------------------------------ */

export const TOKEN_CATEGORIES: TokenCategoryDef[] = [
  {
    id: 'brand',
    label: 'Brand Colors',
    icon: 'Palette',
    description: 'The TikNP signature accent used across the app.',
    tokens: [
      t('brand.primary', 'Primary accent', 'accent', v('ds-pink-500'), '#E83265', 'Main brand color (CTAs, active states).'),
      t('brand.hover', 'Accent hover', 'accent-hover', v('ds-pink-600'), '#C41E4A', 'Accent hover / pressed.'),
      t('brand.secondary', 'Secondary accent', 'accent-secondary', v('ds-pink-400'), '#FF6B91', 'Lighter highlight / gradient end.'),
    ],
  },
  {
    id: 'buttons',
    label: 'Buttons',
    icon: 'MousePointerClick',
    description: 'Primary and secondary button colors and states.',
    tokens: [
      t('button.primary.bg', 'Primary background', 'btn-primary-bg', v('ds-accent'), v('ds-accent'), 'Primary button fill.', 'primary'),
      t('button.primary.text', 'Primary text', 'btn-primary-text', '#FFFFFF', '#FFFFFF', 'Primary button label.', 'primary'),
      t('button.primary.border', 'Primary border', 'btn-primary-border', 'transparent', 'transparent', 'Primary button border.', 'primary'),
      t('button.primary.hover', 'Primary hover', 'btn-primary-hover', v('ds-accent-hover'), v('ds-accent-hover'), 'Primary hover fill.', 'primary'),
      t('button.primary.active', 'Primary active', 'btn-primary-active', v('ds-accent-hover'), v('ds-accent-hover'), 'Primary pressed fill.', 'primary'),
      t('button.secondary.bg', 'Secondary background', 'btn-secondary-bg', v('ds-surface-elevated'), v('ds-surface-elevated'), 'Secondary button fill.', 'secondary'),
      t('button.secondary.text', 'Secondary text', 'btn-secondary-text', v('ds-text-primary'), v('ds-text-primary'), 'Secondary label.', 'secondary'),
      t('button.secondary.border', 'Secondary border', 'btn-secondary-border', v('ds-border'), v('ds-border'), 'Secondary border.', 'secondary'),
      t('button.secondary.hover', 'Secondary hover', 'btn-secondary-hover', v('ds-surface'), v('ds-surface'), 'Secondary hover fill.', 'secondary'),
      t('button.disabled.bg', 'Disabled background', 'btn-disabled-bg', v('ds-surface'), v('ds-surface'), 'Disabled fill.', 'disabled'),
      t('button.disabled.text', 'Disabled text', 'btn-disabled-text', v('ds-text-muted'), v('ds-text-muted'), 'Disabled label.', 'disabled'),
      t('button.focus', 'Focus ring', 'btn-focus-ring', v('ds-accent'), v('ds-accent'), 'Keyboard focus ring color.', 'focus'),
    ],
  },
  {
    id: 'social',
    label: 'Social Interaction Icons',
    icon: 'Heart',
    description: 'Independent colors for Like, Comment, Share, Save and Follow.',
    tokens: [
      t('social.like.default', 'Like — default', 'like-default', v('ds-text-primary'), v('ds-text-primary'), 'Like icon, idle.'),
      t('social.like.hover', 'Like — hover', 'like-hover', v('ds-accent'), v('ds-accent'), 'Like icon, hovered.'),
      t('social.like.active', 'Like — liked', 'like-active', v('ds-accent'), v('ds-accent'), 'Like icon, liked.'),
      t('social.like.activeBg', 'Like — active bg', 'like-active-bg', 'rgba(242,56,104,0.18)', 'rgba(232,50,101,0.14)', 'Background when liked.'),
      t('social.like.count', 'Like — count text', 'like-count', v('ds-text-secondary'), v('ds-text-secondary'), 'Like count label.'),
      t('social.comment.default', 'Comment — default', 'comment-default', v('ds-text-primary'), v('ds-text-primary'), 'Comment icon, idle.'),
      t('social.comment.hover', 'Comment — hover', 'comment-hover', v('ds-accent'), v('ds-accent'), 'Comment icon, hovered.'),
      t('social.comment.active', 'Comment — active', 'comment-active', v('ds-accent'), v('ds-accent'), 'Comment icon, active.'),
      t('social.comment.bg', 'Comment — background', 'comment-bg', 'transparent', 'transparent', 'Comment pill background.'),
      t('social.comment.count', 'Comment — count text', 'comment-count', v('ds-text-secondary'), v('ds-text-secondary'), 'Comment count label.'),
      t('social.share.default', 'Share — default', 'share-default', v('ds-text-primary'), v('ds-text-primary'), 'Share icon, idle.'),
      t('social.share.hover', 'Share — hover', 'share-hover', v('ds-accent'), v('ds-accent'), 'Share icon, hovered.'),
      t('social.share.active', 'Share — active', 'share-active', v('ds-accent'), v('ds-accent'), 'Share icon, active.'),
      t('social.share.bg', 'Share — background', 'share-bg', 'transparent', 'transparent', 'Share pill background.'),
      t('social.share.count', 'Share — count text', 'share-count', v('ds-text-secondary'), v('ds-text-secondary'), 'Share count label.'),
      t('social.save.default', 'Save — default', 'save-default', v('ds-text-primary'), v('ds-text-primary'), 'Save icon, idle.'),
      t('social.save.hover', 'Save — hover', 'save-hover', v('ds-accent'), v('ds-accent'), 'Save icon, hovered.'),
      t('social.save.active', 'Save — saved', 'save-active', v('ds-accent-2'), v('ds-accent-2'), 'Save icon, saved.'),
      t('social.save.activeBg', 'Save — active bg', 'save-active-bg', 'rgba(236,118,143,0.2)', 'rgba(236,118,143,0.16)', 'Background when saved.'),
      t('social.save.count', 'Save — count text', 'save-count', v('ds-text-secondary'), v('ds-text-secondary'), 'Save count label.'),
      t('social.follow.bg', 'Follow — background', 'follow-bg', v('ds-accent'), v('ds-accent'), 'Follow button fill.'),
      t('social.follow.text', 'Follow — text', 'follow-text', '#FFFFFF', '#FFFFFF', 'Follow label.'),
      t('social.follow.hover', 'Follow — hover', 'follow-hover', v('ds-accent-hover'), v('ds-accent-hover'), 'Follow hover fill.'),
      t('social.follow.followingBg', 'Following — background', 'follow-following-bg', v('ds-surface-elevated'), v('ds-surface-elevated'), 'Following state fill.'),
      t('social.follow.followingText', 'Following — text', 'follow-following-text', v('ds-text-primary'), v('ds-text-primary'), 'Following state label.'),
      t('social.follow.border', 'Follow — border', 'follow-border', v('ds-accent'), v('ds-accent'), 'Follow outline border.'),
    ],
  },
  {
    id: 'navigation',
    label: 'Navigation',
    icon: 'Menu',
    description: 'Sidebar, header and navigation icon/text states.',
    tokens: [
      t('nav.default.icon', 'Default icon', 'nav-icon', v('ds-text-secondary'), v('ds-text-secondary'), 'Idle nav icon.'),
      t('nav.default.text', 'Default text', 'nav-text', v('ds-text-secondary'), v('ds-text-secondary'), 'Idle nav label.'),
      t('nav.hover.icon', 'Hover icon', 'nav-icon-hover', v('ds-text-primary'), v('ds-text-primary'), 'Hovered nav icon.'),
      t('nav.hover.text', 'Hover text', 'nav-text-hover', v('ds-text-primary'), v('ds-text-primary'), 'Hovered nav label.'),
      t('nav.hover.bg', 'Hover background', 'nav-bg-hover', v('ds-surface'), v('ds-surface'), 'Hovered nav background.'),
      t('nav.active.icon', 'Active icon', 'nav-icon-active', v('ds-accent'), v('ds-accent'), 'Active nav icon.'),
      t('nav.active.text', 'Active text', 'nav-text-active', v('ds-accent'), v('ds-accent'), 'Active nav label.'),
      t('nav.active.bg', 'Active background', 'nav-bg-active', v('ds-accent-muted'), v('ds-accent-muted'), 'Active nav background.'),
      t('nav.indicator', 'Active indicator', 'nav-indicator', v('ds-accent'), v('ds-accent'), 'Active tab underline / marker.'),
      t('nav.badge', 'Notification badge', 'nav-badge', v('ds-accent'), v('ds-accent'), 'Unread count badge.'),
    ],
  },
  {
    id: 'surfaces',
    label: 'Cards & Surfaces',
    icon: 'Layers',
    description: 'Backgrounds and structural surfaces.',
    tokens: [
      t('surface.app', 'App background', 'app-bg', v('ds-bg'), v('ds-bg'), 'Page background.'),
      t('surface.sidebar', 'Sidebar background', 'sidebar-bg', v('ds-bg-sidebar'), v('ds-bg-sidebar'), 'Sidebar fill.'),
      t('surface.header', 'Header background', 'header-bg', v('ds-bg'), v('ds-bg'), 'Top bar fill.'),
      t('surface.card', 'Card background', 'card-bg', v('ds-card'), v('ds-card'), 'Card fill.'),
      t('surface.elevated', 'Elevated card', 'card-elevated-bg', v('ds-card-elevated'), v('ds-card-elevated'), 'Raised card fill.'),
      t('surface.modal', 'Modal background', 'modal-bg', v('ds-surface-elevated'), v('ds-surface-elevated'), 'Dialog fill.'),
      t('surface.dropdown', 'Dropdown background', 'dropdown-bg', v('ds-card-elevated'), v('ds-card-elevated'), 'Menu / popover fill.'),
      t('surface.glass', 'Glass surface', 'glass-bg', v('ds-glass'), v('ds-glass'), 'Translucent glass fill.'),
      t('surface.border', 'Border', 'border', v('ds-border'), v('ds-border'), 'Default border color.'),
      t('surface.divider', 'Divider', 'divider', v('ds-border'), v('ds-border'), 'Separator line.'),
    ],
  },
  {
    id: 'inputs',
    label: 'Inputs & Forms',
    icon: 'Type',
    description: 'Form field colors and states.',
    tokens: [
      t('input.bg', 'Field background', 'input-bg', v('ds-glass'), v('ds-glass'), 'Input fill.'),
      t('input.text', 'Field text', 'input-text', v('ds-text-primary'), v('ds-text-primary'), 'Entered text.'),
      t('input.placeholder', 'Placeholder', 'input-placeholder', v('ds-text-muted'), v('ds-text-muted'), 'Placeholder text.'),
      t('input.border', 'Border', 'input-border', v('ds-border'), v('ds-border'), 'Resting border.'),
      t('input.hoverBorder', 'Hover border', 'input-border-hover', v('ds-border-hover'), v('ds-border-hover'), 'Hovered border.'),
      t('input.focusBorder', 'Focus border', 'input-border-focus', v('ds-accent'), v('ds-accent'), 'Focused border.'),
      t('input.focusRing', 'Focus ring', 'input-ring', v('ds-accent-muted'), v('ds-accent-muted'), 'Focus glow.'),
      t('input.errorBorder', 'Error border', 'input-border-error', v('ds-error'), v('ds-error'), 'Invalid border.'),
      t('input.successBorder', 'Success border', 'input-border-success', v('ds-success'), v('ds-success'), 'Valid border.'),
      t('input.disabledBg', 'Disabled background', 'input-disabled-bg', v('ds-surface'), v('ds-surface'), 'Disabled fill.'),
    ],
  },
  {
    id: 'typography',
    label: 'Typography',
    icon: 'ALargeSmall',
    description: 'Text and link colors.',
    tokens: [
      t('text.primary', 'Primary text', 'text-primary', v('ds-text-primary'), v('ds-text-primary'), 'Body copy.'),
      t('text.secondary', 'Secondary text', 'text-secondary', v('ds-text-secondary'), v('ds-text-secondary'), 'Supporting copy.'),
      t('text.muted', 'Muted text', 'text-muted', v('ds-text-muted'), v('ds-text-muted'), 'Captions / hints.'),
      t('text.link', 'Link', 'text-link', v('ds-accent'), v('ds-accent'), 'Inline links.'),
      t('text.linkHover', 'Link hover', 'text-link-hover', v('ds-accent-secondary'), v('ds-accent-secondary'), 'Hovered link.'),
      t('text.heading', 'Heading', 'text-heading', v('ds-text-primary'), v('ds-text-primary'), 'Titles and headings.'),
      t('text.caption', 'Caption', 'text-caption', v('ds-text-muted'), v('ds-text-muted'), 'Small labels.'),
      t('text.disabled', 'Disabled text', 'text-disabled', v('ds-text-muted'), v('ds-text-muted'), 'Disabled labels.'),
    ],
  },
  {
    id: 'badges',
    label: 'Badges & Indicators',
    icon: 'BadgeCheck',
    description: 'Status pills and small indicators.',
    tokens: [
      t('badge.verified', 'Verified badge', 'badge-verified', v('ds-accent-secondary'), v('ds-accent-secondary'), 'Verified check mark.'),
      t('badge.live', 'LIVE badge', 'badge-live', v('ds-accent'), v('ds-accent'), 'Live stream pill.'),
      t('badge.online', 'Online indicator', 'badge-online', v('ds-success'), v('ds-success'), 'Online dot.'),
      t('badge.notification', 'Notification badge', 'badge-notification', v('ds-accent'), v('ds-accent'), 'Unread count badge.'),
      t('badge.success', 'Success', 'badge-success', v('ds-success'), v('ds-success'), 'Success state.'),
      t('badge.warning', 'Warning', 'badge-warning', v('ds-warning'), v('ds-warning'), 'Warning state.'),
      t('badge.error', 'Error', 'badge-error', v('ds-error'), v('ds-error'), 'Error state.'),
      t('badge.info', 'Information', 'badge-info', v('ds-info'), v('ds-info'), 'Info state.'),
    ],
  },
  {
    id: 'media',
    label: 'Media Controls',
    icon: 'Play',
    description: 'Video player overlays (kept legible over media).',
    tokens: [
      t('media.play', 'Play icon', 'media-play', v('ds-on-media'), v('ds-on-media'), 'Play glyph.'),
      t('media.pause', 'Pause icon', 'media-pause', v('ds-on-media'), v('ds-on-media'), 'Pause glyph.'),
      t('media.volume', 'Volume icon', 'media-volume', v('ds-on-media'), v('ds-on-media'), 'Volume glyph.'),
      t('media.fullscreen', 'Fullscreen icon', 'media-fullscreen', v('ds-on-media'), v('ds-on-media'), 'Fullscreen glyph.'),
      t('media.track', 'Progress track', 'media-track', 'rgba(255,255,255,0.25)', 'rgba(255,255,255,0.25)', 'Seek bar track.'),
      t('media.fill', 'Progress fill', 'media-fill', v('ds-accent'), v('ds-accent'), 'Seek bar fill.'),
      t('media.controlBg', 'Control background', 'media-control-bg', 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0.55)', 'Control bar backing.'),
      t('media.active', 'Active control', 'media-active', v('ds-accent'), v('ds-accent'), 'Selected control.'),
      t('media.sound', 'Sound indicator', 'media-sound', v('ds-on-media-secondary'), v('ds-on-media-secondary'), 'Sound-wave indicator.'),
    ],
  },
  {
    id: 'advanced',
    label: 'Advanced Colors',
    icon: 'Sliders',
    description: 'Semantic state colors and payment brand marks.',
    tokens: [
      t('state.success', 'Success', 'state-success', v('ds-success'), v('ds-success'), 'Success fills/icons.'),
      t('state.warning', 'Warning', 'state-warning', v('ds-warning'), v('ds-warning'), 'Warning fills/icons.'),
      t('state.error', 'Destructive', 'state-error', v('ds-error'), v('ds-error'), 'Error / destructive.'),
      t('state.info', 'Info', 'state-info', v('ds-info'), v('ds-info'), 'Informational.'),
      t('overlay.default', 'Dialog overlay', 'overlay', v('ds-overlay'), v('ds-overlay'), 'Modal backdrop dim.'),
      t('payment.khalti', 'Khalti brand', 'khalti', v('ds-khalti'), v('ds-khalti'), 'Khalti provider color.'),
      t('payment.imepay', 'iME Pay brand', 'imepay', v('ds-imepay'), v('ds-imepay'), 'iME Pay provider color.'),
    ],
  },
]

/* ------------------------------------------------------------------ */
/* Derived lookups                                                    */
/* ------------------------------------------------------------------ */

export const ALL_TOKENS: ColorTokenDef[] = TOKEN_CATEGORIES.flatMap((c) => c.tokens)

export const TOKEN_BY_ID: Record<string, ColorTokenDef> = Object.fromEntries(
  ALL_TOKENS.map((t) => [t.id, t]),
)

/** Every valid token id, for import validation. */
export const TOKEN_IDS: string[] = ALL_TOKENS.map((t) => t.id)

/** The CSS var name for a token id (e.g. "social.like.active" → "--tint-like-active"). */
export function cssVarForToken(id: string): string | null {
  return TOKEN_BY_ID[id]?.cssVar ?? null
}

export function defaultForToken(id: string, palette: PaletteKey): string | null {
  const def = TOKEN_BY_ID[id]
  if (!def) return null
  return palette === 'dark' ? def.dark : def.light
}

/** Categories grouped for the settings navigation. */
export const CATEGORY_BY_ID: Record<TokenCategoryId, TokenCategoryDef> = Object.fromEntries(
  TOKEN_CATEGORIES.map((c) => [c.id, c]),
) as Record<TokenCategoryId, TokenCategoryDef>