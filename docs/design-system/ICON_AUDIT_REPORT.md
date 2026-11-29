# TikNP — Icon Design Audit Report

**Date:** 2026-11-21  
**Project:** TikNP (apps/user)  
**Icon Library:** `lucide-react` v1.77.0  
**Total Files Using Icons:** 98 files  
**Total Unique Icons Used:** ~85 distinct Lucide icons

---

## 1. Icon Library Summary

| Property | Value |
|----------|-------|
| **Library** | `lucide-react` |
| **Version** | 1.77.0 (resolved from pnpm-lock.yaml) |
| **Install Location** | `apps/user/package.json` line 12, `apps/admin/package.json` line 12 |
| **Import Pattern** | Direct named imports: `import { IconName } from 'lucide-react'` |
| **No Icon Wrappers** | No centralized icon component or registry exists |
| **No Icon Fonts** | Only SVG-based Lucide icons used |

---

## 2. Complete Icon Usage Inventory

### 2.1 By Component/Page

| Page/Component | File Path | Icons Used | Count |
|----------------|-----------|------------|-------|
| **Shell (Sidebar + Mobile Nav)** | `apps/user/src/components/Shell.tsx` | House, UserRound, Compass, Radio, MessageCircle, Bell, Plus, Wallet, Bookmark, Search, MoreHorizontal, CircleHelp, Coins, Settings, Users, LogOut, Menu, X, Loader2, BrandMark | 20 |
| **Post Interactions** | `apps/user/src/components/PostInteractions.tsx` | Heart, MessageCircle, Share2, Bookmark, Volume2, VolumeX | 6 |
| **Cinematic Video Card** | `apps/user/src/components/CinematicVideoCard.tsx` | Heart, Bookmark, Share2, Volume2, VolumeX, MoreHorizontal, Play, Maximize, Music2, UserPlus | 10 |
| **Search** | `apps/user/src/pages/Search.tsx` | Search, X, TrendingUp, Hash, Play, UserPlus, BadgeCheck, Clock, ArrowUp, ArrowDown, Sparkles | 11 |
| **Profile** | `apps/user/src/pages/Profile.tsx` | Share2, Copy, MoreHorizontal, MapPin, Link, Calendar, MessageCircle, Flag, UserX, Loader2, CheckCircle2, Eye, ExternalLink, Edit2, Image, UserCheck, Settings, Play, Camera, X | 21 |
| **Messages** | `apps/user/src/pages/Messages.tsx` | Search, Plus, X, MoreHorizontal, Check, CheckCheck, Send, Trash2, Volume2, VolumeX, ArrowLeft, BadgeCheck, MessageCircle, Loader2, RefreshCw, Inbox | 17 |
| **Notifications** | `apps/user/src/pages/Notifications.tsx` | Heart, MessageCircle, UserPlus, AtSign, Gift, CheckCheck, X, Bell, RefreshCw | 9 |
| **Wallet** | `apps/user/src/pages/Wallet.tsx` | ArrowRight, Coins, RefreshCw, ShieldCheck, TrendingUp, Eye, EyeOff, Plus, History, CreditCard, Sparkles, Mountain, ArrowDownLeft, Receipt, Wallet, Info | 16 |
| **Live Room Page** | `apps/user/src/features/live/pages/LiveRoomPage.tsx` | ArrowLeft, Send, Users, AlertTriangle, Volume2, VolumeX, Maximize, RefreshCw, Radio, MessageCircle, Wifi, WifiOff, Sparkles | 13 |
| **Live Discovery** | `apps/user/src/features/live/pages/LiveDiscoveryPage.tsx` | Radio, RefreshCw, Search, Sparkles, Flame, Clock, Gamepad2, Music2, Tv, GraduationCap, Heart, Plane, UtensilsCrossed, Trophy, X, AlertCircle, Play, Users, BadgeCheck, WifiOff | 20 |
| **Live Creator Studio** | `apps/user/src/features/live/pages/LiveCreatorStudioPage.tsx` | Activity, AlertCircle, AlertTriangle, Camera, CameraOff, Check, CheckCircle2, Circle, Clock, Copy, ExternalLink, HelpCircle, Loader2, LogOut, Mic, MicOff, Monitor, Play, Radio, RefreshCw, Server, Settings2, Shield, Signal, SlidersHorizontal, Square, Users, Volume2, X | 30 |
| **Settings** | `apps/user/src/pages/Settings.tsx` | User, Shield, Lock, Bell, SlidersHorizontal, Languages, Ban, HelpCircle, Info, ChevronRight, Check, Eye, EyeOff, Smartphone, Sparkles | 15 |
| **Upload** | `apps/user/src/pages/Upload.tsx` | Home, Upload, CheckCircle2, Link, AlertCircle | 5 |
| **Auth Panel** | `apps/user/src/components/auth/AuthPanel.tsx` | ArrowLeft, AtSign, CalendarDays, Eye, EyeOff, KeyRound, Loader2, Lock, Mail, User, X | 11 |
| **Video Preview** | `apps/user/src/components/upload/VideoPreview.tsx` | Play, Pause, Volume2, VolumeX, Loader2, Image, Video, Music | 8 |
| **Video Dropzone** | `apps/user/src/components/upload/VideoDropzone.tsx` | Upload, X, CheckCircle2, AlertCircle, Loader2 | 5 |
| **Video Details Form** | `apps/user/src/components/upload/VideoDetailsForm.tsx` | Globe, Users, Lock, Hash, Info | 5 |
| **Upload Progress** | `apps/user/src/components/upload/UploadProgress.tsx` | Loader2, AlertCircle | 2 |
| **Guest Signup Invitation** | `apps/user/src/components/GuestSignupInvitation.tsx` | X, UserPlus, Play | 3 |
| **Authentication Required** | `apps/user/src/components/AuthenticationRequired.tsx` | Lock | 1 |
| **UI Components** | `apps/user/src/components/ui.tsx` | ChevronDown | 1 |
| **Wallet Components** | `apps/user/src/components/wallet/*.tsx` | Various (Coins, Wallet, ShieldCheck, ArrowRight, etc.) | ~25 across 12 files |
| **Admin Pages** | `apps/admin/src/**/*.tsx` | Same icons as user app (duplicated) | ~40 across 20+ files |

---

### 2.2 All Unique Lucide Icons Used (Alphabetical)

| Icon | Used In | Semantic Meaning |
|------|---------|------------------|
| Activity | Live Studio, Admin Performance | Live indicator / activity |
| AlertCircle | Live Studio, Video Dropzone, Auth, Notifications | Error / warning |
| AlertTriangle | Live pages, Shell, Wallet, Settings | Warning / caution |
| ArrowDownLeft | Wallet, Transactions | Outgoing / expense |
| ArrowLeft | Live, Profile, Messages, Search, Auth, Wallet | Back navigation |
| ArrowRight | Wallet, Wallet Dashboard | Forward / external link |
| ArrowUp / ArrowDown | Search | Trending direction |
| AtSign | Auth, Search, Notifications | Email / mention |
| BadgeCheck | Profile, Search, Messages, Live Discovery | Verified badge |
| Bell | Shell, Notifications, Settings, Auth | Notifications |
| Bookmark | Post Interactions, Cinematic, Shell, Search | Save / bookmark |
| Calendar / CalendarDays | Profile, Wallet, Auth, Settings | Date / schedule |
| Camera / CameraOff | Profile, Live Studio, Upload, Video Preview | Camera / video |
| Check / CheckCheck | Messages, Live Studio, Auth, Settings | Confirmation / read receipt |
| CheckCircle2 | Upload, Video Dropzone, Wallet, Live Studio, Profile | Success / completed |
| ChevronDown / ChevronRight | UI Dropdown, Settings, Wallet | Expand / navigate |
| Circle / CircleHelp | Live Studio, Shell, Admin | Radio / help |
| Clock | Search, Wallet, Live Studio, Live Discovery | Time / duration |
| Coins | Shell, Wallet, Wallet Dashboard, Upload | Currency / coins |
| Compass | Shell, Search | Explore / discover |
| Copy | Profile, Live Studio | Copy to clipboard |
| CreditCard | Wallet, Wallet Dashboard, Payment | Payment method |
| ExternalLink | Profile, Live Studio | External link |
| Eye / EyeOff | Wallet, Settings, Auth, Video Preview | Visibility toggle |
| Flag | Profile | Report / flag |
| Flame | Live Discovery | Trending / popular |
| Gamepad2 | Live Discovery | Gaming category |
| Gift | Notifications, Wallet, Wallet Dashboard | Gifts / earnings |
| Globe | Video Details Form | Public / world |
| GraduationCap | Live Discovery | Education category |
| Hash | Search, Video Details Form, Profile | Hashtag |
| Heart | Post Interactions, Cinematic, Notifications, Live Discovery, Settings | Like / favorite |
| HelpCircle | Settings, Live Studio | Help / support |
| Home | Shell, Upload, Search | Home / feed |
| Image | Video Preview, Profile | Image upload |
| Inbox | Messages | Message requests |
| Info | Wallet, Video Details Form, Notifications, Settings | Information |
| KeyRound | Auth | Password reset token |
| Languages | Settings | Language |
| Link | Profile, Upload, Video Details | Link / URL |
| Loader2 | Shell, all pages, Live Studio, Upload, Auth | Loading spinner |
| Lock | Shell, Auth, Settings, Video Details, Live Studio | Security / private |
| LogOut | Shell, Live Studio, Live Discovery | Logout |
| Mail | Auth, Search | Email |
| MapPin | Profile, Settings | Location |
| Maximize | Cinematic, Live Room, Video Preview | Fullscreen |
| Menu | Shell | Mobile menu |
| MessageCircle | Shell, Post Interactions, Cinematic, Messages, Notifications, Live Room, Profile | Messages / comments |
| Mic / MicOff | Live Studio, Video Preview, Live Room | Microphone |
| Monitor | Live Studio | Screen share |
| MoreHorizontal | Shell, Profile, Messages, Cinematic, Live Room | More options |
| Mountain | Wallet, Wallet Dashboard | Achievement / Everest |
| Music / Music2 | Cinematic, Video Preview, Live Discovery | Music / sound |
| Play | Cinematic, Video Preview, Search, Upload, Live Discovery, Profile, Live Room | Play video |
| Plus | Shell, Messages, Cinematic, Wallet, Upload, Settings | Create / add |
| Radio | Shell, Cinematic, Live Room, Live Discovery, Live Studio | LIVE broadcast |
| Receipt | Wallet, Wallet Dashboard | Receipt / transaction |
| RefreshCw | All pages, Live Studio, Wallet, Search | Refresh / reload |
| Search | Shell, Search, Messages, Wallet, Settings, Live Discovery | Search |
| Send | Messages, Live Room | Send message |
| Server | Live Studio, Admin | Server / infrastructure |
| Settings / Settings2 | Shell, Profile, Settings, Live Studio, Wallet | Settings |
| Share2 | Post Interactions, Cinematic, Profile | Share |
| Shield / ShieldCheck | Settings, Wallet, Live Studio, Admin | Security / verified |
| Signal | Live Studio | Connection quality |
| SlidersHorizontal | Settings, Live Studio | Controls / settings |
| Smartphone | Settings | Mobile / sessions |
| Sparkles | Cinematic, Search, Wallet, Live Discovery, Live Room, Settings | Premium / featured |
| Square | Live Studio | Stop recording |
| Trash2 | Messages | Delete |
| TrendingUp | Search, Wallet, Wallet Dashboard, Live Discovery, Notifications | Trending / growth |
| Trophy | Live Discovery | Sports category |
| Tv | Live Discovery | Entertainment category |
| Upload | Upload, Video Dropzone | Upload file |
| User / UserRound | Shell, Profile, Search, Messages, Settings, Live Discovery, Auth | User / profile |
| UserCheck | Profile, Settings | Verified user |
| UserPlus | Cinematic, Search, Notifications, Live Discovery, Auth | Follow / add user |
| UserX | Profile | Block user |
| Users | Shell, Live Room, Live Discovery, Live Studio, Messages, Settings | Multiple users |
| UtensilsCrossed | Live Discovery | Food category |
| Video / VideoIcon | Cinematic, Video Preview | Video |
| Volume2 / VolumeX | Post Interactions, Cinematic, Video Preview, Live Room, Messages, Settings | Volume / mute |
| Wallet / WalletIcon | Shell, Wallet, Wallet Dashboard, Live Studio | Wallet / balance |
| Wifi / WifiOff | Live Room, Live Discovery | Connection status |
| X | Shell, Search, Messages, Upload, Profile, Video Dropzone, Auth, Live Discovery, Live Studio | Close / dismiss |

---

## 3. Current Icon Sizing Analysis

### 3.1 Measured Sizes from Code Inspection

| Context | Size Prop | Container | Stroke Width | Notes |
|---------|-----------|-----------|--------------|-------|
| **Sidebar Nav (expanded)** | `size={20}` | 22px wrap | `strokeWidth={active ? 2.4 : 2}` | `Shell.tsx:59` |
| **Sidebar Nav (collapsed)** | `size={20}` | 44×44px item | Same | `Shell.tsx:242, 308` |
| **Mobile Nav** | `size={20}` | 24px wrap | Default | `Shell.tsx:395, 398, 401, 404, 408` |
| **Mobile More Sheet** | `size={20}` | 40px icon wrap | Default | `Shell.tsx:461` |
| **Search Input (sidebar)** | `size={16}` | Inline | Default | `Shell.tsx:255` |
| **Search Input (page)** | `size={18}` | Absolute positioned | Default | `Search.tsx:220` |
| **Post Interactions (main)** | `size={28}` | 56×56px button | Default | `PostInteractions.tsx:100, 104, 109, 114, 118` |
| **Cinematic Video Card** | `size={24}` | 40×40px button | Default | `CinematicVideoCard.tsx:127, 135, 139, 148` |
| **Cinematic Large Play** | `size={34}` | 80×80px button | Default | `CinematicVideoCard.tsx:54` |
| **Profile Tabs** | `size={14}` | Inline with text | Default | `Profile.tsx:556` |
| **Profile Actions** | `size={14}` | In button | Default | `Profile.tsx:460, 467, 474, 497, 505, 513` |
| **Video Preview Controls** | `size={18}` | Inline | Default | `VideoPreview.tsx:176, 179, 193` |
| **Video Preview Play Overlay** | `size={34}` | 80×80px | Default | `VideoPreview.tsx:151` |
| **Video Dropzone** | `size={26}` | 56×56px badge | Default | `VideoDropzone.tsx:108, 113, 118, 122, 128` |
| **Auth Panel Fields** | `size={16}` | 24px input prefix | Default | `AuthPanel.tsx:529, 540, 623, 634, 645, 656, 668, 679, 689, 772` |
| **Auth Close Button** | `size={16}` | 32×32px | Default | `AuthPanel.tsx:490` |
| **Live Room Header** | `size={18-20}` | Various | Default | `LiveRoomPage.tsx:225, 238, 240, 288, 289` |
| **Live Room Controls** | `size={14-16}` | 32×32px buttons | Default | `LiveRoomPage.tsx:88, 90, 93, 287` |
| **Live Discovery Cards** | `size={14-16}` | Inline | Default | `LiveDiscoveryPage.tsx:119, 147, 157, 175, 300, 339, 387` |
| **Live Studio** | `size={14-16}` | Various | Default | `LiveCreatorStudioPage.tsx` throughout |
| **Wallet Dashboard** | `size={15-20}` | Various | Default | `Wallet.tsx:183, 203, 226, 238, 310, 337, 338, 339, 340, 341` |
| **Messages** | `size={12-20}` | Various | Default | `Messages.tsx` throughout |
| **Notifications** | `size={12-18}` | Various | Default | `Notifications.tsx:39, 180, 240, 263, 276` |
| **Settings** | `size={14-18}` | Various | Default | `Settings.tsx:138, 169, 198, 219, 229, 239, 264, 300, 333, 346, 368` |

### 3.2 Size Inconsistencies Found

| Issue | Locations | Impact |
|-------|-----------|--------|
| **No size tokens** | All 98 files | Each component hardcodes sizes |
| **Inconsistent sidebar icon sizes** | `Shell.tsx`: 20px nav, 16px search, 15px quick actions, 16px menu items | Visual hierarchy unclear |
| **Post interaction icons vary** | `PostInteractions.tsx`: 28px main, 90px animated heart | No systematic scale |
| **Cinematic vs PostInteractions** | Cinematic uses 24px, PostInteractions uses 28px for same actions | Inconsistent UX |
| **Search icon sizes differ** | Sidebar: 16px/20px, Page: 18px | Inconsistent branding |
| **Auth input icons** | All 16px but no shared constant | Maintainable but not systematic |
| **Mobile vs desktop** | Mobile nav 20px, sidebar 20px but different containers | Touch targets not standardized |
| **LIVE icons** | Room: 14-20px, Discovery: 14-16px, Studio: 14-16px | No LIVE-specific standard |

---

## 4. Color & Stroke Analysis

### 4.1 Current Color Usage

| Context | Color Approach | Examples |
|---------|----------------|----------|
| **Sidebar nav icons** | `text-[#B8C0D0]` default, `text-[#FF6B91]` active | `sidebar.css:317, 319` |
| **Sidebar search icon** | `text-[#F23868]` with glow | `sidebar.css:194-200` |
| **Post interactions** | `text-[#F7F7FB]` default, `text-[#F23868]` active | `PostInteractions.tsx:100, 104, 109` |
| **Cinematic video card** | `text-white` default, `text-[#F23868]` active | `CinematicVideoCard.tsx:127, 135, 139` |
| **Live room** | `text-white` default, `text-[#F23868]` for LIVE | `LiveRoomPage.tsx:225, 238, 288` |
| **Live discovery** | Category colors: `text-[#FF6B91]`, `text-[#8B7CFF]`, `text-[#F5B942]` | `LiveDiscoveryPage.tsx:300, 387, 477` |
| **Wallet** | Mixed: `text-white`, `text-[#F23868]`, `text-[#20B99A]`, `text-[#FF6B91]` | `Wallet.tsx` throughout |
| **Auth panel** | `text-[#8F87A8]` for input icons | `AuthPanel.tsx:118` |
| **Video preview** | `text-white`, `text-[#F23868]`, `text-[#A7AAB5]` | `VideoPreview.tsx` throughout |
| **Notifications** | Semantic: `text-[#F23868]` (like), `text-[#8B7CFF]` (comment), `text-[#20B99A]` (follow) | `Notifications.tsx:39-47` |

### 4.2 Stroke Width Usage

| Location | Stroke Width | Notes |
|----------|--------------|-------|
| **Sidebar nav** | `strokeWidth={active ? 2.4 : 2}` | Only place with explicit strokeWidth |
| **All other icons** | Default (Lucide default = 2) | No explicit strokeWidth prop |
| **No small icon adjustments** | — | 14-16px icons use same stroke as 24-28px |

---

## 5. Container & Alignment Analysis

### 5.1 Container Patterns

| Pattern | Locations | Dimensions | Alignment |
|---------|-----------|------------|-----------|
| **Icon wrap (sidebar)** | `Shell.tsx:309-316` | 22×22px | `place-items: center` |
| **Sidebar collapsed item** | `Shell.tsx:163` | 44×44px | `justify-content: center` |
| **Mobile nav item** | `sidebar.css:539-549` | 24×24px wrap | `place-items: center` |
| **Mobile create button** | `sidebar.css:550-556` | 46×46px | `place-items: center` |
| **Post interaction button** | `PostInteractions.tsx:99-119` | 56×56px min | `flex-col items-center justify-center` |
| **Cinematic toolbar button** | `CinematicVideoCard.tsx:123-149` | ~44×44px | `flex-col items-center` |
| **Auth input prefix** | `AuthPanel.tsx:116-121` | 24px (absolute left) | `absolute left-3.5 top-1/2` |
| **Search input icon** | `Shell.tsx:189-198` | 16px absolute | `absolute left-14 top-1/2` |
| **Video preview controls** | `VideoPreview.tsx:175-194` | Inline in flex | `flex items-center gap-2` |
| **Live room controls** | `LiveRoomPage.tsx:286-290` | 32×32px buttons | `flex items-center justify-center` |

### 5.2 Alignment Issues

| Issue | Location | Description |
|-------|----------|-------------|
| **Search icon vertical alignment** | `Shell.tsx:255` vs `Search.tsx:220` | Sidebar uses 16px absolute, page uses 18px absolute |
| **Auth input icon baseline** | `AuthPanel.tsx:118` | Fixed `left-3.5` may not center with all input heights |
| **Post interaction icon + label gap** | `PostInteractions.tsx:100-101` | Fixed `gap-1` may not scale |
| **Mobile more sheet icon wrap** | `Shell.tsx:460` | 40px wrap for 20px icon = 10px padding each side |
| **Dropdown menu icons** | `ui.tsx:571` | Fixed `w-4 h-4` for 16px icons |
| **Button iconLeft/iconRight** | `ui.tsx:32-36` | No size control, renders as-is |

---

## 6. Responsive Behavior Audit

### 6.1 Breakpoint Analysis

| Component | 320-374px | 375-429px | 430-599px | 600-767px | 768-1023px | 1024-1279px | 1280-1599px | 1600px+ |
|-----------|-----------|-----------|-----------|-----------|------------|-------------|-------------|---------|
| **Sidebar** | Hidden (mobile nav) | Hidden | Hidden | Hidden | 292px expanded / 76px collapsed | Same | Same | Same |
| **Mobile nav** | 5 items, 20px icons | Same | Same | Same | Hidden | Hidden | Hidden | Hidden |
| **Post interactions** | 28px icons, 56px buttons | Same | Same | Same | 28px icons, 56px buttons | Same | Same | Same |
| **Cinematic card** | 24px icons | Same | Same | Same | 24px icons | Same | Same | Same |
| **Video preview** | 18px controls | Same | Same | Same | 18px controls | Same | Same | Same |
| **Search page** | 18px search icon | Same | Same | Same | 18px search icon | Same | Right panel shows | Right panel shows |
| **Live room** | 14-16px controls | Same | Same | Same | 16-20px controls | Same | Same | Same |
| **Wallet** | 15-18px icons | Same | Same | Same | 18-20px icons | Same | Same | Same |

### 6.2 Touch Target Compliance

| Component | Visible Icon | Container | Meets 44×44px? |
|-----------|--------------|-----------|----------------|
| Sidebar nav (expanded) | 20px | 44px height | ✅ |
| Sidebar nav (collapsed) | 20px | 44×44px | ✅ |
| Mobile nav | 20px | ~52px height | ✅ |
| Mobile create | 22px | 46×46px | ✅ |
| Post interactions | 28px | 56×56px | ✅ |
| Cinematic toolbar | 24px | ~44×44px | ✅ |
| Video preview controls | 18px | Inline (no container) | ❌ |
| Search input | 18px | 44px input height | ✅ |
| Auth inputs | 16px | 48px input height | ✅ |
| Live room controls | 14-16px | 32×32px buttons | ❌ (32px < 44px) |
| Wallet actions | 15-18px | Varies | ⚠️ Some < 44px |

---

## 7. Duplicate & Inconsistent Icon Meanings

### 7.1 Icons Used for Multiple Purposes

| Icon | Meanings | Locations |
|------|----------|-----------|
| **Heart** | Like video, Like notification, Favorite category | PostInteractions, Notifications, LiveDiscovery, Settings |
| **MessageCircle** | Comment, Messages nav, Live chat, Profile action | PostInteractions, Shell, LiveRoom, Profile, Messages |
| **Share2** | Share video, Share profile | PostInteractions, Cinematic, Profile |
| **Bookmark** | Save video, Saved nav | PostInteractions, Cinematic, Shell |
| **Volume2/VolumeX** | Video mute, Video preview mute, Live room mute, Settings | PostInteractions, Cinematic, VideoPreview, LiveRoom, Settings |
| **Play** | Video play, Video preview play, Live watch, Search result | Cinematic, VideoPreview, LiveDiscovery, Search, Profile |
| **UserPlus** | Follow user, Follow notification, Signup invitation | Cinematic, Search, Notifications, GuestSignupInvitation, Auth |
| **Search** | Search input, Search nav, Search page | Shell, Search, Messages, Wallet, Settings, LiveDiscovery |
| **Settings** | Settings nav, Settings page, Profile action, Live studio | Shell, Profile, Settings, LiveStudio, MobileMore |
| **MoreHorizontal** | More options, Profile menu, Cinematic, Conversation menu | Shell, Profile, Cinematic, Messages |
| **X** | Close modal, Clear search, Remove file, Dismiss notification | Shell, Search, Upload, Profile, VideoDropzone, Auth, LiveDiscovery, LiveStudio |
| **Loader2** | Loading state (universal) | All pages |
| **RefreshCw** | Refresh (universal) | All pages |
| **ChevronRight** | Navigate forward, Dropdown, Settings nav | UI Dropdown, Settings, Wallet, Messages |
| **ArrowLeft** | Back navigation (universal) | Live, Profile, Messages, Search, Auth, Wallet |

### 7.2 Semantic Inconsistencies

| Issue | Description |
|-------|-------------|
| **Play vs Radio for LIVE** | `Radio` used for LIVE nav, `Play` for watch buttons — inconsistent |
| **Volume2 vs VolumeX** | Used correctly for mute/unmute but no filled variant for active |
| **Heart filled vs outline** | `fill-[#F23868]` used for active like, but no consistent pattern for other icons |
| **Bookmark filled** | `fill-[#F23868]` for saved, but no filled variant for other states |
| **UserPlus vs UserCheck** | `UserPlus` for follow, `UserCheck` for verified — different metaphors |
| **Wallet vs Coins** | Both used for wallet/balance — confusing |

---

## 8. Existing CSS & Design Tokens

### 8.1 Current Token System (`tokens.css`)

```css
:root {
  --ds-accent: #3B82F6;        /* BLUE - NOT TikNP pink! */
  --ds-accent-hover: #2563EB;
  --ds-accent-muted: rgba(59, 130, 246, 0.12);
  --ds-bg: #0A0A0A;
  --ds-surface: #141416;
  --ds-surface-elevated: #1C1C1F;
  --ds-text-primary: #FAFAFA;
  --ds-text-secondary: #A3A3A3;
  --ds-text-muted: #737373;
  --ds-border: rgba(255, 255, 255, 0.06);
  --ds-border-hover: rgba(255, 255, 255, 0.12);
  --ds-success: #22C55E;
  --ds-warning: #F59E0B;
  --ds-error: #EF4444;
  --ds-radius-sm: 6px;
  --ds-radius-md: 10px;
  --ds-radius-lg: 14px;
}
```

**Critical Finding:** The design tokens use **blue (#3B82F6)** as accent, but the actual application uses **TikNP pink (#F23868)** everywhere. The tokens are not being used consistently.

### 8.2 Sidebar CSS Custom Properties (`sidebar.css`)

```css
.tn-shell {
  --tn-pink: #F23868;
  --tn-pink-hover: #ff315d;
  --tn-pink-soft: #FF6B91;
  --tn-violet: #8B7CFF;
  --tn-text: #F8F9FC;
  --tn-text-muted: #aab0bf;
  --tn-text-dim: #747986;
}
```

These are the **actual** colors used in the application.

---

## 9. Current Problems Summary

| # | Problem | Severity | Affected Areas |
|---|---------|----------|----------------|
| 1 | **No centralized icon system** | High | All 98 files |
| 2 | **No size tokens** | High | All icons hardcoded |
| 3 | **Design tokens don't match reality** | High | `tokens.css` uses blue, app uses pink |
| 4 | **Inconsistent icon sizes** | Medium | Sidebar, PostInteractions, Cinematic, Live, Wallet |
| 5 | **No stroke width standards** | Medium | Only sidebar uses explicit strokeWidth |
| 6 | **Color hardcoded everywhere** | Medium | No CSS variables for icon colors |
| 7 | **Touch targets too small on mobile** | Medium | Live controls, Video preview, some Wallet actions |
| 8 | **Duplicate icon imports** | Low | Same icons imported in 98 files |
| 9 | **No icon registry** | Low | Cannot track usage or deprecate |
| 10 | **Semantic inconsistency** | Low | Same icon, different meanings |
| 11 | **No responsive icon scale** | Low | Same sizes at all breakpoints |
| 12 | **Admin duplicates user app icons** | Low | `apps/admin` mirrors `apps/user` |

---

## 10. Recommended Changes by Component Type

### 10.1 Shared Infrastructure (Phase 2 Priority)

| Change | File(s) | Description |
|--------|---------|-------------|
| Create `AppIcon` wrapper | `src/components/icons/AppIcon.tsx` | Single entry point with size/color variants |
| Define size tokens | `src/components/icons/iconSizes.ts` | Export `iconSize` object with xs..hero |
| Create icon registry | `src/components/icons/iconRegistry.ts` | Map semantic names to Lucide icons |
| Define CSS variables | `src/styles/icon-system.css` | `--icon-color-primary`, `--icon-color-muted`, etc. |
| Update tokens.css | `src/design-system/tokens.css` | Change accent to `#F23868`, add icon tokens |

### 10.2 Sidebar & Navigation (Phase 3.1)

| Change | Current | Recommended |
|--------|---------|-------------|
| Nav icon size | 20px | 20-22px (token: `lg`) |
| Nav icon container | 22px | 24px (token: `navIconContainer`) |
| Nav icon stroke | 2/2.4 | 2px default, 2.4px active |
| Icon-to-label gap | 12px | 12px (token: `navIconGap`) |
| Search icon (expanded) | 16px | 18px (token: `base`) |
| Search icon (collapsed) | 20px | 20px (token: `lg`) |
| Quick action icons | 15px | 16px (token: `sm`) |
| Mobile nav icons | 20px | 20px (token: `lg`) |
| Mobile create icon | 22px | 22px (token: `xl`) |
| Mobile more icons | 20px | 20px (token: `lg`) |

### 10.3 Header & Search (Phase 3.2)

| Change | Current | Recommended |
|--------|---------|-------------|
| Search input icon | 16-18px | 18px (token: `base`) |
| Header utility icons | 18-20px | 20px (token: `lg`) |
| Button dimensions | Varies | 40×40px minimum |
| Notification badge | 8px dot | 8px dot (standardized) |

### 10.4 Video Interactions (Phase 3.3)

| Change | Current | Recommended |
|--------|---------|-------------|
| Main interactions (Like, Comment, Share, Save, Volume) | 28px | 24px (token: `xl`) |
| Compact controls (Cinematic) | 24px | 20px (token: `lg`) |
| Large play/pause overlay | 34px | 32-40px (token: `2xl`/`3xl`) |
| Animated heart | 90px | 80px (token: `hero`) |
| Stroke width | Default (2) | 2px for all |
| Active state color | `#F23868` with fill | `#F23868` with fill + glow |

### 10.5 Form & Input Icons (Phase 3.4)

| Change | Current | Recommended |
|--------|---------|-------------|
| Input prefix icons | 16px | 18px (token: `base`) |
| Password toggle | 16-17px | 18px (token: `base`) |
| Input height | 44-48px | 44px minimum |
| Icon positioning | Absolute left-3.5 | Centered with padding token |

### 10.6 Wallet & Financial (Phase 3.5)

| Change | Current | Recommended |
|--------|---------|-------------|
| Balance card icons | 20px | 20px (token: `lg`) |
| Action card icons | 15-18px | 18px (token: `base`) |
| Stat icons | 15px | 16px (token: `sm`) |
| Coin/package icons | 18-20px | 20px (token: `lg`) |
| Color consistency | Mixed | Use semantic tokens |

### 10.7 LIVE Icons (Phase 3.6)

| Change | Current | Recommended |
|--------|---------|-------------|
| Live badge | `Radio` icon | `Radio` with pulse animation |
| Viewer count | `Users` 14px | `Users` 14px (token: `sm`) |
| Connection status | `Wifi`/`WifiOff` 14px | 14px (token: `sm`) |
| Room controls | 14-16px | 16px (token: `sm`) in 40×40px containers |
| Studio diagnostics | 14-16px | 14px (token: `sm`) |
| Featured live play | `Play` 16-18px | `Play` 18px (token: `base`) |

### 10.8 Empty States & Feature Icons (Phase 3.7)

| Change | Current | Recommended |
|--------|---------|-------------|
| Empty state illustrations | 28-48px | 32-40px (token: `2xl`/`3xl`) |
| Onboarding icons | 34-48px | 40px (token: `hero`) |
| Background containers | Ad-hoc | Standardized glass cards |

---

## 11. Implementation Priority Order

### Phase 1: Foundation (Do First)
1. Fix `tokens.css` accent color to `#F23868`
2. Create `src/components/icons/AppIcon.tsx` with size/color variants
3. Create `src/components/icons/iconSizes.ts` with token exports
4. Create `src/components/icons/iconRegistry.ts` for semantic mapping
5. Create `src/styles/icon-system.css` with CSS variables

### Phase 2: Core Navigation (High Impact)
6. Update `Shell.tsx` sidebar to use `AppIcon` with tokens
7. Update mobile navigation in `Shell.tsx`
8. Update `Search.tsx` search input icons

### Phase 3: High-Visibility Components
9. Update `PostInteractions.tsx` and `CinematicVideoCard.tsx`
10. Update `VideoPreview.tsx` and `VideoDropzone.tsx`
11. Update `Profile.tsx` action icons

### Phase 4: Feature Areas
12. Update `Messages.tsx` and `Notifications.tsx`
13. Update `Wallet.tsx` and wallet dashboard components
14. Update Live pages (`LiveRoomPage`, `LiveDiscoveryPage`, `LiveCreatorStudioPage`)
15. Update `Settings.tsx`
16. Update `Upload.tsx` and auth components

### Phase 5: Polish & Verification
17. Run TypeScript checks
18. Build and visual regression test
19. Verify touch targets at all breakpoints
20. Check `prefers-reduced-motion` compliance

---

## 12. File Change Mapping

| Phase | Files to Modify | Est. Changes |
|-------|-----------------|--------------|
| 1 | `tokens.css`, new: `AppIcon.tsx`, `iconSizes.ts`, `iconRegistry.ts`, `icon-system.css` | 5 new + 1 mod |
| 2 | `Shell.tsx` | ~30 icon instances |
| 3 | `Search.tsx` | ~10 icon instances |
| 4 | `PostInteractions.tsx`, `CinematicVideoCard.tsx` | ~20 icon instances |
| 5 | `VideoPreview.tsx`, `VideoDropzone.tsx`, `VideoDetailsForm.tsx`, `UploadProgress.tsx` | ~15 icon instances |
| 6 | `Profile.tsx` | ~25 icon instances |
| 7 | `Messages.tsx` | ~25 icon instances |
| 8 | `Notifications.tsx` | ~15 icon instances |
| 9 | `Wallet.tsx` + 12 wallet components | ~50 icon instances |
| 10 | 3 Live pages | ~60 icon instances |
| 11 | `Settings.tsx` | ~20 icon instances |
| 12 | `Upload.tsx`, `AuthPanel.tsx`, `GuestSignupInvitation.tsx`, `AuthenticationRequired.tsx` | ~20 icon instances |
| 13 | `ui.tsx` (Button, IconButton, Dropdown, etc.) | ~10 icon instances |
| **Total** | **~35 files** | **~300+ icon instances** |

---

## 13. Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Breaking existing interactions | Low | High | Only change icon props, not event handlers |
| Visual regression | Medium | High | Test at all 8 breakpoints |
| TypeScript errors | Low | Medium | `AppIcon` typed with Lucide props |
| Bundle size increase | Low | Low | Tree-shaking still works with Lucide |
| Admin app divergence | Medium | Medium | Apply same patterns to `apps/admin` |
| Missing icons in registry | Low | Medium | Audit covers 85 icons, registry extensible |

---

## 14. Approval Checklist

Before proceeding to Phase 2 implementation, confirm:

- [ ] Audit report reviewed and accepted
- [ ] Size token scale approved (xs..hero)
- [ ] Stroke width standards approved (2px base, 2.4px active)
- [ ] Color token approach approved (CSS variables mapped to TikNP palette)
- [ ] Component prioritization order confirmed
- [ ] Admin app inclusion confirmed

---

*Report generated by systematic codebase audit. All measurements from actual component props and computed CSS.*