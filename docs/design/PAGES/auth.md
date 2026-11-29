# `/auth` — Login, Signup, Recovery

| Field | Value |
|---|---|
| Route | `/auth` (single route, four panels via `?mode=`) |
| Component | `apps/user/src/pages/Auth.tsx` (page frame only) |
| Shared body | `apps/user/src/components/auth/AuthPanel.tsx` |
| Dialog | `apps/user/src/components/AuthModal.tsx` |

The `/auth` page and the in-app sign-in popup render **the same component**
(`AuthPanel`). `pages/Auth.tsx` supplies only the page frame, the `?mode=` URL
mapping and the post-login redirect; `AuthModal.tsx` supplies the dialog frame,
backdrop, Escape handling and body scroll lock. Restyle the card in
`AuthPanel.tsx` and both surfaces change together — do not add a second copy of
the card.

## Modes

`?mode=` maps to a `PanelMode`:

| URL | `PanelMode` | Behaviour |
|---|---|---|
| *(none)* / `?mode=login` | `login` | `POST /auth/login`, then redirect |
| `?mode=signup` (or `register`) | `signup` | `POST /auth/register`, then redirect |
| `?mode=forgot` | `forgot-password` | `POST /auth/forgot-password` |
| `?mode=reset&token=…` | `reset` | `POST /auth/reset-password` |

Mode lives in the URL, so browser back/forward moves between panels. Switching
panels clears the previous panel's fields, error and success state.

**The sign-in-method switch (Password / QR Code / Phone OTP) is gone.** Those
panels came from the previous `/auth` design and were removed with it, because
the popup has no equivalent. Consequences worth knowing:

- **Phone OTP can no longer be started from the UI.** `POST /auth/send-phone-otp`
  and `/auth/verify-phone-otp` still exist server-side. Note that OTP never
  issued a session anyway — `verifyPhoneOtp` returns `{ success: true }` with no
  access token.
- **QR sign-in is gone.** It never had a backend (no device-pairing endpoint).

Re-add them by extending `PanelMode` and `AuthPanel` if they become real.

## Layout

One card, 480 px max width, `AuthPanel` inside:

- **Shell:** `.tnl-glass` — a translucent panel, not a solid card. Body tint
  `rgba(14,15,22,0.55)` under a diagonal white sheen
  (`0.14 → 0.05 → 0.015 → 0.06 → 0.10`) and a smoked gradient
  (`rgba(28,24,40,0.50) → rgba(10,11,17,0.62)`), with
  `backdrop-filter: blur(36px) saturate(185%) brightness(1.06)`, a
  `rgba(255,255,255,0.16)` border, and a 7-part shadow carrying rim light, base
  shade, an inset rose wash, a contact shadow and rose/violet blooms.
  `rounded-3xl`, `overflow-hidden`, `max-height: 90dvh`.
- **Glass fallback:** under `@supports not (backdrop-filter…)` the tint darkens
  to `rgba(16,17,25,0.94)` so text contrast survives on browsers without blur.
- **Scene:** `.tnl-scene` — a five-stop mesh gradient on `#07080e` (rose,
  violet, magenta, blush and a violet core) plus a `mix-blend-mode: overlay`
  grain at 28%, so the glass has texture and hue to refract. Three brighter
  orbs (rose `0.40`, violet `0.36`, magenta `0.30`) drift behind it.
- **Top hairline:** 2 px `transparent → #F23868 → transparent` at 60% opacity.
- **Header:** `BrandLockup` from `components/auth/BrandLogo.tsx` — a 46 px **3D
  block**: a front face carrying a 5-stop `#FFA3BE → #FF5C8A → #F23868 →
  #D92080 → #9D3BE8` gradient (rose → magenta → violet), three extruded side
  faces in `#8E0F39 → #5E0723`, a specular sweep and a bottom-right shade, a
  light-catching inner rim, and a play glyph with its own dark extrusion. The
  block turns on Y with `tnlMarkSpin` (−16° → 16°) over a two-hue bloom
  (`.tnl-mark-bloom`). The wordmark is `Tik` in `#F8F9FC` plus `NP` in gradient
  text, at `-0.05em` tracking and `0.9` leading. Swap the mark
  in one place — both the page and the dialog pick it up.
- **Fields:** a local `Field` component in `AuthPanel.tsx` — leading icon that tints
  to `#F23868` on focus, `#0F1117` on `border-white/[0.06]`, 15 px text, focus
  `#F23868`/60 with a /25 ring. Labels are associated by id.
- **Primary button:** `#F23868 → #FF6B91` gradient, `rounded-xl`, `py-3`,
  `0_8px_24px rgba(242,56,104,0.3)`.
- **Social:** Google + Facebook only, side by side.
- **Scroll:** `.auth-modal-scroll` (rules in `styles/auth.css`) keeps a custom
  pink rail inset from the rounded corners; the page caps the card at `92dvh`.
- **Page footer:** copyright, Terms, Privacy, Help.
- **Close button:** rendered only when `onClose` is passed — i.e. in the dialog,
  never on the page.

## Typography

Every text style comes from the `TYPO` map at the top of `AuthPanel.tsx`, so
sizes and tracking cannot drift per element. Add a style there rather than
inlining a one-off `text-[…]`.

| Role | Size / weight / tracking | Notes |
|---|---|---|
| Title | `26px`→`29px`, bold, `-0.03em` | white→`#C4CAD9` gradient fill via `bg-clip-text`; `text-balance` |
| Subtitle | `13px`, `1.65` leading, `+0.005em` | `text-pretty`, `max-w-[32ch]`, `#98A0B3` |
| Field label | `10.5px`, semibold, uppercase, `+0.1em` | `#868DA0`, brightens on focus via `group-focus-within/label` |
| Input text | `15px`, `+0.005em` | placeholder `#6B7080` with slightly looser tracking |
| Divider | `9.5px`, semibold, uppercase, `+0.18em` | `#6E7484` |
| Alert | `12.5px`, medium, `1.5` leading | tone colour from the alert variant |
| Switch line | `13px`, `1.65` leading | body colour, link at 12.5 px when inline in a control row |
| Fine print | `11px`, `+0.01em` | trust markers and page footer, `#6E7484` |

Body copy is written to be short and specific ("Sign in to pick up right where
you left off.") rather than generic; each panel's lines live in the `COPY` map.

## Visual effects layer (`tnl-*`)

Effects are **pure CSS** in the `tnl-` block at the end of `styles/auth.css`, so
they cost no runtime and no dependency. `AuthPanel`/`Auth.tsx` only add class
names; layout stays in Tailwind.

### One palette for everything

The **border** palette and the **type** palette are the same four stops, so the
whole page reads as a single material:

```
#FFA3BE  light rose   →  --tnl-sp-1
#F23868  rose         →  --tnl-sp-2
#D92080  magenta      →  --tnl-sp-3
#9D3BE8  violet       →  --tnl-sp-4
```

A **luminous** variant (`--tnl-sp-lum-1…4`: light rose → white → blush → soft
violet) is used for small text, because the full spectrum loses contrast below
~12 px on `#14161C`.

### Spectrum text (`.tnl-spectrum`)

Every text element carries the border palette, animated:

| Element | Treatment |
|---|---|
| Title | per-word hues (`.tnl-word--1…4`) |
| Wordmark | `.tnl-brand-tik` (pearl) + `.tnl-brand-np` (full spectrum) |
| Subtitle | `--luminous` |
| Field labels | `--luminous --micro` |
| Divider caption | `--luminous --micro` |
| Switch sentences ("Don't have an account?") | `--luminous --micro` |
| Inline links | `--luminous --hover` (animates only on hover/focus) |
| Trust row / fine print | `--luminous --micro` |
| Page footer | `--luminous --micro` |
| Button label | `.tnl-btn-text` — white-dominant stops |

`--micro` slows both the slide and the blink, so 9–11 px caps never flicker. The
button label is the one place the full spectrum is **not** used: its violet stop
on the pink gradient drops contrast, so it uses white-dominant stops with a faint
blush instead.

### Brand and heading colour

Two dedicated treatments sit on top of the shared `.tnl-word` clip/slide/blink:

| Class | Used by | Gradient | Speed / blink / delay |
|---|---|---|---|
| `.tnl-brand-tik` | wordmark "Tik" | `#FFFFFF → #FFF4F8 → #FFE0EA → #FFBDD2 → #FF9DBB` (pearl) | 7.5 s / 3.6 s / 0 s |
| `.tnl-brand-np` | wordmark "NP" | `#FF9DBB → #FF5C8A → #F23868 → #D92080 → #B02AC8 → #9D3BE8` | 5.5 s / 2.9 s / 0.22 s |

`Tik` reads as polished metal (white light, rose shadow); `NP` carries the brand
accent. The 0.22 s offset keeps the two halves from pulsing in unison, and
`.tnl-wordmark-glow` adds a `drop-shadow(0 2px 10px rgba(242,56,104,0.35))` so
the lockup sits *in* the scene instead of on top of it.

Title words use the same spectrum with lighter opening stops, so each glyph face
catches light the way the glass does:

| Word | Gradient |
|---|---|
| `--1` | `#FFFFFF → #FFE7F0 → #FFB8CE → #FF7FA6` (pearl → rose) |
| `--2` | `#FF6B91 → #F23868 → #D92080 → #B81AB0` (rose → magenta) |
| `--3` | `#FF2F9B → #D92080 → #B02AC8 → #9D3BE8` (magenta → violet) |
| `--4` | `#C9A7FF → #9D3BE8 → #FF5C8A → #FFC2D6` (violet → rose) |

"Welcome back" therefore opens with pearl and lands on magenta; longer titles
cycle through all four.

Semantic colour is deliberately excluded: error stays `#E5484D`, success
`#20B99A`. A red message turning violet would be wrong.

### Animated borders

All rings share one construction — a conic gradient masked to the 1 px edge with
`mask-composite: exclude`, spun by the registered `--tnl-angle` property:

| Surface | Ring | Speed | When |
|---|---|---|---|
| Card | crimson rim | 9 s | always |
| Logo | 1.5 px ring at `inset: -13%` | 6 s | always |
| Button | 1.5 px ring | 4.5 s | always |
| Panel prism | blurred conic behind the card | 14 s | always |
| Fields | `tnl-ring-anim` | 6 s | focus only |
| Social buttons | `tnl-ring-anim` | 9 s | hover only |
| Alerts | `tnl-ring-anim` | 11 s | always, 50 % |

Fields and socials are **not** always-on: each spinning conic forces a repaint
per frame, and six fields plus two socials running continuously would cost real
frames on a mid-range phone. Only the four hero surfaces animate at rest.

| Element | Gradient / glow | Motion |
|---|---|---|
| Page | 3 radial orbs (warm, violet, magenta) + vignette | `tnlDriftA/B/C`, 18–26 s, alternating |
| Card | rotating conic rim on the 1 px edge (masked) | `tnlRimSpin` 9 s + `tnlCardIn` entrance |
| Card bloom | 3 radials: rose, magenta, violet | `tnlBreathe` 7 s |
| Logo block | 5-stop rose→magenta→violet face + extruded sides | `tnlMarkSpin` 9 s + `tnlMarkBlink` 3.2 s |
| Logo outline | conic ring, masked to 1.5 px | `tnlRimSpin` 6 s |
| Logo bloom | two-hue radial (rose + violet) | `tnlBloomShift` 9 s |
| Wordmark | 6-stop rose gradient across the lockup | `tnlTextSlide` 6 s + `tnlBlink` |
| Title | white → rose → magenta → violet → white | `tnlTextSlide` 11 s + `tnlBlink` |
| Divider caption | muted grey gradient text | `tnlTextSlide` 12 s |
| Inline links | rose gradient text, animates on hover/focus only | `animation-play-state` toggle |
| Header rule | pink→magenta hairline | `tnlRuleFlow` 8 s |
| Fields | gradient ring on focus (masked) + icon glow + 1 px lift | transitions only |
| Button face | 5-stop rose→magenta gradient, moulded inset edge | `tnlBtnFlow` 7 s + `tnlShine` sweep 4.5 s |
| Button outline | conic ring, masked to 1.5 px, travelling colour | `tnlRimSpin` 4.5 s |
| Button label | white→blush gradient text | `tnlTextSlide` 4.5 s + `tnlBlink` 2.2 s |
| Checkbox | gradient fill + glow when checked | `tnlPop` 280 ms |
| Divider | mirrored gradient rules | `tnlRuleFlow`, reversed |
| Social | rose→violet ring on hover + lift | transitions only |
| Links | gradient underline growing from the left | transition |
| Alerts | tone gradient wash | `tnlAlertIn` 280 ms |
| Form rows | — | `tnlRise` stagger, 40 ms steps |

### 3D type (`tnl-3d*`)

Depth is built from three cooperating layers, because one `text-shadow` cannot
produce an extrusion that survives a gradient fill:

| Layer | Technique |
|---|---|
| Extrusion | stacked 1px `text-shadow`s in a dark rose (`#A81545 → #740A2E`) |
| Bevel | light shadow above (`0 -1px`), dark below (`0 1px`) — top edge catches the key light |
| Ambient | a blurred, 10px-offset brand-tinted shadow under the whole word |

`text-shadow` works here even though the glyph fill is transparent
(`background-clip: text`) because shadows are painted from glyph geometry,
behind the fill — so the offset copies show as edges while the gradient covers
the face.

| Class | Applied to | Effect |
|---|---|---|
| `tnl-3d-scene` | header block | `perspective: 700px` to tilt into |
| `tnl-3d` | title, wordmark | `transform-style: preserve-3d` |
| `tnl-3d-title` | panel title | `rotateX(7deg) rotate(-0.35deg)`, 7-layer shadow; straightens to 4° with `translateZ(6px)` on scene hover (hover-capable devices only) |
| `tnl-3d-wordmark` | `TikNP` lockup | 4-layer shadow, tighter offsets so it stays crisp beside the tile |
| `tnl-3d-label` | field labels, divider caption | embossed stamp (`0 -1px` dark, `0 1px` light) — no extrusion |
| `tnl-3d-btn` | submit buttons | engraved: light above, dark below, soft inner bloom |
| `tnl-3d-recess` | subtitle, trust row | recessed into the surface |

Offsets stay in the 2–3px range deliberately: deeper reads as a novelty logo
rather than a login heading. `prefers-reduced-motion` removes the tilt and the
hover parallax while keeping all depth.

### Gradient text (`tnl-text-grad`)

One mechanism for all colour-in-type effects: the gradient is clipped to the
glyphs (`background-clip: text`) and its **position** is animated, so colour
travels across the letters rather than the whole run fading. Variants set
`--tnl-grad-text` and `--tnl-text-speed`:

| Variant | Gradient | Use |
|---|---|---|
| `--brand` | white → rose → magenta → violet → white | panel title (legacy, superseded by per-word) |
| `--rose` | rose family only | wordmark, inline links |
| `--muted` | grey ramp | quiet captions |
| `--violet-blink` | violet ↔ magenta ↔ light violet | divider caption |
| `--hover` | modifier | pauses animation until hover/focus |
| `.tnl-word--1…4` | see below | title, one hue per word |

### Per-word colour (`.tnl-word--1…4`)

A heading shows four distinct hues instead of one wash. `TitleWords` in
`AuthPanel.tsx` splits the title on spaces and assigns `--${(i % 4) + 1}`, so the
colour cycles and any title up to four words is covered.

| Class | Gradient | Delay |
|---|---|---|
| `--1` | `#FFD0DC → #FFA3BE → #FF5C8A → #F23868` | 0 s |
| `--2` | `#FF8FB0 → #F23868 → #EA1F7D → #D92080` | 0.14 s |
| `--3` | `#FF4FB2 → #FF2F9B → #C02FC4 → #9D3BE8` | 0.28 s |
| `--4` | `#B98CFF → #9D3BE8 → #FF5C8A → #FFA3BE` | 0.42 s |

Each word is its own `inline-block` with its own gradient, so colour never
blends across a word boundary — the hues stay distinct. The staggered
`animation-delay` makes the blink travel across the heading as a wave rather
than pulsing in unison.

Words are coloured **per word, not per character**: per-character gradients
break kerning and ligatures, and produce unreadable rainbow text at 26 px.

The wordmark follows the same scheme: `Tik` uses `--1`, `NP` uses `--3`.

Palette colours are also carried by the supporting type, so the panel reads as
one system: subtitle `#A9A2C4` (violet-grey), field labels `#FFA3BE` (light
rose, brightening to `#FFD0DC` on focus), fine print `#8F87A8`.

Under `forced-colors: active`, both `.tnl-word` and `.tnl-text-grad` collapse to
`CanvasText` with no animation so the text is always readable.

Because `-webkit-text-fill-color: transparent` would render text **invisible**
if clipping is unsupported or the user forces colours, both cases fall back to
a solid colour (`@supports not (background-clip: text)` → `currentColor`,
`@media (forced-colors: active)` → `CanvasText`). Under
`prefers-reduced-motion` the animation stops and the gradient is pinned at
`42%` so the mid-stop colour is what shows.

Nested gradient text is avoided deliberately: `BrandLockup` checks whether the
caller passed a `tnl-text-grad*` class and, if so, stops painting `NP`'s own
gradient — two `background-clip: text` layers would double up.

`prefers-reduced-motion` kills every animation and transform while keeping all
colour, so the design still reads correctly with motion off.

No aurora, bloom, gradient rim, glare sweep, tilt, or ambient glow layers: the
page is a literal copy of the popup card on a flat `#0B0C10` field.

## Validation

Client-side rules are the popup's. The backend remains authoritative.

| Field | Rule |
|---|---|
| Email / username (login) | required |
| Password (login) | required |
| Full name, username, email, password (signup) | all required |
| Username (signup) | `/^[a-z0-9_]{3,30}$/` after trim + lowercase |
| Password (signup) | ≥ 6 characters (client-only guard) |
| Confirm | must equal password |
| Reset token + new password | required; new password must match its confirm |

Date of birth is collected on signup and sent as `dateOfBirth`; the backend
enforces the ≥ 13 rule. There is no terms checkbox and no phone field — the
popup has neither.

## States

| State | Rendering |
|---|---|
| Submitting | `Button` swaps to its loading state; label reads "Signing in…" etc. |
| Validation failure | Red inline banner (`#E5484D` at 8% bg, 20% border) |
| Server error | Same red banner with `err.message` verbatim |
| Info | Pink banner — used for "… login is coming soon." on social buttons |
| Success | Green banner (`#20B99A`) — "reset link sent", "password updated" |

## Session persistence

"Remember me" is functional and only shown in `login` mode:

| Checkbox | Storage | Lifetime |
|---|---|---|
| Off (default) | `sessionStorage` | Cleared when the tab closes |
| On | `localStorage` | Survives browser restart |

Implemented in `apps/user/src/lib/authStorage.ts`, shared by `services/api.ts`
and `contexts/AuthContext.tsx`. A key lives in exactly one store — writing
always removes it from the other. Silent refreshes update the token in place, so
a session-only login is never promoted to persistent.

## Accessibility

- Modal is `role="dialog"` + `aria-modal`, labelled by `#auth-panel-title` on the
  panel heading; Escape and backdrop clicks close it.
- The first field receives focus on mount and whenever the panel changes.
- Password reveal buttons carry `aria-label="Show/Hide password"`.
- Social buttons have visible text labels, so their icons need no `aria-label`.
- `styles/auth.css` also keeps `prefers-reduced-motion` overrides for the legacy
  animations; nothing in the current panel animates beyond colour transitions.

## Styling notes

`styles/auth.css` is still imported globally, but only the `.auth-modal` and
`.auth-modal-scroll` blocks are used by live code. Everything under `.auth-page`
(`--auth-*` tokens, `.auth-card`, `.auth-seg`, `.auth-field`, `.auth-btn`, the
float/stage/shard composition, and the responsive bands) is **dead CSS** left
over from the previous design — roughly 2,000 lines.

Likewise `apps/user/src/features/auth/*` (AuthCard, AuthBackdrop, AuthField,
AuthAlert, AuthCheckbox, AuthMethodTabs, PasswordStrength, SocialButtons,
AuthScene, icons, useCardTilt) has **no importers** any more. The panel uses
`components/ui.tsx` (`Button`, `Input`) and inline SVG instead.

Deleting that folder and the dead CSS is safe and would remove ~2,000 lines of
shipped stylesheet. It was left in place because it is a separate decision from
matching the popup.

## Known gaps

- **Password minimum length is unenforced in the backend.** The client requires
  ≥ 6 on signup, but the API accepts any non-empty password.
- **OAuth is not configured.** `POST /auth/oauth/{google,facebook}` needs
  provider client ids; both buttons surface "… login is coming soon." rather than
  simulating a connection. Apple is not offered, matching the popup.
- **Reset flow trusts a pasted token.** Fine in dev (the API returns the token,
  and the panel offers to carry it into the reset form), but production needs
  email deep-linking.
- **No rate-limit feedback beyond the backend message** ("Too many failed login
  attempts…" is surfaced verbatim); there is no client-side cooldown.
