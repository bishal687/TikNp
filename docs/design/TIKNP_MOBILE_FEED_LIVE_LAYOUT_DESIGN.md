# TikNP Mobile Feed and LIVE Layout Design

## Purpose

Define a mobile-first layout for the short-video feed and the three LIVE experiences shown in the supplied visual references:

1. For You feed
2. LIVE viewer
3. LIVE host studio
4. LIVE host multi-guest

This is a layout specification only. It describes hierarchy, placement, sizing, and behavior; it does not prescribe implementation code. The supplied phone images are visual references for screen composition, not assets to embed in the product UI.

## Shared Mobile Frame

### Canvas and safe areas

- Primary reference viewport: `390 × 844 CSS px`; validate from `360 × 740` through `430 × 932`.
- App content uses the entire viewport. Do not draw a simulated phone bezel or Dynamic Island inside the application.
- Respect top and bottom device safe areas. Keep tappable controls clear of the status area, camera cutout, home indicator, and rounded screen corners.
- Keep all persistent controls inside a minimum `12 px` horizontal gutter.
- Video surfaces are edge-to-edge and use `object-fit: cover`; overlay controls remain readable over both light and dark footage.
- Do not allow the document/page to scroll while a feed or LIVE room is active. Gesture handling belongs to the active video stage and its overlays.

### Visual language

| Element | Layout treatment |
|---|---|
| Video stage | Full-bleed media, filling available screen space |
| Text and icons over video | White foreground with a subtle shadow or dark scrim where needed |
| Secondary overlays | Near-black translucent surface, approximately `rgba(0, 0, 0, 0.38)` |
| Primary action | TikNP rose accent, approximately `#F23868`; reserve red for destructive/end actions |
| Optional LIVE/social accent | Cyan or violet accent for status, guest, and gift cues |
| Control shape | Circular icon buttons and rounded pills; avoid large opaque cards over the video |
| Text hierarchy | Handle 14–15 px semibold; supporting copy 13–14 px; counters 11–12 px |

- Use a consistent icon family and optical alignment across all four screens.
- Keep counters tabular and compact. Abbreviate large values (`4.5M`, `58.9K`) rather than wrapping.
- Use gradients or local scrims behind text instead of placing a uniform dark veil over the video.
- Animation may reinforce state (LIVE pulse, spinning sound art, rising reactions) but must not be required to understand the layout.
- Honor reduced-motion preferences; preserve the same information with static indicators.

## Screen 1: For You Feed

### Layout map

```text
┌──────────────────────────────────────┐
│ Safe area                             │
│ LIVE   Following   FOR YOU      Search│  Top overlay
│                                      │
│                                      │
│           FULL-BLEED VIDEO            │
│                                      │
│                         Avatar +      │
│                         Follow        │
│                         Like + count  │  Right action rail
│                         Comments      │
│                         Save          │
│                         Share         │
│                         Sound disc    │
│                                      │
│ @creator ✓                            │
│ Caption and hashtags...               │  Bottom-left metadata
│ ♪ Sound title - artist                 │
│ Trending / contextual anchor           │
│ ━━━━━━━━━━━━━●━━━━━━━━━━━━━━━          │  Scrubber
│ Home     Friends      +      Inbox Profile│ Bottom navigation
│ Safe area / home indicator             │
└──────────────────────────────────────┘
```

### Placement and sizing

- The video fills the area behind the interface, including beneath the top and bottom overlays.
- Top navigation sits below the top safe area. Place LIVE entry at left, horizontally centered feed tabs, and Search at right. Keep the active tab bright and semibold with a short underline; inactive tabs remain legible but subdued.
- Position the vertical engagement rail against the right edge, above the bottom navigation. Use a `44–48 px` avatar and `40–44 px` minimum touch targets for each action. The follow badge overlaps the avatar's lower edge.
- Order the rail: creator avatar/follow, like, comments, save, share, sound artwork. Keep the sound artwork visually distinct from the action icons.
- Anchor creator handle, caption, audio title, and optional location/product/template pill to the lower-left. Restrict metadata to roughly `70%` of viewport width so it cannot collide with the action rail.
- Clamp caption text to two lines by default and provide a visible expand affordance when truncated. Hashtags remain part of the caption line flow.
- Place the optional Trending/context row above the scrubber. Omit it when no useful destination exists rather than showing an empty placeholder.
- Put the video scrubber directly above the bottom navigation. Keep its resting line thin; expand the hit area and show elapsed/total time during touch.
- Bottom navigation is a stable five-column bar: Home, Friends, Create, Inbox, Profile. The Create control is centered and may use layered brand-color offsets around a white center plate. Keep labels visible at this reference width.
- Reserve enough space above the navigation for caption, audio row, and scrubber; the metadata must not be hidden behind the bottom bar.

### Interaction states

- Double-tap on the video and tapping the heart both produce the same like state.
- Counts update without shifting the rail. Animate changes without resizing the controls.
- Search, comments, and share open as overlays/sheets and do not move the underlying video layout.
- A muted/autoplay failure state uses a compact inline affordance over the video; it must not replace the creator metadata or navigation.

## Screen 2: LIVE Viewer

### Layout map

```text
┌──────────────────────────────────────┐
│ Safe area                             │
│ Avatar Creator  Follow  Viewers    X  │ LIVE header
│ Daily ranking                 Multi  │ Context badges
│                       Co-host / event │ Optional widget
│                                      │
│             LIVE VIDEO                │
│                                      │
│ Chat message                          │
│ Gift event                            │
│ Chat message                 Hearts   │
│ Chat message                 Like     │ Right reactions
│                              Share    │
│                              Gift     │
│                              Guest    │
│ [ Send a comment...              ☺ ]  │ Bottom composer
│                           Joint Gift  │ Compact actions
│ Safe area / home indicator             │
└──────────────────────────────────────┘
```

### Placement and sizing

- Keep the LIVE video full-bleed and uninterrupted behind controls.
- The top header is a compact, single-row identity cluster: host avatar/name and follow action at left; viewer count and close action at right. Avoid embedding too many metrics in the host pill.
- Place ranking or event context in a second, short row below the header. Show Multi-Guest mode as a separate pill when enabled. Hide optional badges before compressing the host identity or close target.
- Optional co-host challenge/product/event cards sit below the context row and remain small enough not to obscure the host's face. They may be dismissed or collapsed.
- Chat occupies the lower-left portion of the video, above the composer, with a maximum height of about `220 px` at the reference viewport. Fade older messages at the top and keep new messages near the bottom.
- Chat entries use compact transparent rows, not full-width opaque cards. Distinguish username, role badge, message, and gift event by weight/color, not by extra lines wherever possible.
- Put the viewer action rail at lower-right, clear of the chat. Prioritize Gift and Like; Share and Guest/Join can be slightly quieter. Float reactions within a narrow right-side lane so they do not cover the host face or chat.
- Anchor a rounded comment composer to the bottom safe area. It expands to available width; emoji sits inside the field. Guest/Join, Gift, or Shop shortcuts sit beside it only when enabled.
- Show Shopping only when a live product experience is active. Do not reserve permanent space for absent features.

### Chat and room states

- When chat is busy, limit visible items and fade older content; never shrink the composer below its usable touch size.
- Gift animations may briefly occupy the center, then clear automatically. Keep standard chat readable beneath them.
- Empty/disabled chat uses a short explanatory state in the chat region, not a replacement full-screen panel.
- On narrow devices, reduce optional badges and action labels before reducing button hit areas.

## Screen 3: LIVE Host Studio

### Layout map

```text
┌──────────────────────────────────────┐
│ Safe area                             │
│ Avatar Creator LIVE viewers   End     │ Session header
│ Mute Mic                     Settings │ Top controls
│                              Analytics│
│                                      │
│          CREATOR CAMERA PREVIEW       │
│                              Flip Cam │
│                              Beauty   │ Tool rail
│                              Effects  │
│                              Add Guest│
│                                      │
│ Chat message                          │
│ Chat message                          │
│ [Hi!] [Thanks for joining!] [Emoji]   │ Quick replies
│ [ Send a comment...              ☺ ]  │ Composer
│                    Gift  Guest  Share │ Action dock
│ Streaming quality: Excellent          │ Status footer
│ Safe area / home indicator             │
└──────────────────────────────────────┘
```

### Placement and sizing

- Retain the full-screen creator preview as the main visual surface. Place the host's controls on top in translucent, compact groups.
- The top row carries avatar/creator name, LIVE state, and a concise viewer metric at left. Put a clearly labeled End control at right; it is destructive and must be visually distinct from a dismiss/minimize control.
- Mute Mic sits below the session identity on the left. Settings and Analytics occupy a small top-right group, below the End control.
- Stack camera/effect tools along the right side: Flip Cam, Beauty, Effects, Add Guest. Each control includes an icon and short label; maintain sufficient contrast and a minimum `44 px` touch target.
- Keep the tool rail clear of the creator's face. Allow the rail to collapse to icons on compact widths, with accessible labels still available to assistive technologies.
- Place chat in the lower-left preview area, above quick replies. Use a shorter visible history than viewer mode so the tool rail and creator remain visible.
- Quick replies are horizontal chips between chat and composer. Permit horizontal scrolling when needed; do not wrap them into multiple rows that push the composer off-screen.
- The host composer is anchored above the safe area. Place Gift and Multi-Guest actions adjacent to it; Share may be in the compact action group if space permits.
- Streaming quality and battery/status diagnostics sit in a slim footer above the home indicator. Keep them low-emphasis and prevent them from colliding with the composer.
- Confirmation for End broadcast is a separate modal/sheet with an explicit keep-live action and a destructive confirm action.

### Host states

- Before going live, use the same preview area with a clearly separate preflight state; do not show active viewer/chat controls prematurely.
- Mute state, camera switch, guest state, and connection quality each need visible feedback at the control that owns the state.
- If permissions or network conditions fail, display a recoverable banner above chat without covering End or Mute.
- Preserve the top session header and End control in every active-stream state.

## Screen 4: LIVE Host Multi-Guest

### Layout map

```text
┌──────────────────────────────────────┐
│ Safe area                             │
│ Avatar Creator LIVE viewers     End   │ Session header
│ Mute Mic                  Guest tools │
├──────────────────────────────────────┤
│          HOST VIDEO TILE              │
│                            Guest tools│
├──────────────────────────────────────┤
│          GUEST VIDEO TILE             │
│ Guest name  connection   Disconnect   │
├──────────────────────────────────────┤
│ Chat message                Hearts    │
│ Chat message                Gift      │
│ [Hi!] [Thanks!] [Emoji]               │
│ [ Send a comment...              ☺ ]  │
│ Guest Queue      Gift     Share       │
│ Joint stream active                   │
│ Safe area / home indicator             │
└──────────────────────────────────────┘
```

### Placement and sizing

- Divide the video stage into two vertically stacked tiles with a clear boundary. Keep the host tile first and guest tile second; each tile uses cover-cropped video.
- At `390 × 844`, target approximately equal tile heights while reserving space for the session header and bottom interaction region. Video tiles may compress modestly when chat is expanded but must not disappear behind controls.
- Keep a compact guest identity strip at the top edge of the guest tile: guest name, connection indicator, and a clearly labeled disconnect action. Never place Disconnect over the guest's face.
- Retain the same header, End control, Mute, and host tool affordances as the single-host studio. Consolidate Guest Settings, Mute Guest, and split-view controls into a compact guest-control menu so the rail does not crowd the host tile.
- Chat remains lower-left and overlays the lower tile only when needed. Keep it to a few visible messages and use the same visual treatment as viewer mode.
- Place Guest Queue, Gift, Like/reactions, and Share in the lower interaction area. Guest Queue must remain distinguishable from the active guest's settings.
- Keep quick replies and the composer anchored below the chat and above status/safe-area space. Status should identify the joint session and connection quality without introducing another tall bar.
- For more than two participants, use a tiled layout only after the host explicitly selects it; preserve a clear active-speaker state and do not silently shrink all tiles.

### Multi-guest states

- During guest connection, show a compact joining/connection state inside the guest tile.
- Poor connection is represented by a labeled indicator, not color alone.
- When the guest leaves, restore the single-host preview without moving the header or composer.
- Muted guest and disconnected guest states use distinct iconography and labels.

## Responsive Priorities

1. Preserve the safe-area inset, video visibility, close/end action, and minimum touch targets at every supported width.
2. At widths below `375 px`, hide optional ranking/event pills first, then shorten nonessential labels. Keep creator identity, viewer count, core actions, and composer visible.
3. At short viewport heights, reduce chat history and collapse quick replies before covering video controls or the composer.
4. On larger phones, use extra space to increase breathing room and chat readability, not to scale icons disproportionately.
5. Tablet/desktop layouts may place chat or host tools beside the video, but the mobile arrangements above remain the source of truth.

## Accessibility and Readability

- All icon-only controls have accessible names and visible pressed/selected states.
- Touch targets are at least `44 × 44 px` where practical, with clear spacing between adjacent destructive and non-destructive controls.
- Provide labels with state for Follow, Like, Save, Mute, Guest connection, and End broadcast.
- Do not communicate LIVE, moderator, subscription, connection, or error status by color alone.
- Maintain readable contrast over changing video frames with text shadows or localized scrims.
- Reduce or stop pulsing, spinning, and floating reaction animations when reduced motion is requested.
- Keep the LIVE chat visually readable; avoid announcing every incoming chat item to screen readers. Expose an explicit, user-controlled way to inspect messages.
- Ensure expanded captions, open sheets, and the keyboard do not cover the only path to close/end the current experience.

## Design Acceptance Checklist

- [ ] Four distinct mobile compositions are covered: feed, viewer LIVE, host LIVE, and host multi-guest.
- [ ] Full-bleed video remains the primary surface on all four screens.
- [ ] Top and bottom controls respect safe areas and do not overlap the home indicator.
- [ ] FYP metadata and the right action rail have independent readable zones.
- [ ] LIVE identity, chat, composer, and actions remain distinguishable over video.
- [ ] Host controls and destructive End action are easy to locate and not conflated.
- [ ] Multi-guest tiles include guest identity, connection state, and disconnect placement.
- [ ] Narrow and short phone behavior has explicit priorities.
- [ ] No implementation code or generated product images are required by this layout document.
