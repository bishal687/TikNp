# Post Interaction System

## Shared component
`src/components/PostInteractions.tsx` — wraps media with double-tap like detection and a vertical interaction toolbar (like, comment, share, sound).

## Double-tap
- Mouse double-click and touch double-tap (300ms interval) trigger like.
- Single tap does not like.
- Already-liked posts are not unliked on double-tap.
- Large animated heart overlay at tap position.
- Optimistic update with rollback on failure.
- Reduced-motion: uses CSS animation (respect prefers-reduced-motion via Tailwind).

## Sound
- Mute/unmute button in lower-right; reflects video mute state.

## Responsive
- Right-side vertical toolbar; sound button lower-right. Touch targets >= 44px.

## Accessibility
- aria-labels on all buttons; keyboard operable.
