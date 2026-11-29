# Phase 3 Mobile-First Responsive Glassmorphic Updates

## Status: IN PROGRESS

Updated: 3 of 15 pages
- ✅ Notifications.tsx (Header and spacing)
- ✅ Followers.tsx (Complete mobile-first)  
- ✅ MessageRequests.tsx (Complete mobile-first)

### Standard Mobile-First Updates Applied

#### Spacing Hierarchy:
- **Main container**: `max-w-5xl mx-auto px-3 md:px-6 py-4 md:py-6`
- **Page sections**: `gap-3 md:gap-4` between sections
- **Cards/list items**: `p-3 md:p-4` padding
- **Touch targets**: Minimum `h-10 md:h-11` for buttons

#### Typography Scaling:
- **Page titles**: `text-lg md:text-2xl font-bold`
- **Section headers**: `text-base md:text-xl font-semibold`  
- **Body text**: `text-xs md:text-sm` / `text-sm md:text-base`
- **Captions**: `text-xs md:text-sm`

#### Grid Progressions:
- **User lists**: 1 col mobile → 1 col stacked, with flex layout
- **Video grids**: `grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-1 md:gap-2`
- **Responsive gaps**: `gap-2 md:gap-3 lg:gap-4`

#### Button/Interactive Elements:
- **Height**: `h-10 md:h-11` (40px mobile, 44px+ desktop)
- **Padding**: `px-3 md:px-4 py-2 md:py-2.5`
- **Font sizing**: `text-xs md:text-sm font-semibold`

#### Avatar Sizes:
- **Mobile avatars**: size={40}
- **Desktop avatars**: size={44}
- **Small avatars**: size={28}

---

## Files to Update (12 Regular + 3 LIVE)

### Regular Pages (apps/user/src/pages/):
1. FollowingList.tsx - Follow list with user cards
2. Comments.tsx - Comments thread view
3. Hashtag.tsx - Hashtag page with video grid
4. VideoDetail.tsx - Single video page
5. Create.tsx - Create/composition interface
6. Upload.tsx - Video upload interface
7. EditPost.tsx - Edit post/caption interface
8. Saved.tsx - Saved videos grid

### LIVE Pages (apps/user/src/features/live/pages/):
9. LiveDiscoveryPage.tsx - Browse live streams
10. LiveRoomPage.tsx - Watch/chat in live session
11. LiveCreatorStudioPage.tsx - Creator dashboard

---

## Key Changes Per Page Type

### User List Pages (Following, Followers, MessageRequests)
✅ Applied:
- Header: `flex flex-col md:flex-row md:items-center gap-2 md:gap-3`
- Search input: `h-10 md:h-11 text-sm md:text-base`
- List items: `flex flex-col md:flex-row md:items-center gap-2 md:gap-3`
- Action buttons: `h-10 md:h-11 text-xs md:text-sm`
- Avatars: `size={40} md:size={48}`

### Video Grid Pages (Saved, Hashtag)
Planned:
- Grid: `grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-1 md:gap-2`
- Aspect ratio: `aspect-[9/16]` maintained
- Card container: `p-2 md:p-3` padding
- Typography: `text-xs md:text-sm` for captions

### Comment/Thread Pages (Comments, VideoDetail)
Planned:
- Comment card: `rounded-2xl p-3 md:p-4`
- Comment list: `space-y-3 md:space-y-4`
- Input textarea: `w-full text-sm md:text-base`
- Reply indent: `pl-2 md:pl-3 border-l-2`

### Form Pages (Create, Upload, EditPost)
Planned:
- Form container: `max-w-2xl mx-auto px-3 md:px-6 w-full`
- Form fields: `w-full h-10 md:h-11 px-3 md:px-4`
- Buttons: Full width on mobile, auto on desktop
- Preview: Responsive scaling with proper aspect ratios

### LIVE Pages
Planned:
- LiveDiscoveryPage: Grid with category filters responsive
- LiveRoomPage: Stream full-width on mobile, sidebar on desktop
- LiveCreatorStudioPage: Stacked forms on mobile, columns on desktop

---

## Pattern Examples

### Responsive Padding
```
p-3 md:p-4      /* 12px mobile, 16px desktop */
px-3 md:px-6    /* 12px→24px horizontal padding */
py-3 md:py-4    /* 12px→16px vertical padding */
```

### Responsive Sizing
```
h-10 md:h-11           /* 40px→44px height */
size={40} md:size={48} /* Avatar size responsive via code */
w-full md:w-96         /* Full width mobile, constrained desktop */
```

### Responsive Layout
```
flex flex-col md:flex-row     /* Stack mobile, row desktop */
grid-cols-2 md:grid-cols-3    /* 2→3 columns */
grid-cols-1 sm:grid-cols-2    /* 1→2 columns on tablet */
max-md:w-full md:w-auto       /* Width constraint toggle */
```

### Responsive Typography
```
text-sm md:text-base           /* 14px→16px */
text-xs md:text-sm             /* 12px→14px */
font-semibold md:font-bold     /* Style weight change */
text-lg md:text-2xl            /* 18px→24px headings */
```

### Responsive Icons
```
<IconName size="sm" md:size="base" />
<IconName size="base" md:size="lg" />
```

---

## Build Verification
Run `npm run build` after updates complete to verify:
- No TypeScript errors
- No CSS conflicts
- Responsive breakpoints function correctly

---

## Next Steps
1. Update remaining 12 pages with same patterns
2. Test on mobile (< 480px), tablet (480-768px), desktop (768px+)
3. Verify touch targets minimum 44px
4. Confirm buttons have proper height on all breakpoints
5. Run build process
6. Create commit with all changes
