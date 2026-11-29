# TikTok Public Feature Catalog

## Document Control

| Field | Value |
|---|---|
| Document | TikTok Public Feature Catalog |
| Path | `docs/audit/TIKTOK_PUBLIC_FEATURE_CATALOG.md` |
| Research date | 2026-11-27 |
| Method | Official TikTok Support/product sources, rendered support-article DOM where available, and explicit availability qualifiers |
| Scope | Publicly observable current features; no invented internal TikTok implementation |
| Parity baseline | 158 verified/current-or-historical TikTok reference features |
| Non-parity entries | 15 TikNP-specific LIVE/operations requirements, listed separately and excluded from TikTok parity totals |

## 1. Availability Taxonomy

| Label | Meaning |
|---|---|
| GLOBAL | Broadly public, subject to ordinary account/device policy. |
| REGION_DEPENDENT | Availability varies by country/market; Nepal availability is not assumed. |
| AGE_RESTRICTED | Minimum-age or minor restrictions apply. |
| ACCOUNT_TYPE_DEPENDENT | Personal/creator/business/organization status changes access. |
| ELIGIBILITY_GATED | Follower, good-standing, application, or program criteria apply. |
| LIMITED_RELEASE | Not available to every account/device/region. |
| DISCONTINUED_OR_MIGRATED | Historical surface; current successor must be used. |
| UNVERIFIED | Public evidence was insufficient; not counted as verified parity. |

Availability labels describe TikTok, not TikNP implementation. A feature can carry multiple labels.

## 2. Research Evidence and Limitations

- Rendered official Support text was captured for Creator Tools/TikTok Studio, recommendation signals, Multi-guest, LIVE Match, LIVE Gifts, accessibility, and account safety.
- Other official Support/business pages were verified through official search results or page metadata; where full article text was not rendered, the evidence basis is stated per feature.
- TikTok Support redirects to client-rendered FAQ pages. A JavaScript shell or “Chat with us” loading state is not treated as article evidence.
- Browser request context showed `country=NP`; this does not prove Nepal availability for any gated program.
- A fixed 16-person TikTok limit was not found. One host plus 15 guests is retained only as a proposed TikNP requirement.
- Standalone TikTok games/mini-games and Nepal-specific virtual-item legality remain unresolved; they are not invented as baseline features.
- Accessibility evidence is limited to official caption/alt-text/photosensitivity/text-to-speech documentation; no broad accessibility certification is claimed.

## 3. Canonical TikTok Reference Features

### Accounts (14)

**Category purpose:** Create, secure, recover, and control an account.
**Typical backend/data/realtime requirements:** Identity store, credential hashing, session/token service, account-status policy, and audited recovery events.
**Typical security/privacy considerations:** Minimize personal data; rate-limit credential flows; enforce active status and age/eligibility on every protected transport.
**Common dependencies/limitations:** Email/SMS/OAuth providers and region-specific age policy.

#### A01 — Email/password registration

- **Description and user purpose:** A visitor creates an account with email/username/password and accepts terms; minimum-age rules apply.
- **Main workflow and roles:** Open sign up → validate identity → verify contact → create session. Roles: Visitor; new user.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; AGE_RESTRICTED**.
- **Backend/data/realtime requirements:** Identity store, credential hashing, session/token service, account-status policy, and audited recovery events.
- **Security/privacy considerations:** Minimize personal data; rate-limit credential flows; enforce active status and age/eligibility on every protected transport.
- **Dependencies and availability limitations:** Email/SMS/OAuth providers and region-specific age policy. Feature qualifier: GLOBAL; AGE_RESTRICTED.
- **Official reference:** [https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety](https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### A02 — Login and logout

- **Description and user purpose:** A registered user authenticates and ends a session; compromised/suspended accounts must be denied.
- **Main workflow and roles:** Submit credentials → issue access/refresh tokens → logout revokes refresh token. Roles: User.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Identity store, credential hashing, session/token service, account-status policy, and audited recovery events.
- **Security/privacy considerations:** Minimize personal data; rate-limit credential flows; enforce active status and age/eligibility on every protected transport.
- **Dependencies and availability limitations:** Email/SMS/OAuth providers and region-specific age policy. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety](https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### A03 — Password reset and account recovery

- **Description and user purpose:** A user requests a reset link/code and sets a new password; alternate recovery may be offered.
- **Main workflow and roles:** Request reset → deliver token → validate token → replace password → revoke sessions. Roles: User; recovery support.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Identity store, credential hashing, session/token service, account-status policy, and audited recovery events.
- **Security/privacy considerations:** Minimize personal data; rate-limit credential flows; enforce active status and age/eligibility on every protected transport.
- **Dependencies and availability limitations:** Email/SMS/OAuth providers and region-specific age policy. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/log-in-troubleshoot/log-in/reset-password](https://support.tiktok.com/en/log-in-troubleshoot/log-in/reset-password)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### A04 — Email address verification

- **Description and user purpose:** A user proves control of an email address and receives a verified contact state.
- **Main workflow and roles:** Request code → receive email → submit code → mark email verified. Roles: User.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Identity store, credential hashing, session/token service, account-status policy, and audited recovery events.
- **Security/privacy considerations:** Minimize personal data; rate-limit credential flows; enforce active status and age/eligibility on every protected transport.
- **Dependencies and availability limitations:** Email/SMS/OAuth providers and region-specific age policy. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety](https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### A05 — Phone number and SMS OTP verification

- **Description and user purpose:** A user links a phone number and verifies it by SMS where supported.
- **Main workflow and roles:** Enter phone → send OTP → verify → bind verified contact. Roles: User.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; REGION_DEPENDENT**.
- **Backend/data/realtime requirements:** Identity store, credential hashing, session/token service, account-status policy, and audited recovery events.
- **Security/privacy considerations:** Minimize personal data; rate-limit credential flows; enforce active status and age/eligibility on every protected transport.
- **Dependencies and availability limitations:** Email/SMS/OAuth providers and region-specific age policy. Feature qualifier: GLOBAL; REGION_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety](https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### A06 — Social sign-in

- **Description and user purpose:** A user signs in with a supported third-party identity provider.
- **Main workflow and roles:** Choose provider → OAuth consent → server verifies provider token → link/create account. Roles: User.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; PROVIDER_DEPENDENT**.
- **Backend/data/realtime requirements:** Identity store, credential hashing, session/token service, account-status policy, and audited recovery events.
- **Security/privacy considerations:** Minimize personal data; rate-limit credential flows; enforce active status and age/eligibility on every protected transport.
- **Dependencies and availability limitations:** Email/SMS/OAuth providers and region-specific age policy. Feature qualifier: GLOBAL; PROVIDER_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety](https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### A07 — Two-step verification and TOTP recovery

- **Description and user purpose:** A user enables multiple second factors and can recover with backup codes.
- **Main workflow and roles:** Enable 2SV → verify factors → challenge on new login → recover if factor lost. Roles: User.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Identity store, credential hashing, session/token service, account-status policy, and audited recovery events.
- **Security/privacy considerations:** Minimize personal data; rate-limit credential flows; enforce active status and age/eligibility on every protected transport.
- **Dependencies and availability limitations:** Email/SMS/OAuth providers and region-specific age policy. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety](https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### A08 — Passkeys and trusted-device management

- **Description and user purpose:** A user signs in with a passkey and reviews/removes trusted devices.
- **Main workflow and roles:** Enroll passkey/device → authenticate with platform biometric → review security activity. Roles: User.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; DEVICE_DEPENDENT**.
- **Backend/data/realtime requirements:** Identity store, credential hashing, session/token service, account-status policy, and audited recovery events.
- **Security/privacy considerations:** Minimize personal data; rate-limit credential flows; enforce active status and age/eligibility on every protected transport.
- **Dependencies and availability limitations:** Email/SMS/OAuth providers and region-specific age policy. Feature qualifier: GLOBAL; DEVICE_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety](https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### A09 — Account deletion

- **Description and user purpose:** A user requests deletion, receives required confirmation/grace handling, and data is removed or de-identified.
- **Main workflow and roles:** Request deletion → reauthenticate → confirm → queue deletion → notify completion. Roles: User; privacy support.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Identity store, credential hashing, session/token service, account-status policy, and audited recovery events.
- **Security/privacy considerations:** Minimize personal data; rate-limit credential flows; enforce active status and age/eligibility on every protected transport.
- **Dependencies and availability limitations:** Email/SMS/OAuth providers and region-specific age policy. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety](https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### A10 — Public/private account mode

- **Description and user purpose:** An account owner chooses public discoverability or follower-approved visibility.
- **Main workflow and roles:** Owner changes mode → all profile/post/list/media paths apply effective privacy. Roles: Owner; viewer.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Identity store, credential hashing, session/token service, account-status policy, and audited recovery events.
- **Security/privacy considerations:** Minimize personal data; rate-limit credential flows; enforce active status and age/eligibility on every protected transport.
- **Dependencies and availability limitations:** Email/SMS/OAuth providers and region-specific age policy. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/account-and-privacy/account-privacy-settings/making-your-account-public-or-private](https://support.tiktok.com/en/account-and-privacy/account-privacy-settings/making-your-account-public-or-private)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### A11 — Creator and business account types

- **Description and user purpose:** A user switches account type to access creator/business tools and terms.
- **Main workflow and roles:** Choose type → review terms → switch → expose relevant tools/analytics. Roles: Personal; creator; business user.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; ACCOUNT_TYPE_DEPENDENT**.
- **Backend/data/realtime requirements:** Identity store, credential hashing, session/token service, account-status policy, and audited recovery events.
- **Security/privacy considerations:** Minimize personal data; rate-limit credential flows; enforce active status and age/eligibility on every protected transport.
- **Dependencies and availability limitations:** Email/SMS/OAuth providers and region-specific age policy. Feature qualifier: GLOBAL; ACCOUNT_TYPE_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/growing-your-audience/switching-to-a-creator-or-business-account](https://support.tiktok.com/en/using-tiktok/growing-your-audience/switching-to-a-creator-or-business-account)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### A12 — Age eligibility and teen restrictions

- **Description and user purpose:** TikTok collects age information and applies different defaults/capabilities for minors.
- **Main workflow and roles:** Provide DOB/age → classify eligibility → apply teen defaults and feature gates. Roles: Minor; adult; guardian.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; AGE_RESTRICTED**.
- **Backend/data/realtime requirements:** Identity store, credential hashing, session/token service, account-status policy, and audited recovery events.
- **Security/privacy considerations:** Minimize personal data; rate-limit credential flows; enforce active status and age/eligibility on every protected transport.
- **Dependencies and availability limitations:** Email/SMS/OAuth providers and region-specific age policy. Feature qualifier: GLOBAL; AGE_RESTRICTED.
- **Official reference:** [https://support.tiktok.com/en/account-and-privacy/account-privacy-settings/privacy-and-safety-settings-for-users-under-age-18](https://support.tiktok.com/en/account-and-privacy/account-privacy-settings/privacy-and-safety-settings-for-users-under-age-18)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### A13 — Verified badge semantics

- **Description and user purpose:** Eligible identities receive a verified badge distinct from contact verification.
- **Main workflow and roles:** Meet verification criteria → review → grant badge → display badge. Roles: Applicant; reviewer; viewer.
- **Mobile/web availability:** Mobile; web. TikTok availability: **ELIGIBILITY_GATED**.
- **Backend/data/realtime requirements:** Identity store, credential hashing, session/token service, account-status policy, and audited recovery events.
- **Security/privacy considerations:** Minimize personal data; rate-limit credential flows; enforce active status and age/eligibility on every protected transport.
- **Dependencies and availability limitations:** Email/SMS/OAuth providers and region-specific age policy. Feature qualifier: ELIGIBILITY_GATED.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/growing-your-audience/switching-to-a-creator-or-business-account](https://support.tiktok.com/en/using-tiktok/growing-your-audience/switching-to-a-creator-or-business-account)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### A14 — Account-status enforcement

- **Description and user purpose:** Active, suspended, banned, and deleted states are enforced consistently across sessions and content.
- **Main workflow and roles:** Staff/system changes status → all REST/Socket/media paths deny disallowed access. Roles: User; moderator; system.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Identity store, credential hashing, session/token service, account-status policy, and audited recovery events.
- **Security/privacy considerations:** Minimize personal data; rate-limit credential flows; enforce active status and age/eligibility on every protected transport.
- **Dependencies and availability limitations:** Email/SMS/OAuth providers and region-specific age policy. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety](https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

### Profiles and social graph (9)

**Category purpose:** Represent identity and manage relationships and visibility.
**Typical backend/data/realtime requirements:** Profile tables, follow state machine, block graph, privacy settings, and authorized list queries.
**Typical security/privacy considerations:** Prevent private-profile enumeration, self-approval, cross-user mutation, and blocked-user access.
**Common dependencies/limitations:** Authoritative privacy state and consistent post/session visibility policy.

#### P01 — Profile view and edit

- **Description and user purpose:** A viewer sees an authorized profile and the owner edits durable profile fields.
- **Main workflow and roles:** Open profile → apply privacy projection → owner edits → save → reload. Roles: Owner; viewer.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Profile tables, follow state machine, block graph, privacy settings, and authorized list queries.
- **Security/privacy considerations:** Prevent private-profile enumeration, self-approval, cross-user mutation, and blocked-user access.
- **Dependencies and availability limitations:** Authoritative privacy state and consistent post/session visibility policy. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/account-and-privacy/account-privacy-settings](https://support.tiktok.com/en/account-and-privacy/account-privacy-settings)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### P02 — Avatar and bio update

- **Description and user purpose:** A user uploads an avatar and edits bio/name with durable storage.
- **Main workflow and roles:** Select image → upload/process → update profile → serve authorized derivative. Roles: Owner; viewer.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Profile tables, follow state machine, block graph, privacy settings, and authorized list queries.
- **Security/privacy considerations:** Prevent private-profile enumeration, self-approval, cross-user mutation, and blocked-user access.
- **Dependencies and availability limitations:** Authoritative privacy state and consistent post/session visibility policy. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/account-and-privacy/account-privacy-settings](https://support.tiktok.com/en/account-and-privacy/account-privacy-settings)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### P03 — Profile posts and visibility tabs

- **Description and user purpose:** A profile presents posts and permitted engagement tabs without leaking private content.
- **Main workflow and roles:** Open profile tab → authorize viewer → paginate posts/likes → render. Roles: Owner; follower; public viewer.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Profile tables, follow state machine, block graph, privacy settings, and authorized list queries.
- **Security/privacy considerations:** Prevent private-profile enumeration, self-approval, cross-user mutation, and blocked-user access.
- **Dependencies and availability limitations:** Authoritative privacy state and consistent post/session visibility policy. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/account-and-privacy/account-privacy-settings/making-your-account-public-or-private](https://support.tiktok.com/en/account-and-privacy/account-privacy-settings/making-your-account-public-or-private)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### P04 — Followers and following lists

- **Description and user purpose:** Users browse permitted follower/following lists with pagination.
- **Main workflow and roles:** Open list → check list visibility → paginate → render brief users. Roles: Owner; viewer.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; PRIVACY_DEPENDENT**.
- **Backend/data/realtime requirements:** Profile tables, follow state machine, block graph, privacy settings, and authorized list queries.
- **Security/privacy considerations:** Prevent private-profile enumeration, self-approval, cross-user mutation, and blocked-user access.
- **Dependencies and availability limitations:** Authoritative privacy state and consistent post/session visibility policy. Feature qualifier: GLOBAL; PRIVACY_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/account-and-privacy/account-privacy-settings](https://support.tiktok.com/en/account-and-privacy/account-privacy-settings)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### P05 — Follow and unfollow

- **Description and user purpose:** A user follows or unfollows another account, subject to privacy and block rules.
- **Main workflow and roles:** Select follow → evaluate target privacy/block → create/update follow → unfollow. Roles: Follower; target.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Profile tables, follow state machine, block graph, privacy settings, and authorized list queries.
- **Security/privacy considerations:** Prevent private-profile enumeration, self-approval, cross-user mutation, and blocked-user access.
- **Dependencies and availability limitations:** Authoritative privacy state and consistent post/session visibility policy. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/account-and-privacy/account-privacy-settings](https://support.tiktok.com/en/account-and-privacy/account-privacy-settings)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### P06 — Private follow request approval

- **Description and user purpose:** A private-account owner accepts or rejects a pending follower request.
- **Main workflow and roles:** View pending requests → accept/reject → update relationship → notify. Roles: Requester; private owner.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; PRIVACY_DEPENDENT**.
- **Backend/data/realtime requirements:** Profile tables, follow state machine, block graph, privacy settings, and authorized list queries.
- **Security/privacy considerations:** Prevent private-profile enumeration, self-approval, cross-user mutation, and blocked-user access.
- **Dependencies and availability limitations:** Authoritative privacy state and consistent post/session visibility policy. Feature qualifier: GLOBAL; PRIVACY_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/account-and-privacy/account-privacy-settings/making-your-account-public-or-private](https://support.tiktok.com/en/account-and-privacy/account-privacy-settings/making-your-account-public-or-private)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### P07 — Block and unblock

- **Description and user purpose:** A user blocks another account and the block affects profile, content, messages, and interactions.
- **Main workflow and roles:** Block target → create edge → remove follows/access as policy requires → unblock. Roles: Blocker; blocked user.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Profile tables, follow state machine, block graph, privacy settings, and authorized list queries.
- **Security/privacy considerations:** Prevent private-profile enumeration, self-approval, cross-user mutation, and blocked-user access.
- **Dependencies and availability limitations:** Authoritative privacy state and consistent post/session visibility policy. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety](https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### P08 — Suggested accounts and Friends relationships

- **Description and user purpose:** TikTok suggests creators/accounts and identifies mutual-follow friends; contact sync is permissioned.
- **Main workflow and roles:** Generate candidates → rank with privacy/safety → follow → derive Friends tab. Roles: User; suggested account.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; PERMISSION_DEPENDENT**.
- **Backend/data/realtime requirements:** Profile tables, follow state machine, block graph, privacy settings, and authorized list queries.
- **Security/privacy considerations:** Prevent private-profile enumeration, self-approval, cross-user mutation, and blocked-user access.
- **Dependencies and availability limitations:** Authoritative privacy state and consistent post/session visibility policy. Feature qualifier: GLOBAL; PERMISSION_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/exploring-videos/friends-tab](https://support.tiktok.com/en/using-tiktok/exploring-videos/friends-tab)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### P09 — Contact sync and discovery consent

- **Description and user purpose:** A user explicitly permits contact discovery and can revoke access.
- **Main workflow and roles:** Request permission → upload/process contacts with consent → find accounts → revoke/delete data. Roles: User; contact; system.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; PERMISSION_DEPENDENT**.
- **Backend/data/realtime requirements:** Profile tables, follow state machine, block graph, privacy settings, and authorized list queries.
- **Security/privacy considerations:** Prevent private-profile enumeration, self-approval, cross-user mutation, and blocked-user access.
- **Dependencies and availability limitations:** Authoritative privacy state and consistent post/session visibility policy. Feature qualifier: GLOBAL; PERMISSION_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/exploring-videos/friends-tab](https://support.tiktok.com/en/using-tiktok/exploring-videos/friends-tab)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

### Creation and editing (14)

**Category purpose:** Create and publish short-form video/photo posts.
**Typical backend/data/realtime requirements:** Upload pipeline, media processing, post/draft tables, publishing workflow, and playback derivatives.
**Typical security/privacy considerations:** Validate media type/size, scan content, authorize draft ownership, and protect storage objects.
**Common dependencies/limitations:** Object storage, transcoding, optional licensed audio/effects, and accessibility processing.

#### C01 — In-app short-video camera recording

- **Description and user purpose:** A creator records video with camera/microphone controls before posting.
- **Main workflow and roles:** Grant permissions → configure camera/audio → record/preview → continue to edit/post. Roles: Creator.
- **Mobile/web availability:** Mobile; web varies. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Upload pipeline, media processing, post/draft tables, publishing workflow, and playback derivatives.
- **Security/privacy considerations:** Validate media type/size, scan content, authorize draft ownership, and protect storage objects.
- **Dependencies and availability limitations:** Object storage, transcoding, optional licensed audio/effects, and accessibility processing. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### C02 — Video/photo upload and publish

- **Description and user purpose:** A creator uploads supported media, adds metadata, and publishes a post.
- **Main workflow and roles:** Select file → validate → upload → create draft → attach media → publish → process/play. Roles: Creator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Upload pipeline, media processing, post/draft tables, publishing workflow, and playback derivatives.
- **Security/privacy considerations:** Validate media type/size, scan content, authorize draft ownership, and protect storage objects.
- **Dependencies and availability limitations:** Object storage, transcoding, optional licensed audio/effects, and accessibility processing. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### C03 — Trim, split, speed, and timeline editing

- **Description and user purpose:** A creator adjusts clip timing and playback speed before publishing.
- **Main workflow and roles:** Import clip → trim/split/speed → preview → render derivative. Roles: Creator.
- **Mobile/web availability:** Mobile; limited web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Upload pipeline, media processing, post/draft tables, publishing workflow, and playback derivatives.
- **Security/privacy considerations:** Validate media type/size, scan content, authorize draft ownership, and protect storage objects.
- **Dependencies and availability limitations:** Object storage, transcoding, optional licensed audio/effects, and accessibility processing. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/tiktok-studio](https://support.tiktok.com/en/using-tiktok/creating-videos/tiktok-studio)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### C04 — Filters and effects

- **Description and user purpose:** A creator applies visual filters/effects with preview and rendering.
- **Main workflow and roles:** Choose effect → preview → adjust → render → publish. Roles: Creator; effect creator.
- **Mobile/web availability:** Mobile; limited web. TikTok availability: **GLOBAL; EFFECT_AVAILABILITY_VARIES**.
- **Backend/data/realtime requirements:** Upload pipeline, media processing, post/draft tables, publishing workflow, and playback derivatives.
- **Security/privacy considerations:** Validate media type/size, scan content, authorize draft ownership, and protect storage objects.
- **Dependencies and availability limitations:** Object storage, transcoding, optional licensed audio/effects, and accessibility processing. Feature qualifier: GLOBAL; EFFECT_AVAILABILITY_VARIES.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/tiktok-studio](https://support.tiktok.com/en/using-tiktok/creating-videos/tiktok-studio)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### C05 — On-video text and creator captions

- **Description and user purpose:** A creator adds styled text/captions to video and edits generated transcript lines.
- **Main workflow and roles:** Add text/captions → transcribe → style/edit → render → publish. Roles: Creator; viewer.
- **Mobile/web availability:** Mobile; web varies. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Upload pipeline, media processing, post/draft tables, publishing workflow, and playback derivatives.
- **Security/privacy considerations:** Validate media type/size, scan content, authorize draft ownership, and protect storage objects.
- **Dependencies and availability limitations:** Object storage, transcoding, optional licensed audio/effects, and accessibility processing. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/accessibility](https://support.tiktok.com/en/using-tiktok/creating-videos/accessibility)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### C06 — Stickers and interactive overlays

- **Description and user purpose:** A creator adds stickers/overlays and interactive elements to a post.
- **Main workflow and roles:** Choose sticker → place/adjust → preview → render → publish. Roles: Creator; viewer.
- **Mobile/web availability:** Mobile; web varies. TikTok availability: **GLOBAL; AVAILABILITY_VARIES**.
- **Backend/data/realtime requirements:** Upload pipeline, media processing, post/draft tables, publishing workflow, and playback derivatives.
- **Security/privacy considerations:** Validate media type/size, scan content, authorize draft ownership, and protect storage objects.
- **Dependencies and availability limitations:** Object storage, transcoding, optional licensed audio/effects, and accessibility processing. Feature qualifier: GLOBAL; AVAILABILITY_VARIES.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### C07 — Cover image selection

- **Description and user purpose:** A creator selects or uploads a cover used on profile/feed surfaces.
- **Main workflow and roles:** Select frame/image → upload/process → attach to post → render thumbnail. Roles: Creator; viewer.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Upload pipeline, media processing, post/draft tables, publishing workflow, and playback derivatives.
- **Security/privacy considerations:** Validate media type/size, scan content, authorize draft ownership, and protect storage objects.
- **Dependencies and availability limitations:** Object storage, transcoding, optional licensed audio/effects, and accessibility processing. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### C08 — Captions, hashtags, and mentions

- **Description and user purpose:** A creator adds descriptive text, hashtags, and @mentions to a post.
- **Main workflow and roles:** Enter metadata → parse hashtags/mentions → persist → index → notify mentioned users. Roles: Creator; mentioned user; viewer.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Upload pipeline, media processing, post/draft tables, publishing workflow, and playback derivatives.
- **Security/privacy considerations:** Validate media type/size, scan content, authorize draft ownership, and protect storage objects.
- **Dependencies and availability limitations:** Object storage, transcoding, optional licensed audio/effects, and accessibility processing. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### C09 — Post visibility and comment permissions

- **Description and user purpose:** A creator chooses who can watch and comment on each post.
- **Main workflow and roles:** Set visibility/comment policy → persist → enforce on detail/feed/comment/media. Roles: Creator; viewer.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Upload pipeline, media processing, post/draft tables, publishing workflow, and playback derivatives.
- **Security/privacy considerations:** Validate media type/size, scan content, authorize draft ownership, and protect storage objects.
- **Dependencies and availability limitations:** Object storage, transcoding, optional licensed audio/effects, and accessibility processing. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### C10 — Duet, Stitch, and Story reuse permissions

- **Description and user purpose:** A creator controls whether others can Duet, Stitch, make stickers, or add the post to Stories.
- **Main workflow and roles:** Set reuse permission → another creator requests reuse → validate/assemble → publish derivative. Roles: Original creator; remixing creator.
- **Mobile/web availability:** Mobile; web varies. TikTok availability: **GLOBAL; PRIVACY_DEPENDENT**.
- **Backend/data/realtime requirements:** Upload pipeline, media processing, post/draft tables, publishing workflow, and playback derivatives.
- **Security/privacy considerations:** Validate media type/size, scan content, authorize draft ownership, and protect storage objects.
- **Dependencies and availability limitations:** Object storage, transcoding, optional licensed audio/effects, and accessibility processing. Feature qualifier: GLOBAL; PRIVACY_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/account-and-privacy/account-privacy-settings/duets](https://support.tiktok.com/en/account-and-privacy/account-privacy-settings/duets)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### C11 — Drafts and resume editing

- **Description and user purpose:** A creator saves unfinished work and resumes it later.
- **Main workflow and roles:** Save draft → persist metadata/media → list/open → continue → publish/discard. Roles: Creator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Upload pipeline, media processing, post/draft tables, publishing workflow, and playback derivatives.
- **Security/privacy considerations:** Validate media type/size, scan content, authorize draft ownership, and protect storage objects.
- **Dependencies and availability limitations:** Object storage, transcoding, optional licensed audio/effects, and accessibility processing. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### C12 — Scheduled publishing

- **Description and user purpose:** A creator selects a future publication time and TikTok publishes automatically.
- **Main workflow and roles:** Schedule post → persist time → scheduler claims due posts → publish/process → report status. Roles: Creator; scheduler.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; AVAILABILITY_VARIES**.
- **Backend/data/realtime requirements:** Upload pipeline, media processing, post/draft tables, publishing workflow, and playback derivatives.
- **Security/privacy considerations:** Validate media type/size, scan content, authorize draft ownership, and protect storage objects.
- **Dependencies and availability limitations:** Object storage, transcoding, optional licensed audio/effects, and accessibility processing. Feature qualifier: GLOBAL; AVAILABILITY_VARIES.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### C13 — Edit and delete published posts

- **Description and user purpose:** A creator edits permitted metadata or deletes a post with durable state change.
- **Main workflow and roles:** Open own post → edit/delete → authorize → persist → invalidate caches/index. Roles: Creator; viewer.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Upload pipeline, media processing, post/draft tables, publishing workflow, and playback derivatives.
- **Security/privacy considerations:** Validate media type/size, scan content, authorize draft ownership, and protect storage objects.
- **Dependencies and availability limitations:** Object storage, transcoding, optional licensed audio/effects, and accessibility processing. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### C14 — Photo posts and carousels

- **Description and user purpose:** A creator publishes multiple photos with music, text, and alt text.
- **Main workflow and roles:** Select photos → order/edit → add sound/text → publish → render carousel. Roles: Creator; viewer.
- **Mobile/web availability:** Mobile; web varies. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Upload pipeline, media processing, post/draft tables, publishing workflow, and playback derivatives.
- **Security/privacy considerations:** Validate media type/size, scan content, authorize draft ownership, and protect storage objects.
- **Dependencies and availability limitations:** Object storage, transcoding, optional licensed audio/effects, and accessibility processing. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/accessibility](https://support.tiktok.com/en/using-tiktok/creating-videos/accessibility)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

### Sounds and music (5)

**Category purpose:** Discover, attach, and attribute sounds.
**Typical backend/data/realtime requirements:** Rights-backed sound catalog, usage/attribution records, audio processing, and search.
**Typical security/privacy considerations:** Copyright/license enforcement, territory restrictions, and upload scanning.
**Common dependencies/limitations:** Music rights, territorial licensing, and commercial-use classification.

#### S01 — Sound library discovery

- **Description and user purpose:** A user browses/searches trending and licensed sounds.
- **Main workflow and roles:** Open sound picker → search/browse → preview → select for post. Roles: Creator; listener.
- **Mobile/web availability:** Mobile; web varies. TikTok availability: **GLOBAL; REGION_AND_LICENSE_DEPENDENT**.
- **Backend/data/realtime requirements:** Rights-backed sound catalog, usage/attribution records, audio processing, and search.
- **Security/privacy considerations:** Copyright/license enforcement, territory restrictions, and upload scanning.
- **Dependencies and availability limitations:** Music rights, territorial licensing, and commercial-use classification. Feature qualifier: GLOBAL; REGION_AND_LICENSE_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/sounds](https://support.tiktok.com/en/using-tiktok/creating-videos/sounds)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### S02 — Attach, trim, and mix sound

- **Description and user purpose:** A creator attaches a sound, selects a segment, and mixes it with recorded/uploaded video.
- **Main workflow and roles:** Select sound → choose segment/volume → preview → render into post. Roles: Creator.
- **Mobile/web availability:** Mobile; limited web. TikTok availability: **GLOBAL; LICENSE_DEPENDENT**.
- **Backend/data/realtime requirements:** Rights-backed sound catalog, usage/attribution records, audio processing, and search.
- **Security/privacy considerations:** Copyright/license enforcement, territory restrictions, and upload scanning.
- **Dependencies and availability limitations:** Music rights, territorial licensing, and commercial-use classification. Feature qualifier: GLOBAL; LICENSE_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/sounds](https://support.tiktok.com/en/using-tiktok/creating-videos/sounds)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### S03 — Original sound pages and attribution

- **Description and user purpose:** A post sound can be opened as a sound page showing uses and creator attribution.
- **Main workflow and roles:** Open sound on post → view sound page/uses → reuse sound in a new post. Roles: Sound creator; listener; remixer.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Rights-backed sound catalog, usage/attribution records, audio processing, and search.
- **Security/privacy considerations:** Copyright/license enforcement, territory restrictions, and upload scanning.
- **Dependencies and availability limitations:** Music rights, territorial licensing, and commercial-use classification. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/sounds](https://support.tiktok.com/en/using-tiktok/creating-videos/sounds)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### S04 — Commercial Music Library

- **Description and user purpose:** Eligible business/creator accounts use pre-cleared music for commercial posts.
- **Main workflow and roles:** Verify account/territory → browse CML → select licensed track → publish commercial content. Roles: Business; creator.
- **Mobile/web availability:** Mobile; web varies. TikTok availability: **ACCOUNT_TYPE_DEPENDENT; REGION_DEPENDENT**.
- **Backend/data/realtime requirements:** Rights-backed sound catalog, usage/attribution records, audio processing, and search.
- **Security/privacy considerations:** Copyright/license enforcement, territory restrictions, and upload scanning.
- **Dependencies and availability limitations:** Music rights, territorial licensing, and commercial-use classification. Feature qualifier: ACCOUNT_TYPE_DEPENDENT; REGION_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/business-and-creator/creator-and-business-accounts/commercial-use-of-music-on-tiktok](https://support.tiktok.com/en/business-and-creator/creator-and-business-accounts/commercial-use-of-music-on-tiktok)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### S05 — Sound copyright check and muting

- **Description and user purpose:** A creator runs a sound copyright check and rights holders can mute/claim content.
- **Main workflow and roles:** Analyze soundtrack → match rights → warn/allow edit → publish → handle claim/takedown. Roles: Creator; rights holder; moderator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; RIGHTS_DEPENDENT**.
- **Backend/data/realtime requirements:** Rights-backed sound catalog, usage/attribution records, audio processing, and search.
- **Security/privacy considerations:** Copyright/license enforcement, territory restrictions, and upload scanning.
- **Dependencies and availability limitations:** Music rights, territorial licensing, and commercial-use classification. Feature qualifier: GLOBAL; RIGHTS_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

### Feeds and recommendations (9)

**Category purpose:** Deliver personalized and relationship-based content streams.
**Typical backend/data/realtime requirements:** Candidate generation, ranking signals, eligibility filtering, pagination/cache, and feedback events.
**Typical security/privacy considerations:** Apply visibility, age, block, and moderation filters before ranking and response serialization.
**Common dependencies/limitations:** Behavior telemetry, moderation labels, and scalable ranking infrastructure.

#### F01 — For You personalized feed

- **Description and user purpose:** A viewer receives a personalized ranked stream based on interactions, content, and user signals.
- **Main workflow and roles:** Generate candidates → eligibility filter → rank → render → collect watch/skip feedback. Roles: Viewer; recommender.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Candidate generation, ranking signals, eligibility filtering, pagination/cache, and feedback events.
- **Security/privacy considerations:** Apply visibility, age, block, and moderation filters before ranking and response serialization.
- **Dependencies and availability limitations:** Behavior telemetry, moderation labels, and scalable ranking infrastructure. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content](https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### F02 — Following feed

- **Description and user purpose:** A user sees ranked content from accepted follows.
- **Main workflow and roles:** Load accepted follows → fetch eligible posts → rank/paginate → render. Roles: Follower; creator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Candidate generation, ranking signals, eligibility filtering, pagination/cache, and feedback events.
- **Security/privacy considerations:** Apply visibility, age, block, and moderation filters before ranking and response serialization.
- **Dependencies and availability limitations:** Behavior telemetry, moderation labels, and scalable ranking infrastructure. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content](https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### F03 — Friends feed

- **Description and user purpose:** A user sees content from mutual follows and other permitted suggested accounts.
- **Main workflow and roles:** Derive mutual graph → rank eligible content → optionally use consented contacts → render. Roles: User; friend.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; PERMISSION_DEPENDENT**.
- **Backend/data/realtime requirements:** Candidate generation, ranking signals, eligibility filtering, pagination/cache, and feedback events.
- **Security/privacy considerations:** Apply visibility, age, block, and moderation filters before ranking and response serialization.
- **Dependencies and availability limitations:** Behavior telemetry, moderation labels, and scalable ranking infrastructure. Feature qualifier: GLOBAL; PERMISSION_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/exploring-videos/friends-tab](https://support.tiktok.com/en/using-tiktok/exploring-videos/friends-tab)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### F04 — LIVE discovery feed

- **Description and user purpose:** A viewer discovers eligible LIVE sessions and enters a room.
- **Main workflow and roles:** List active LIVE → rank/filter → preview → join/play. Roles: Viewer; host.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; ELIGIBILITY_GATED**.
- **Backend/data/realtime requirements:** Candidate generation, ranking signals, eligibility filtering, pagination/cache, and feedback events.
- **Security/privacy considerations:** Apply visibility, age, block, and moderation filters before ranking and response serialization.
- **Dependencies and availability limitations:** Behavior telemetry, moderation labels, and scalable ranking infrastructure. Feature qualifier: GLOBAL; ELIGIBILITY_GATED.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/what-is-tiktok-live](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/what-is-tiktok-live)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### F05 — Cold-start interest selection

- **Description and user purpose:** A new user selects interests or receives a popular-content cold start.
- **Main workflow and roles:** Select/skip interests → seed candidates → observe engagement → adapt. Roles: New user.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Candidate generation, ranking signals, eligibility filtering, pagination/cache, and feedback events.
- **Security/privacy considerations:** Apply visibility, age, block, and moderation filters before ranking and response serialization.
- **Dependencies and availability limitations:** Behavior telemetry, moderation labels, and scalable ranking infrastructure. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content](https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### F06 — Behavior signals and watch-time ranking

- **Description and user purpose:** Recommendations use likes, comments, shares, watch completion/time, skips, follows, and negative feedback.
- **Main workflow and roles:** Emit trusted events → aggregate features → train/rank → evaluate quality. Roles: Viewer; recommender.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Candidate generation, ranking signals, eligibility filtering, pagination/cache, and feedback events.
- **Security/privacy considerations:** Apply visibility, age, block, and moderation filters before ranking and response serialization.
- **Dependencies and availability limitations:** Behavior telemetry, moderation labels, and scalable ranking infrastructure. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content](https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### F07 — Diversity, de-duplication, and creator spacing

- **Description and user purpose:** Feeds diversify recommendations, avoid already-seen posts, and generally avoid consecutive creator repetition.
- **Main workflow and roles:** Filter seen items → diversify creators/topics → enforce spacing → paginate. Roles: Viewer; recommender.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Candidate generation, ranking signals, eligibility filtering, pagination/cache, and feedback events.
- **Security/privacy considerations:** Apply visibility, age, block, and moderation filters before ranking and response serialization.
- **Dependencies and availability limitations:** Behavior telemetry, moderation labels, and scalable ranking infrastructure. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content](https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### F08 — Not interested and recommendation feedback

- **Description and user purpose:** A viewer tells TikTok they are not interested in a post/topic/sound and personalization responds.
- **Main workflow and roles:** Open feedback menu → choose reason → persist negative signal → rerank future feeds. Roles: Viewer.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Candidate generation, ranking signals, eligibility filtering, pagination/cache, and feedback events.
- **Security/privacy considerations:** Apply visibility, age, block, and moderation filters before ranking and response serialization.
- **Dependencies and availability limitations:** Behavior telemetry, moderation labels, and scalable ranking infrastructure. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content](https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### F09 — Recommendation eligibility and safety filtering

- **Description and user purpose:** Ineligible/violating or age-inappropriate content is excluded or limited before recommendation.
- **Main workflow and roles:** Join moderation/age/region labels → filter candidates → audit decisions → monitor. Roles: Viewer; safety system.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Candidate generation, ranking signals, eligibility filtering, pagination/cache, and feedback events.
- **Security/privacy considerations:** Apply visibility, age, block, and moderation filters before ranking and response serialization.
- **Dependencies and availability limitations:** Behavior telemetry, moderation labels, and scalable ranking infrastructure. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content](https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

### Interactions (8)

**Category purpose:** React to and distribute content.
**Typical backend/data/realtime requirements:** Idempotent engagement tables, counters, authorization policy, and event fan-out.
**Typical security/privacy considerations:** Enforce post visibility and block state consistently for reads, writes, and counters.
**Common dependencies/limitations:** Shared visibility policy and accurate counter/event processing.

#### I01 — Video like and unlike

- **Description and user purpose:** A viewer likes/unlikes an eligible post and sees accurate state/count.
- **Main workflow and roles:** Authorize post → toggle like idempotently → update count/project state. Roles: Viewer; creator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Idempotent engagement tables, counters, authorization policy, and event fan-out.
- **Security/privacy considerations:** Enforce post visibility and block state consistently for reads, writes, and counters.
- **Dependencies and availability limitations:** Shared visibility policy and accurate counter/event processing. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content](https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### I02 — Read and create comments

- **Description and user purpose:** A viewer reads comments on an eligible post and creates a comment when permitted.
- **Main workflow and roles:** Load post/comments → enforce visibility/comment policy → submit → paginate/notify. Roles: Viewer; creator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; CREATOR_POLICY_DEPENDENT**.
- **Backend/data/realtime requirements:** Idempotent engagement tables, counters, authorization policy, and event fan-out.
- **Security/privacy considerations:** Enforce post visibility and block state consistently for reads, writes, and counters.
- **Dependencies and availability limitations:** Shared visibility policy and accurate counter/event processing. Feature qualifier: GLOBAL; CREATOR_POLICY_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### I03 — Comment replies

- **Description and user purpose:** A viewer replies to a comment and sees a correctly linked thread.
- **Main workflow and roles:** Select comment → submit parent UUID → validate same-post parent → persist/render. Roles: Viewer; creator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Idempotent engagement tables, counters, authorization policy, and event fan-out.
- **Security/privacy considerations:** Enforce post visibility and block state consistently for reads, writes, and counters.
- **Dependencies and availability limitations:** Shared visibility policy and accurate counter/event processing. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### I04 — Comment likes and dislikes

- **Description and user purpose:** A viewer likes/dislikes comments where supported and sees real state.
- **Main workflow and roles:** Toggle reaction → persist → update comment projection. Roles: Viewer; commenter.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; AVAILABILITY_VARIES**.
- **Backend/data/realtime requirements:** Idempotent engagement tables, counters, authorization policy, and event fan-out.
- **Security/privacy considerations:** Enforce post visibility and block state consistently for reads, writes, and counters.
- **Dependencies and availability limitations:** Shared visibility policy and accurate counter/event processing. Feature qualifier: GLOBAL; AVAILABILITY_VARIES.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### I05 — Save posts and favorites list

- **Description and user purpose:** A viewer saves a post and retrieves a private saved collection.
- **Main workflow and roles:** Toggle save → persist → open favorites → paginate authorized saved posts. Roles: Viewer.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Idempotent engagement tables, counters, authorization policy, and event fan-out.
- **Security/privacy considerations:** Enforce post visibility and block state consistently for reads, writes, and counters.
- **Dependencies and availability limitations:** Shared visibility policy and accurate counter/event processing. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content](https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### I06 — Share posts and share counts

- **Description and user purpose:** A viewer shares a post externally or in-app and the creator sees meaningful share metrics.
- **Main workflow and roles:** Choose share target → record permitted event → update count → open external target. Roles: Viewer; creator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Idempotent engagement tables, counters, authorization policy, and event fan-out.
- **Security/privacy considerations:** Enforce post visibility and block state consistently for reads, writes, and counters.
- **Dependencies and availability limitations:** Shared visibility policy and accurate counter/event processing. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content](https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### I07 — View counts and playback events

- **Description and user purpose:** Eligible playback produces trustworthy view/completion metrics.
- **Main workflow and roles:** Start playback → emit authenticated/anti-bot view event → aggregate → display. Roles: Viewer; creator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Idempotent engagement tables, counters, authorization policy, and event fan-out.
- **Security/privacy considerations:** Enforce post visibility and block state consistently for reads, writes, and counters.
- **Dependencies and availability limitations:** Shared visibility policy and accurate counter/event processing. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### I08 — Send a Gift to a video

- **Description and user purpose:** An eligible viewer sends a virtual Gift to a video post, subject to virtual-item policy.
- **Main workflow and roles:** Select video Gift → verify eligibility/balance → debit atomically → credit creator rules → animate/record. Roles: Viewer; creator.
- **Mobile/web availability:** Mobile; web varies. TikTok availability: **REGION_DEPENDENT; ELIGIBILITY_GATED**.
- **Backend/data/realtime requirements:** Idempotent engagement tables, counters, authorization policy, and event fan-out.
- **Security/privacy considerations:** Enforce post visibility and block state consistently for reads, writes, and counters.
- **Dependencies and availability limitations:** Shared visibility policy and accurate counter/event processing. Feature qualifier: REGION_DEPENDENT; ELIGIBILITY_GATED.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/gifts/send-a-gift-to-a-tiktok-video](https://support.tiktok.com/en/live-gifts-wallet/gifts/send-a-gift-to-a-tiktok-video)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

### Search and discovery (6)

**Category purpose:** Find creators, posts, sounds, hashtags, and trends.
**Typical backend/data/realtime requirements:** Search index/query service, suggestions, ranking, and visibility filtering.
**Typical security/privacy considerations:** Filter private/suspended/blocked content before indexing or serving suggestions.
**Common dependencies/limitations:** Fresh index, content metadata, and ranking/abuse controls.

#### D01 — Search videos and creators

- **Description and user purpose:** A user searches posts and accounts and receives authorized relevant results.
- **Main workflow and roles:** Enter query → search index/DB → visibility/safety filter → render/paginate. Roles: Searcher; creator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Search index/query service, suggestions, ranking, and visibility filtering.
- **Security/privacy considerations:** Filter private/suspended/blocked content before indexing or serving suggestions.
- **Dependencies and availability limitations:** Fresh index, content metadata, and ranking/abuse controls. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/exploring-videos/discover-and-search](https://support.tiktok.com/en/using-tiktok/exploring-videos/discover-and-search)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### D02 — Search sounds

- **Description and user purpose:** A user searches sounds and sees authorized/available results.
- **Main workflow and roles:** Enter sound query → search rights-backed catalog → filter territory → preview/select. Roles: Searcher; creator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Search index/query service, suggestions, ranking, and visibility filtering.
- **Security/privacy considerations:** Filter private/suspended/blocked content before indexing or serving suggestions.
- **Dependencies and availability limitations:** Fresh index, content metadata, and ranking/abuse controls. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/exploring-videos/discover-and-search](https://support.tiktok.com/en/using-tiktok/exploring-videos/discover-and-search)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### D03 — Hashtag pages and feeds

- **Description and user purpose:** A user opens a hashtag and sees related posts/creators/hashtags with tabs.
- **Main workflow and roles:** Open hashtag → load metadata → select tab → paginate posts → render. Roles: Viewer; creator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Search index/query service, suggestions, ranking, and visibility filtering.
- **Security/privacy considerations:** Filter private/suspended/blocked content before indexing or serving suggestions.
- **Dependencies and availability limitations:** Fresh index, content metadata, and ranking/abuse controls. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/exploring-videos/discover-and-search](https://support.tiktok.com/en/using-tiktok/exploring-videos/discover-and-search)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### D04 — Explore and trending discovery

- **Description and user purpose:** A user sees trending/explore content and popular creators.
- **Main workflow and roles:** Generate candidates → score → filter → paginate → render. Roles: Viewer; creator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Search index/query service, suggestions, ranking, and visibility filtering.
- **Security/privacy considerations:** Filter private/suspended/blocked content before indexing or serving suggestions.
- **Dependencies and availability limitations:** Fresh index, content metadata, and ranking/abuse controls. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/exploring-videos/discover-and-search](https://support.tiktok.com/en/using-tiktok/exploring-videos/discover-and-search)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### D05 — Search suggestions, trends, and history

- **Description and user purpose:** A user sees suggested/trending searches and can manage search history.
- **Main workflow and roles:** Open search → load personalized suggestions/trends → select or clear history. Roles: Searcher.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Search index/query service, suggestions, ranking, and visibility filtering.
- **Security/privacy considerations:** Filter private/suspended/blocked content before indexing or serving suggestions.
- **Dependencies and availability limitations:** Fresh index, content metadata, and ranking/abuse controls. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content](https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### D06 — Creator Search Insights

- **Description and user purpose:** Eligible creators see content gaps, follower searches, and trending search topics.
- **Main workflow and roles:** Open Studio insights → filter content gap/searches → review suggestions → create content. Roles: Creator.
- **Mobile/web availability:** Mobile; web varies. TikTok availability: **ELIGIBILITY_GATED; AVAILABILITY_VARIES**.
- **Backend/data/realtime requirements:** Search index/query service, suggestions, ranking, and visibility filtering.
- **Security/privacy considerations:** Filter private/suspended/blocked content before indexing or serving suggestions.
- **Dependencies and availability limitations:** Fresh index, content metadata, and ranking/abuse controls. Feature qualifier: ELIGIBILITY_GATED; AVAILABILITY_VARIES.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/growing-your-audience/creator-search-insights](https://support.tiktok.com/en/using-tiktok/growing-your-audience/creator-search-insights)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

### LIVE (18)

**Category purpose:** Broadcast and watch real-time video with social participation.
**Typical backend/data/realtime requirements:** Session control plane, SFU/media server, WebRTC/HLS, presence, chat, roles, and observability.
**Typical security/privacy considerations:** Authorize publish/read at the media boundary; consent, age, role, rate-limit, and private/follower policies.
**Common dependencies/limitations:** MediaMTX/SFU capacity, TURN, Redis adapter, bandwidth, and regional LIVE eligibility.

#### L01 — LIVE eligibility and host setup

- **Description and user purpose:** An eligible adult creator configures and starts a LIVE session.
- **Main workflow and roles:** Check age/region/good-standing → set metadata → prepare publisher → start → monitor. Roles: Host; eligibility system.
- **Mobile/web availability:** Mobile; web varies. TikTok availability: **ELIGIBILITY_GATED; AGE_RESTRICTED; REGION_DEPENDENT**.
- **Backend/data/realtime requirements:** Session control plane, SFU/media server, WebRTC/HLS, presence, chat, roles, and observability.
- **Security/privacy considerations:** Authorize publish/read at the media boundary; consent, age, role, rate-limit, and private/follower policies.
- **Dependencies and availability limitations:** MediaMTX/SFU capacity, TURN, Redis adapter, bandwidth, and regional LIVE eligibility. Feature qualifier: ELIGIBILITY_GATED; AGE_RESTRICTED; REGION_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/what-is-tiktok-live](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/what-is-tiktok-live)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### L02 — Host WHIP publishing

- **Description and user purpose:** A host publishes live video/audio to MediaMTX through WHIP.
- **Main workflow and roles:** Acquire media → request publish authorization → WHIP publish → monitor connection → stop. Roles: Host; media server.
- **Mobile/web availability:** Mobile; web. TikTok availability: **ELIGIBILITY_GATED**.
- **Backend/data/realtime requirements:** Session control plane, SFU/media server, WebRTC/HLS, presence, chat, roles, and observability.
- **Security/privacy considerations:** Authorize publish/read at the media boundary; consent, age, role, rate-limit, and private/follower policies.
- **Dependencies and availability limitations:** MediaMTX/SFU capacity, TURN, Redis adapter, bandwidth, and regional LIVE eligibility. Feature qualifier: ELIGIBILITY_GATED.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/what-is-tiktok-live](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/what-is-tiktok-live)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### L03 — Viewer WHEP/HLS playback

- **Description and user purpose:** A viewer plays an eligible LIVE stream using low-latency WebRTC/HLS.
- **Main workflow and roles:** Resolve session → authorize viewer → request WHEP/HLS → render → reconnect. Roles: Viewer; media server.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; SESSION_ELIGIBILITY_DEPENDENT**.
- **Backend/data/realtime requirements:** Session control plane, SFU/media server, WebRTC/HLS, presence, chat, roles, and observability.
- **Security/privacy considerations:** Authorize publish/read at the media boundary; consent, age, role, rate-limit, and private/follower policies.
- **Dependencies and availability limitations:** MediaMTX/SFU capacity, TURN, Redis adapter, bandwidth, and regional LIVE eligibility. Feature qualifier: GLOBAL; SESSION_ELIGIBILITY_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/what-is-tiktok-live](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/what-is-tiktok-live)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### L04 — LIVE title, topic, and cover

- **Description and user purpose:** A host labels a LIVE with title/topic/cover for discovery.
- **Main workflow and roles:** Enter metadata → validate → save session → display listing/detail. Roles: Host; viewer.
- **Mobile/web availability:** Mobile; web. TikTok availability: **ELIGIBILITY_GATED**.
- **Backend/data/realtime requirements:** Session control plane, SFU/media server, WebRTC/HLS, presence, chat, roles, and observability.
- **Security/privacy considerations:** Authorize publish/read at the media boundary; consent, age, role, rate-limit, and private/follower policies.
- **Dependencies and availability limitations:** MediaMTX/SFU capacity, TURN, Redis adapter, bandwidth, and regional LIVE eligibility. Feature qualifier: ELIGIBILITY_GATED.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/what-is-tiktok-live](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/what-is-tiktok-live)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### L05 — LIVE chat comments

- **Description and user purpose:** Viewers send real-time comments and hosts/moderators manage them.
- **Main workflow and roles:** Join room → send comment → validate/rate-limit → broadcast → moderate. Roles: Viewer; host; moderator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; SESSION_POLICY_DEPENDENT**.
- **Backend/data/realtime requirements:** Session control plane, SFU/media server, WebRTC/HLS, presence, chat, roles, and observability.
- **Security/privacy considerations:** Authorize publish/read at the media boundary; consent, age, role, rate-limit, and private/follower policies.
- **Dependencies and availability limitations:** MediaMTX/SFU capacity, TURN, Redis adapter, bandwidth, and regional LIVE eligibility. Feature qualifier: GLOBAL; SESSION_POLICY_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/comments-on-tiktok-live](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/comments-on-tiktok-live)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### L06 — LIVE likes and hearts

- **Description and user purpose:** Viewers send hearts/likes that appear in real time and contribute to popularity.
- **Main workflow and roles:** Tap like → validate/rate-limit → aggregate → broadcast/animate. Roles: Viewer; host.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; SESSION_DEPENDENT**.
- **Backend/data/realtime requirements:** Session control plane, SFU/media server, WebRTC/HLS, presence, chat, roles, and observability.
- **Security/privacy considerations:** Authorize publish/read at the media boundary; consent, age, role, rate-limit, and private/follower policies.
- **Dependencies and availability limitations:** MediaMTX/SFU capacity, TURN, Redis adapter, bandwidth, and regional LIVE eligibility. Feature qualifier: GLOBAL; SESSION_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/what-is-tiktok-live](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/what-is-tiktok-live)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### L07 — Moderator roles and permissions

- **Description and user purpose:** A host adds/removes moderators and grants scoped LIVE permissions.
- **Main workflow and roles:** Assign moderator → grant permissions → moderate session → revoke/audit. Roles: Host; moderator; viewer.
- **Mobile/web availability:** Mobile; web. TikTok availability: **ELIGIBILITY_GATED**.
- **Backend/data/realtime requirements:** Session control plane, SFU/media server, WebRTC/HLS, presence, chat, roles, and observability.
- **Security/privacy considerations:** Authorize publish/read at the media boundary; consent, age, role, rate-limit, and private/follower policies.
- **Dependencies and availability limitations:** MediaMTX/SFU capacity, TURN, Redis adapter, bandwidth, and regional LIVE eligibility. Feature qualifier: ELIGIBILITY_GATED.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/tiktok-live-multi-guest](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/tiktok-live-multi-guest)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### L08 — LIVE reporting and viewer restrictions

- **Description and user purpose:** A viewer reports LIVE content/chat and moderators restrict offenders.
- **Main workflow and roles:** Report → create case → review → mute/ban/end → record action/appeal. Roles: Viewer; moderator; host.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Session control plane, SFU/media server, WebRTC/HLS, presence, chat, roles, and observability.
- **Security/privacy considerations:** Authorize publish/read at the media boundary; consent, age, role, rate-limit, and private/follower policies.
- **Dependencies and availability limitations:** MediaMTX/SFU capacity, TURN, Redis adapter, bandwidth, and regional LIVE eligibility. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/comments-on-tiktok-live](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/comments-on-tiktok-live)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### L09 — Guest invitation, request, and consent lifecycle

- **Description and user purpose:** A creator invites a guest or accepts a viewer request; the guest consents before publishing.
- **Main workflow and roles:** Invite/request → pending → accept/decline → guest prepares media → Go LIVE → disconnect. Roles: Host; guest; requesting viewer.
- **Mobile/web availability:** Mobile; web varies. TikTok availability: **ELIGIBILITY_GATED; LIMITED_RELEASE**.
- **Backend/data/realtime requirements:** Session control plane, SFU/media server, WebRTC/HLS, presence, chat, roles, and observability.
- **Security/privacy considerations:** Authorize publish/read at the media boundary; consent, age, role, rate-limit, and private/follower policies.
- **Dependencies and availability limitations:** MediaMTX/SFU capacity, TURN, Redis adapter, bandwidth, and regional LIVE eligibility. Feature qualifier: ELIGIBILITY_GATED; LIMITED_RELEASE.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/tiktok-live-multi-guest](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/tiktok-live-multi-guest)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### L10 — Guest media publish and subscribe

- **Description and user purpose:** An accepted guest publishes audio/video and host/viewers subscribe to all participant media.
- **Main workflow and roles:** Issue guest media token → guest WHIP publish → SFU routes tracks → subscribers render → cleanup. Roles: Host; guest; viewer; SFU.
- **Mobile/web availability:** Mobile; web varies. TikTok availability: **ELIGIBILITY_GATED; LIMITED_RELEASE**.
- **Backend/data/realtime requirements:** Session control plane, SFU/media server, WebRTC/HLS, presence, chat, roles, and observability.
- **Security/privacy considerations:** Authorize publish/read at the media boundary; consent, age, role, rate-limit, and private/follower policies.
- **Dependencies and availability limitations:** MediaMTX/SFU capacity, TURN, Redis adapter, bandwidth, and regional LIVE eligibility. Feature qualifier: ELIGIBILITY_GATED; LIMITED_RELEASE.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/tiktok-live-multi-guest](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/tiktok-live-multi-guest)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### L11 — Adaptive multi-participant layouts

- **Description and user purpose:** Layout changes with participant count and host-selected panel/grid/fixed mode.
- **Main workflow and roles:** Receive participant snapshot → choose/derive layout → render media tiles → update on change. Roles: Host; guest; viewer.
- **Mobile/web availability:** Mobile; web varies. TikTok availability: **ELIGIBILITY_GATED; LIMITED_RELEASE**.
- **Backend/data/realtime requirements:** Session control plane, SFU/media server, WebRTC/HLS, presence, chat, roles, and observability.
- **Security/privacy considerations:** Authorize publish/read at the media boundary; consent, age, role, rate-limit, and private/follower policies.
- **Dependencies and availability limitations:** MediaMTX/SFU capacity, TURN, Redis adapter, bandwidth, and regional LIVE eligibility. Feature qualifier: ELIGIBILITY_GATED; LIMITED_RELEASE.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/tiktok-live-multi-guest](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/tiktok-live-multi-guest)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### L12 — LIVE replays

- **Description and user purpose:** An eligible creator can save/replay a LIVE after it ends.
- **Main workflow and roles:** Enable replay → record/process → publish replay → authorize playback → expire/delete. Roles: Host; viewer.
- **Mobile/web availability:** Mobile; web. TikTok availability: **ELIGIBILITY_GATED; LIMITED_RELEASE**.
- **Backend/data/realtime requirements:** Session control plane, SFU/media server, WebRTC/HLS, presence, chat, roles, and observability.
- **Security/privacy considerations:** Authorize publish/read at the media boundary; consent, age, role, rate-limit, and private/follower policies.
- **Dependencies and availability limitations:** MediaMTX/SFU capacity, TURN, Redis adapter, bandwidth, and regional LIVE eligibility. Feature qualifier: ELIGIBILITY_GATED; LIMITED_RELEASE.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### L13 — LIVE analytics and viewer ranking

- **Description and user purpose:** A creator sees LIVE views, new followers, Diamonds, gifters, and viewer ranking.
- **Main workflow and roles:** Collect LIVE events → aggregate → display summary/rankings → reconcile. Roles: Host; analytics system.
- **Mobile/web availability:** Mobile; web. TikTok availability: **ELIGIBILITY_GATED**.
- **Backend/data/realtime requirements:** Session control plane, SFU/media server, WebRTC/HLS, presence, chat, roles, and observability.
- **Security/privacy considerations:** Authorize publish/read at the media boundary; consent, age, role, rate-limit, and private/follower policies.
- **Dependencies and availability limitations:** MediaMTX/SFU capacity, TURN, Redis adapter, bandwidth, and regional LIVE eligibility. Feature qualifier: ELIGIBILITY_GATED.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### L14 — Authoritative viewer presence and counts

- **Description and user purpose:** Viewer counts and presence reflect actual connected viewers across instances.
- **Main workflow and roles:** Join → heartbeat → expiry → aggregate Redis state → broadcast snapshot → disconnect cleanup. Roles: Viewer; host; system.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; SESSION_DEPENDENT**.
- **Backend/data/realtime requirements:** Session control plane, SFU/media server, WebRTC/HLS, presence, chat, roles, and observability.
- **Security/privacy considerations:** Authorize publish/read at the media boundary; consent, age, role, rate-limit, and private/follower policies.
- **Dependencies and availability limitations:** MediaMTX/SFU capacity, TURN, Redis adapter, bandwidth, and regional LIVE eligibility. Feature qualifier: GLOBAL; SESSION_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### L15 — Viewer reconnect and ICE recovery

- **Description and user purpose:** Playback recovers from transient WebRTC/network failures without duplicate sessions.
- **Main workflow and roles:** Detect failure → ICE restart if supported → else full reconnect → reauthorize → resume. Roles: Viewer; media server.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; NETWORK_DEPENDENT**.
- **Backend/data/realtime requirements:** Session control plane, SFU/media server, WebRTC/HLS, presence, chat, roles, and observability.
- **Security/privacy considerations:** Authorize publish/read at the media boundary; consent, age, role, rate-limit, and private/follower policies.
- **Dependencies and availability limitations:** MediaMTX/SFU capacity, TURN, Redis adapter, bandwidth, and regional LIVE eligibility. Feature qualifier: GLOBAL; NETWORK_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/what-is-tiktok-live](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/what-is-tiktok-live)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### L16 — Force termination and host controls

- **Description and user purpose:** Authorized hosts/staff stop or terminate unsafe/broken LIVE sessions.
- **Main workflow and roles:** Detect issue → authorize actor → terminate media/session → notify → audit. Roles: Host; moderator; staff.
- **Mobile/web availability:** Mobile; web. TikTok availability: **ELIGIBILITY_GATED; STAFF_OR_HOST**.
- **Backend/data/realtime requirements:** Session control plane, SFU/media server, WebRTC/HLS, presence, chat, roles, and observability.
- **Security/privacy considerations:** Authorize publish/read at the media boundary; consent, age, role, rate-limit, and private/follower policies.
- **Dependencies and availability limitations:** MediaMTX/SFU capacity, TURN, Redis adapter, bandwidth, and regional LIVE eligibility. Feature qualifier: ELIGIBILITY_GATED; STAFF_OR_HOST.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/comments-on-tiktok-live](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/comments-on-tiktok-live)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### L17 — Multi-instance realtime synchronization

- **Description and user purpose:** LIVE Socket.IO events and presence remain consistent across backend instances.
- **Main workflow and roles:** Connect → Redis adapter fan-out → synchronized rooms/snapshots → failover. Roles: Viewer; host; platform.
- **Mobile/web availability:** Mobile; web. TikTok availability: **ELIGIBILITY_GATED**.
- **Backend/data/realtime requirements:** Session control plane, SFU/media server, WebRTC/HLS, presence, chat, roles, and observability.
- **Security/privacy considerations:** Authorize publish/read at the media boundary; consent, age, role, rate-limit, and private/follower policies.
- **Dependencies and availability limitations:** MediaMTX/SFU capacity, TURN, Redis adapter, bandwidth, and regional LIVE eligibility. Feature qualifier: ELIGIBILITY_GATED.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/tiktok-live-multi-guest](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/tiktok-live-multi-guest)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### L18 — SFU capacity and production media operations

- **Description and user purpose:** Media infrastructure sustains expected concurrent publishers/viewers with monitoring and recovery.
- **Main workflow and roles:** Provision nodes → health/route → monitor bitrate/CPU → autoscale → recover. Roles: Platform; host; viewer.
- **Mobile/web availability:** Mobile; web. TikTok availability: **ELIGIBILITY_GATED; REGION_DEPENDENT**.
- **Backend/data/realtime requirements:** Session control plane, SFU/media server, WebRTC/HLS, presence, chat, roles, and observability.
- **Security/privacy considerations:** Authorize publish/read at the media boundary; consent, age, role, rate-limit, and private/follower policies.
- **Dependencies and availability limitations:** MediaMTX/SFU capacity, TURN, Redis adapter, bandwidth, and regional LIVE eligibility. Feature qualifier: ELIGIBILITY_GATED; REGION_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/what-is-tiktok-live](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/what-is-tiktok-live)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

### Gifts and economy (11)

**Category purpose:** Purchase virtual value, send gifts, and settle creator earnings.
**Typical backend/data/realtime requirements:** Wallet/ledger, payment verification, idempotency, gift rules, settlement, payout, and reconciliation.
**Typical security/privacy considerations:** Server-side verification, atomic debits/credits, fraud controls, KYC/tax/legal review, and audited admin approval.
**Common dependencies/limitations:** Licensed payment providers, banking/payout rails, virtual-item policy, and local regulation.

#### G01 — Coin purchase and wallet recharge

- **Description and user purpose:** An eligible user purchases Coins/wallet value through supported local payment methods.
- **Main workflow and roles:** Choose package → create order → provider payment → server verify → atomic wallet credit. Roles: Buyer; payment provider.
- **Mobile/web availability:** Mobile; web. TikTok availability: **REGION_DEPENDENT; AGE_RESTRICTED**.
- **Backend/data/realtime requirements:** Wallet/ledger, payment verification, idempotency, gift rules, settlement, payout, and reconciliation.
- **Security/privacy considerations:** Server-side verification, atomic debits/credits, fraud controls, KYC/tax/legal review, and audited admin approval.
- **Dependencies and availability limitations:** Licensed payment providers, banking/payout rails, virtual-item policy, and local regulation. Feature qualifier: REGION_DEPENDENT; AGE_RESTRICTED.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/gifts](https://support.tiktok.com/en/live-gifts-wallet/gifts)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### G02 — Wallet balance and transaction history

- **Description and user purpose:** A user sees an authoritative balance and itemized transaction history.
- **Main workflow and roles:** Read ledger → project balance → paginate transactions → reconcile with orders. Roles: User; support.
- **Mobile/web availability:** Mobile; web. TikTok availability: **REGION_DEPENDENT**.
- **Backend/data/realtime requirements:** Wallet/ledger, payment verification, idempotency, gift rules, settlement, payout, and reconciliation.
- **Security/privacy considerations:** Server-side verification, atomic debits/credits, fraud controls, KYC/tax/legal review, and audited admin approval.
- **Dependencies and availability limitations:** Licensed payment providers, banking/payout rails, virtual-item policy, and local regulation. Feature qualifier: REGION_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/gifts](https://support.tiktok.com/en/live-gifts-wallet/gifts)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### G03 — Send LIVE Gifts

- **Description and user purpose:** An eligible viewer sends virtual Gifts during LIVE and the creator receives Diamonds.
- **Main workflow and roles:** Select gift → verify eligibility/balance → atomic debit → broadcast → credit creator rules. Roles: Viewer; creator; system.
- **Mobile/web availability:** Mobile; web varies. TikTok availability: **REGION_DEPENDENT; AGE_RESTRICTED; ELIGIBILITY_GATED**.
- **Backend/data/realtime requirements:** Wallet/ledger, payment verification, idempotency, gift rules, settlement, payout, and reconciliation.
- **Security/privacy considerations:** Server-side verification, atomic debits/credits, fraud controls, KYC/tax/legal review, and audited admin approval.
- **Dependencies and availability limitations:** Licensed payment providers, banking/payout rails, virtual-item policy, and local regulation. Feature qualifier: REGION_DEPENDENT; AGE_RESTRICTED; ELIGIBILITY_GATED.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/gifts/send-a-gift-during-a-live-on-tiktok](https://support.tiktok.com/en/live-gifts-wallet/gifts/send-a-gift-during-a-live-on-tiktok)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### G04 — Realtime Gift animations and gallery

- **Description and user purpose:** Gifts appear in real time and creators can manage Gift Gallery display.
- **Main workflow and roles:** Gift event → animation queue → overlay → gallery settings → summary. Roles: Viewer; creator.
- **Mobile/web availability:** Mobile; web varies. TikTok availability: **REGION_DEPENDENT; LIMITED_RELEASE**.
- **Backend/data/realtime requirements:** Wallet/ledger, payment verification, idempotency, gift rules, settlement, payout, and reconciliation.
- **Security/privacy considerations:** Server-side verification, atomic debits/credits, fraud controls, KYC/tax/legal review, and audited admin approval.
- **Dependencies and availability limitations:** Licensed payment providers, banking/payout rails, virtual-item policy, and local regulation. Feature qualifier: REGION_DEPENDENT; LIMITED_RELEASE.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/live-gifts-on-tiktok](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/live-gifts-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### G05 — Diamonds conversion and balance

- **Description and user purpose:** Eligible creators collect Diamonds and see balance/summary under virtual-item rules.
- **Main workflow and roles:** Receive eligible gifts → convert per policy → credit Diamonds → show balance/summary. Roles: Creator; platform.
- **Mobile/web availability:** Mobile; web. TikTok availability: **REGION_DEPENDENT; ELIGIBILITY_GATED**.
- **Backend/data/realtime requirements:** Wallet/ledger, payment verification, idempotency, gift rules, settlement, payout, and reconciliation.
- **Security/privacy considerations:** Server-side verification, atomic debits/credits, fraud controls, KYC/tax/legal review, and audited admin approval.
- **Dependencies and availability limitations:** Licensed payment providers, banking/payout rails, virtual-item policy, and local regulation. Feature qualifier: REGION_DEPENDENT; ELIGIBILITY_GATED.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/live-gifts-on-tiktok](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/live-gifts-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### G06 — Gift eligibility and limits

- **Description and user purpose:** Gift sending/receiving is limited by age, region, account standing, and policy limits.
- **Main workflow and roles:** Evaluate user/creator/region → allow/deny → enforce limits → audit. Roles: Viewer; creator; policy system.
- **Mobile/web availability:** Mobile; web. TikTok availability: **REGION_DEPENDENT; AGE_RESTRICTED**.
- **Backend/data/realtime requirements:** Wallet/ledger, payment verification, idempotency, gift rules, settlement, payout, and reconciliation.
- **Security/privacy considerations:** Server-side verification, atomic debits/credits, fraud controls, KYC/tax/legal review, and audited admin approval.
- **Dependencies and availability limitations:** Licensed payment providers, banking/payout rails, virtual-item policy, and local regulation. Feature qualifier: REGION_DEPENDENT; AGE_RESTRICTED.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/live-gifts-on-tiktok](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/live-gifts-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### G07 — Creator earnings summary

- **Description and user purpose:** A creator sees earnings, pending amounts, and eligibility status.
- **Main workflow and roles:** Aggregate settled transactions → apply holds/policy → display summary → reconcile. Roles: Creator; finance.
- **Mobile/web availability:** Mobile; web. TikTok availability: **REGION_DEPENDENT; ELIGIBILITY_GATED**.
- **Backend/data/realtime requirements:** Wallet/ledger, payment verification, idempotency, gift rules, settlement, payout, and reconciliation.
- **Security/privacy considerations:** Server-side verification, atomic debits/credits, fraud controls, KYC/tax/legal review, and audited admin approval.
- **Dependencies and availability limitations:** Licensed payment providers, banking/payout rails, virtual-item policy, and local regulation. Feature qualifier: REGION_DEPENDENT; ELIGIBILITY_GATED.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### G08 — Withdrawal and payout administration

- **Description and user purpose:** An eligible creator requests payout and authorized staff approve/reject with audit.
- **Main workflow and roles:** Verify eligibility/KYC → create withdrawal → staff review → provider payout → reconcile. Roles: Creator; finance staff; provider.
- **Mobile/web availability:** Mobile; web. TikTok availability: **REGION_DEPENDENT; ELIGIBILITY_GATED**.
- **Backend/data/realtime requirements:** Wallet/ledger, payment verification, idempotency, gift rules, settlement, payout, and reconciliation.
- **Security/privacy considerations:** Server-side verification, atomic debits/credits, fraud controls, KYC/tax/legal review, and audited admin approval.
- **Dependencies and availability limitations:** Licensed payment providers, banking/payout rails, virtual-item policy, and local regulation. Feature qualifier: REGION_DEPENDENT; ELIGIBILITY_GATED.
- **Official reference:** [https://support.tiktok.com/en/business-and-creator/creator-rewards-program](https://support.tiktok.com/en/business-and-creator/creator-rewards-program)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### G09 — Server-side payment verification

- **Description and user purpose:** Payment success is verified with the provider before wallet credit.
- **Main workflow and roles:** Receive callback/return → verify signature/status/amount → atomically credit → record audit. Roles: Buyer; provider; system.
- **Mobile/web availability:** Mobile; web. TikTok availability: **REGION_DEPENDENT**.
- **Backend/data/realtime requirements:** Wallet/ledger, payment verification, idempotency, gift rules, settlement, payout, and reconciliation.
- **Security/privacy considerations:** Server-side verification, atomic debits/credits, fraud controls, KYC/tax/legal review, and audited admin approval.
- **Dependencies and availability limitations:** Licensed payment providers, banking/payout rails, virtual-item policy, and local regulation. Feature qualifier: REGION_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/gifts](https://support.tiktok.com/en/live-gifts-wallet/gifts)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### G10 — Refunds, chargebacks, and reconciliation

- **Description and user purpose:** Failed/reversed payments are refunded or charged back and ledgers remain balanced.
- **Main workflow and roles:** Detect reversal → lock ledger → reverse/hold → notify → reconcile provider settlement. Roles: Buyer; creator; finance.
- **Mobile/web availability:** Mobile; web. TikTok availability: **REGION_DEPENDENT; PROVIDER_DEPENDENT**.
- **Backend/data/realtime requirements:** Wallet/ledger, payment verification, idempotency, gift rules, settlement, payout, and reconciliation.
- **Security/privacy considerations:** Server-side verification, atomic debits/credits, fraud controls, KYC/tax/legal review, and audited admin approval.
- **Dependencies and availability limitations:** Licensed payment providers, banking/payout rails, virtual-item policy, and local regulation. Feature qualifier: REGION_DEPENDENT; PROVIDER_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/gifts](https://support.tiktok.com/en/live-gifts-wallet/gifts)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### G11 — Purchase idempotency and duplicate prevention

- **Description and user purpose:** Repeated callbacks/client retries cannot create duplicate orders or wallet credits.
- **Main workflow and roles:** Receive request → claim idempotency key → verify → credit once → return prior result. Roles: Buyer; system.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Wallet/ledger, payment verification, idempotency, gift rules, settlement, payout, and reconciliation.
- **Security/privacy considerations:** Server-side verification, atomic debits/credits, fraud controls, KYC/tax/legal review, and audited admin approval.
- **Dependencies and availability limitations:** Licensed payment providers, banking/payout rails, virtual-item policy, and local regulation. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/gifts](https://support.tiktok.com/en/live-gifts-wallet/gifts)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

### Games and battles (3)

**Category purpose:** Run scored real-time competitions during LIVE.
**Typical backend/data/realtime requirements:** Match lifecycle, scoring rules, team/solo state, gift/like events, and deterministic result recording.
**Typical security/privacy considerations:** Authoritative scoring, idempotent events, age/region rules, and anti-collusion controls.
**Common dependencies/limitations:** LIVE co-host, gifts, and regional virtual-item policy.

#### B01 — LIVE Match solo competition

- **Description and user purpose:** Creators compete individually in a scored LIVE Match.
- **Main workflow and roles:** Start co-host → invite match → accept → score gifts/likes → declare winner → summarize. Roles: Host; co-host; viewers.
- **Mobile/web availability:** Mobile; web varies. TikTok availability: **ELIGIBILITY_GATED; REGION_DEPENDENT**.
- **Backend/data/realtime requirements:** Match lifecycle, scoring rules, team/solo state, gift/like events, and deterministic result recording.
- **Security/privacy considerations:** Authoritative scoring, idempotent events, age/region rules, and anti-collusion controls.
- **Dependencies and availability limitations:** LIVE co-host, gifts, and regional virtual-item policy. Feature qualifier: ELIGIBILITY_GATED; REGION_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/live-match](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/live-match)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### B02 — LIVE Match team competition

- **Description and user purpose:** Creators compete as teams in a scored LIVE Match.
- **Main workflow and roles:** Form/select teams → invite → accept → aggregate team points → declare result. Roles: Hosts; teams; viewers.
- **Mobile/web availability:** Mobile; web varies. TikTok availability: **ELIGIBILITY_GATED; REGION_DEPENDENT**.
- **Backend/data/realtime requirements:** Match lifecycle, scoring rules, team/solo state, gift/like events, and deterministic result recording.
- **Security/privacy considerations:** Authoritative scoring, idempotent events, age/region rules, and anti-collusion controls.
- **Dependencies and availability limitations:** LIVE co-host, gifts, and regional virtual-item policy. Feature qualifier: ELIGIBILITY_GATED; REGION_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/live-match](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/live-match)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### B03 — Match gift selection and scoring rules

- **Description and user purpose:** A Match can count all Gifts or only selected Gifts toward points.
- **Main workflow and roles:** Configure eligible gifts → receive events → apply point rules → lock/declare result. Roles: Host; viewer; system.
- **Mobile/web availability:** Mobile; web varies. TikTok availability: **ELIGIBILITY_GATED; REGION_DEPENDENT**.
- **Backend/data/realtime requirements:** Match lifecycle, scoring rules, team/solo state, gift/like events, and deterministic result recording.
- **Security/privacy considerations:** Authoritative scoring, idempotent events, age/region rules, and anti-collusion controls.
- **Dependencies and availability limitations:** LIVE co-host, gifts, and regional virtual-item policy. Feature qualifier: ELIGIBILITY_GATED; REGION_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/live-match](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/live-match)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

### Messaging (7)

**Category purpose:** Hold direct conversations and requests.
**Typical backend/data/realtime requirements:** Conversation membership, message types, attachments, requests, settings, delivery/read state, and realtime transport.
**Typical security/privacy considerations:** Membership and block/who-can-message checks on every send/read/reaction; safe attachment ownership.
**Common dependencies/limitations:** Consistent REST/Socket.IO contracts, Redis adapter for scale, and abuse controls.

#### M01 — Direct text messages

- **Description and user purpose:** Users exchange text messages in a private conversation.
- **Main workflow and roles:** Find recipient → create/get conversation → send → deliver → render/poll/socket. Roles: Sender; recipient.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; PRIVACY_DEPENDENT**.
- **Backend/data/realtime requirements:** Conversation membership, message types, attachments, requests, settings, delivery/read state, and realtime transport.
- **Security/privacy considerations:** Membership and block/who-can-message checks on every send/read/reaction; safe attachment ownership.
- **Dependencies and availability limitations:** Consistent REST/Socket.IO contracts, Redis adapter for scale, and abuse controls. Feature qualifier: GLOBAL; PRIVACY_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/messaging-and-notifications/direct-message-settings](https://support.tiktok.com/en/using-tiktok/messaging-and-notifications/direct-message-settings)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### M02 — Image/video message attachments

- **Description and user purpose:** Users send authorized image/video attachments in a conversation.
- **Main workflow and roles:** Upload/select media → validate ownership → attach → send → authorize rendering. Roles: Sender; recipient.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Conversation membership, message types, attachments, requests, settings, delivery/read state, and realtime transport.
- **Security/privacy considerations:** Membership and block/who-can-message checks on every send/read/reaction; safe attachment ownership.
- **Dependencies and availability limitations:** Consistent REST/Socket.IO contracts, Redis adapter for scale, and abuse controls. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/messaging-and-notifications/direct-message-settings](https://support.tiktok.com/en/using-tiktok/messaging-and-notifications/direct-message-settings)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### M03 — Shared posts and videos in messages

- **Description and user purpose:** A user shares an eligible post/video into a private conversation.
- **Main workflow and roles:** Select content → authorize visibility → create typed message → deliver/render. Roles: Sender; recipient.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Conversation membership, message types, attachments, requests, settings, delivery/read state, and realtime transport.
- **Security/privacy considerations:** Membership and block/who-can-message checks on every send/read/reaction; safe attachment ownership.
- **Dependencies and availability limitations:** Consistent REST/Socket.IO contracts, Redis adapter for scale, and abuse controls. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/messaging-and-notifications/direct-message-settings](https://support.tiktok.com/en/using-tiktok/messaging-and-notifications/direct-message-settings)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### M04 — Message requests and who-can-message controls

- **Description and user purpose:** Users receive/filter requests according to follower/privacy settings.
- **Main workflow and roles:** Evaluate sender permission → create request/conversation → recipient accepts/declines → promote. Roles: Sender; recipient.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; PRIVACY_DEPENDENT**.
- **Backend/data/realtime requirements:** Conversation membership, message types, attachments, requests, settings, delivery/read state, and realtime transport.
- **Security/privacy considerations:** Membership and block/who-can-message checks on every send/read/reaction; safe attachment ownership.
- **Dependencies and availability limitations:** Consistent REST/Socket.IO contracts, Redis adapter for scale, and abuse controls. Feature qualifier: GLOBAL; PRIVACY_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/messaging-and-notifications/direct-message-settings](https://support.tiktok.com/en/using-tiktok/messaging-and-notifications/direct-message-settings)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### M05 — Message reactions

- **Description and user purpose:** Users add/remove reactions to messages in their conversations.
- **Main workflow and roles:** Open message → react → verify membership/message ownership → persist → broadcast. Roles: Conversation member.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Conversation membership, message types, attachments, requests, settings, delivery/read state, and realtime transport.
- **Security/privacy considerations:** Membership and block/who-can-message checks on every send/read/reaction; safe attachment ownership.
- **Dependencies and availability limitations:** Consistent REST/Socket.IO contracts, Redis adapter for scale, and abuse controls. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/messaging-and-notifications/direct-message-settings](https://support.tiktok.com/en/using-tiktok/messaging-and-notifications/direct-message-settings)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### M06 — Read receipts and activity status

- **Description and user purpose:** Users see read state/activity when permitted.
- **Main workflow and roles:** Mark conversation read → update per-user state → project recipient-visible receipt/status. Roles: Sender; recipient.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; PRIVACY_DEPENDENT**.
- **Backend/data/realtime requirements:** Conversation membership, message types, attachments, requests, settings, delivery/read state, and realtime transport.
- **Security/privacy considerations:** Membership and block/who-can-message checks on every send/read/reaction; safe attachment ownership.
- **Dependencies and availability limitations:** Consistent REST/Socket.IO contracts, Redis adapter for scale, and abuse controls. Feature qualifier: GLOBAL; PRIVACY_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/account-and-privacy/account-privacy-settings/activity-status-on-tiktok](https://support.tiktok.com/en/account-and-privacy/account-privacy-settings/activity-status-on-tiktok)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### M07 — Mute, archive, delete, and unsend

- **Description and user purpose:** Users mute/archive conversations and delete or unsend permitted messages.
- **Main workflow and roles:** Open conversation/message → choose action → authorize owner → persist → update views. Roles: Conversation member; sender.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Conversation membership, message types, attachments, requests, settings, delivery/read state, and realtime transport.
- **Security/privacy considerations:** Membership and block/who-can-message checks on every send/read/reaction; safe attachment ownership.
- **Dependencies and availability limitations:** Consistent REST/Socket.IO contracts, Redis adapter for scale, and abuse controls. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/followers-and-following/muting](https://support.tiktok.com/en/using-tiktok/followers-and-following/muting)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

### Notifications (5)

**Category purpose:** Inform users about social, security, and live activity.
**Typical backend/data/realtime requirements:** Event producers, notification store, preference policy, delivery channels, and deduplication.
**Typical security/privacy considerations:** Recipient ownership, minimal payload disclosure, unsubscribe/preferences, and protected security notices.
**Common dependencies/limitations:** Push/email/SMS providers and reliable event delivery.

#### N01 — In-app activity inbox

- **Description and user purpose:** A user receives, reads, deletes, and clears activity notifications.
- **Main workflow and roles:** Event occurs → create/dedupe notification → user opens inbox → mark read/delete. Roles: Recipient; actor.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Event producers, notification store, preference policy, delivery channels, and deduplication.
- **Security/privacy considerations:** Recipient ownership, minimal payload disclosure, unsubscribe/preferences, and protected security notices.
- **Dependencies and availability limitations:** Push/email/SMS providers and reliable event delivery. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content](https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### N02 — Push notifications

- **Description and user purpose:** Users receive mobile/web push alerts according to preferences.
- **Main workflow and roles:** Register device token → event → preference filter → provider push → handle open/expiry. Roles: Recipient; system.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; DEVICE_DEPENDENT**.
- **Backend/data/realtime requirements:** Event producers, notification store, preference policy, delivery channels, and deduplication.
- **Security/privacy considerations:** Recipient ownership, minimal payload disclosure, unsubscribe/preferences, and protected security notices.
- **Dependencies and availability limitations:** Push/email/SMS providers and reliable event delivery. Feature qualifier: GLOBAL; DEVICE_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content](https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### N03 — Security email/SMS alerts

- **Description and user purpose:** Users receive security alerts for new devices, password changes, and recovery.
- **Main workflow and roles:** Security event → render minimal alert → deliver email/SMS → audit delivery. Roles: User; security system.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; PROVIDER_DEPENDENT**.
- **Backend/data/realtime requirements:** Event producers, notification store, preference policy, delivery channels, and deduplication.
- **Security/privacy considerations:** Recipient ownership, minimal payload disclosure, unsubscribe/preferences, and protected security notices.
- **Dependencies and availability limitations:** Push/email/SMS providers and reliable event delivery. Feature qualifier: GLOBAL; PROVIDER_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety](https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### N04 — Notification preferences and per-user controls

- **Description and user purpose:** Users choose which notifications they receive and mute specific accounts.
- **Main workflow and roles:** Open preferences → set channel/event choices → persist → enforce at producer/delivery. Roles: Recipient.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Event producers, notification store, preference policy, delivery channels, and deduplication.
- **Security/privacy considerations:** Recipient ownership, minimal payload disclosure, unsubscribe/preferences, and protected security notices.
- **Dependencies and availability limitations:** Push/email/SMS providers and reliable event delivery. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/followers-and-following/muting](https://support.tiktok.com/en/using-tiktok/followers-and-following/muting)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### N05 — Follow, mention, reply, and LIVE alerts

- **Description and user purpose:** Users are notified about relevant social and LIVE events without leaking private content.
- **Main workflow and roles:** Eligible event → visibility/block filter → create notification → deliver → open target. Roles: Recipient; actor; host.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; PRIVACY_DEPENDENT**.
- **Backend/data/realtime requirements:** Event producers, notification store, preference policy, delivery channels, and deduplication.
- **Security/privacy considerations:** Recipient ownership, minimal payload disclosure, unsubscribe/preferences, and protected security notices.
- **Dependencies and availability limitations:** Push/email/SMS providers and reliable event delivery. Feature qualifier: GLOBAL; PRIVACY_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content](https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

### Creator Studio (9)

**Category purpose:** Manage content and measure creator performance.
**Typical backend/data/realtime requirements:** Content APIs, analytics aggregation, comment moderation, monetization summaries, and role authorization.
**Typical security/privacy considerations:** Creator-scoped data, audit logs, safe exports, and separation from staff-only actions.
**Common dependencies/limitations:** Trusted event data, aggregation jobs, and clear metric definitions.

#### T01 — Content management

- **Description and user purpose:** A creator searches, filters, sorts, views, edits privacy, and deletes posts.
- **Main workflow and roles:** Open Studio → query own content → inspect performance/policy → edit/delete. Roles: Creator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; PERSONAL_AND_BUSINESS**.
- **Backend/data/realtime requirements:** Content APIs, analytics aggregation, comment moderation, monetization summaries, and role authorization.
- **Security/privacy considerations:** Creator-scoped data, audit logs, safe exports, and separation from staff-only actions.
- **Dependencies and availability limitations:** Trusted event data, aggregation jobs, and clear metric definitions. Feature qualifier: GLOBAL; PERSONAL_AND_BUSINESS.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### T02 — Studio upload, edit, and schedule

- **Description and user purpose:** A creator uploads/edits/schedules content from Studio on supported surfaces.
- **Main workflow and roles:** Open Studio upload → edit metadata/media → save draft/schedule → publish. Roles: Creator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; AVAILABILITY_VARIES**.
- **Backend/data/realtime requirements:** Content APIs, analytics aggregation, comment moderation, monetization summaries, and role authorization.
- **Security/privacy considerations:** Creator-scoped data, audit logs, safe exports, and separation from staff-only actions.
- **Dependencies and availability limitations:** Trusted event data, aggregation jobs, and clear metric definitions. Feature qualifier: GLOBAL; AVAILABILITY_VARIES.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### T03 — Account-level analytics

- **Description and user purpose:** A creator sees total views, net followers, likes, and key account trends.
- **Main workflow and roles:** Enable analytics → aggregate events → display metrics/trends → reconcile. Roles: Creator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; ANALYTICS_OPT_IN**.
- **Backend/data/realtime requirements:** Content APIs, analytics aggregation, comment moderation, monetization summaries, and role authorization.
- **Security/privacy considerations:** Creator-scoped data, audit logs, safe exports, and separation from staff-only actions.
- **Dependencies and availability limitations:** Trusted event data, aggregation jobs, and clear metric definitions. Feature qualifier: GLOBAL; ANALYTICS_OPT_IN.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### T04 — Per-content analytics

- **Description and user purpose:** A creator sees views, likes, shares, watch time, and performance for individual posts.
- **Main workflow and roles:** Open post insight → query metrics → display trends/sources → compare. Roles: Creator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; ANALYTICS_OPT_IN**.
- **Backend/data/realtime requirements:** Content APIs, analytics aggregation, comment moderation, monetization summaries, and role authorization.
- **Security/privacy considerations:** Creator-scoped data, audit logs, safe exports, and separation from staff-only actions.
- **Dependencies and availability limitations:** Trusted event data, aggregation jobs, and clear metric definitions. Feature qualifier: GLOBAL; ANALYTICS_OPT_IN.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### T05 — Follower demographics and activity

- **Description and user purpose:** A creator sees permitted follower demographic/activity insights.
- **Main workflow and roles:** Aggregate consented/minimized follower attributes → suppress small groups → display. Roles: Creator; follower.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; ANALYTICS_OPT_IN; PRIVACY_DEPENDENT**.
- **Backend/data/realtime requirements:** Content APIs, analytics aggregation, comment moderation, monetization summaries, and role authorization.
- **Security/privacy considerations:** Creator-scoped data, audit logs, safe exports, and separation from staff-only actions.
- **Dependencies and availability limitations:** Trusted event data, aggregation jobs, and clear metric definitions. Feature qualifier: GLOBAL; ANALYTICS_OPT_IN; PRIVACY_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### T06 — Comment management

- **Description and user purpose:** A creator searches, filters, likes/dislikes, replies to, and deletes comments.
- **Main workflow and roles:** Open comments → filter → moderate/reply → persist → update post. Roles: Creator; commenter.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Content APIs, analytics aggregation, comment moderation, monetization summaries, and role authorization.
- **Security/privacy considerations:** Creator-scoped data, audit logs, safe exports, and separation from staff-only actions.
- **Dependencies and availability limitations:** Trusted event data, aggregation jobs, and clear metric definitions. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### T07 — Monetization performance overview

- **Description and user purpose:** A creator sees rewards, eligibility, and monetization performance in Studio.
- **Main workflow and roles:** Evaluate eligibility → aggregate settled rewards → display status/trends → notify opportunities. Roles: Creator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **ELIGIBILITY_GATED; REGION_DEPENDENT**.
- **Backend/data/realtime requirements:** Content APIs, analytics aggregation, comment moderation, monetization summaries, and role authorization.
- **Security/privacy considerations:** Creator-scoped data, audit logs, safe exports, and separation from staff-only actions.
- **Dependencies and availability limitations:** Trusted event data, aggregation jobs, and clear metric definitions. Feature qualifier: ELIGIBILITY_GATED; REGION_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### T08 — LIVE analytics and viewer ranking

- **Description and user purpose:** A creator reviews LIVE views, followers, Diamonds, gifters, and viewer rankings.
- **Main workflow and roles:** Aggregate LIVE events → compute metrics/rankings → display post-LIVE summary. Roles: Creator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **ELIGIBILITY_GATED**.
- **Backend/data/realtime requirements:** Content APIs, analytics aggregation, comment moderation, monetization summaries, and role authorization.
- **Security/privacy considerations:** Creator-scoped data, audit logs, safe exports, and separation from staff-only actions.
- **Dependencies and availability limitations:** Trusted event data, aggregation jobs, and clear metric definitions. Feature qualifier: ELIGIBILITY_GATED.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### T09 — Growth tools, inspiration, and feedback

- **Description and user purpose:** Creators discover trending inspiration, growth tools, and submit product feedback.
- **Main workflow and roles:** Open Studio → browse recommendations/resources → act → submit feedback. Roles: Creator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; AVAILABILITY_VARIES**.
- **Backend/data/realtime requirements:** Content APIs, analytics aggregation, comment moderation, monetization summaries, and role authorization.
- **Security/privacy considerations:** Creator-scoped data, audit logs, safe exports, and separation from staff-only actions.
- **Dependencies and availability limitations:** Trusted event data, aggregation jobs, and clear metric definitions. Feature qualifier: GLOBAL; AVAILABILITY_VARIES.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

### Monetization commerce and ads (13)

**Category purpose:** Support creator programs, shopping, brand work, and advertising.
**Typical backend/data/realtime requirements:** Eligibility, contracts, catalog/order systems, campaign management, disclosure, billing, and reporting.
**Typical security/privacy considerations:** KYC/role checks, financial auditability, ad/content policy, disclosure, and regional compliance.
**Common dependencies/limitations:** Provider/market availability, merchant onboarding, tax, licensing, and local counsel.

#### E01 — Creator Rewards Program

- **Description and user purpose:** Eligible creators earn rewards based on qualified content performance under program rules.
- **Main workflow and roles:** Check eligibility → enroll → produce qualified content → calculate rewards → pay out. Roles: Creator; program.
- **Mobile/web availability:** Mobile; web. TikTok availability: **REGION_DEPENDENT; ELIGIBILITY_GATED**.
- **Backend/data/realtime requirements:** Eligibility, contracts, catalog/order systems, campaign management, disclosure, billing, and reporting.
- **Security/privacy considerations:** KYC/role checks, financial auditability, ad/content policy, disclosure, and regional compliance.
- **Dependencies and availability limitations:** Provider/market availability, merchant onboarding, tax, licensing, and local counsel. Feature qualifier: REGION_DEPENDENT; ELIGIBILITY_GATED.
- **Official reference:** [https://support.tiktok.com/en/business-and-creator/creator-rewards-program](https://support.tiktok.com/en/business-and-creator/creator-rewards-program)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### E02 — Creator subscriptions

- **Description and user purpose:** Eligible creators offer paid subscriptions with benefits and recurring billing.
- **Main workflow and roles:** Creator enrolls → subscriber purchases → recurring billing → manage benefits/cancel. Roles: Creator; subscriber; billing provider.
- **Mobile/web availability:** Mobile; web. TikTok availability: **REGION_DEPENDENT; ELIGIBILITY_GATED; LIMITED_RELEASE**.
- **Backend/data/realtime requirements:** Eligibility, contracts, catalog/order systems, campaign management, disclosure, billing, and reporting.
- **Security/privacy considerations:** KYC/role checks, financial auditability, ad/content policy, disclosure, and regional compliance.
- **Dependencies and availability limitations:** Provider/market availability, merchant onboarding, tax, licensing, and local counsel. Feature qualifier: REGION_DEPENDENT; ELIGIBILITY_GATED; LIMITED_RELEASE.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### E03 — TikTok Shop browsing

- **Description and user purpose:** Users browse products through feeds, search, or Shop tab where available.
- **Main workflow and roles:** Open Shop/feed product → view details → select variant → checkout. Roles: Shopper; seller.
- **Mobile/web availability:** Mobile; web. TikTok availability: **REGION_DEPENDENT; MARKET_DEPENDENT**.
- **Backend/data/realtime requirements:** Eligibility, contracts, catalog/order systems, campaign management, disclosure, billing, and reporting.
- **Security/privacy considerations:** KYC/role checks, financial auditability, ad/content policy, disclosure, and regional compliance.
- **Dependencies and availability limitations:** Provider/market availability, merchant onboarding, tax, licensing, and local counsel. Feature qualifier: REGION_DEPENDENT; MARKET_DEPENDENT.
- **Official reference:** [https://seller.tiktok.com/](https://seller.tiktok.com/)
- **Evidence basis:** Official TikTok product/business page.
- **Research date:** 2026-11-27

#### E04 — Shoppable posts and product links

- **Description and user purpose:** Eligible sellers/creators tag products in content and users purchase from links.
- **Main workflow and roles:** Link product → publish tagged post → viewer opens product → checkout → attribute order. Roles: Seller; creator; shopper.
- **Mobile/web availability:** Mobile; web. TikTok availability: **REGION_DEPENDENT; ACCOUNT_TYPE_DEPENDENT**.
- **Backend/data/realtime requirements:** Eligibility, contracts, catalog/order systems, campaign management, disclosure, billing, and reporting.
- **Security/privacy considerations:** KYC/role checks, financial auditability, ad/content policy, disclosure, and regional compliance.
- **Dependencies and availability limitations:** Provider/market availability, merchant onboarding, tax, licensing, and local counsel. Feature qualifier: REGION_DEPENDENT; ACCOUNT_TYPE_DEPENDENT.
- **Official reference:** [https://seller.tiktok.com/](https://seller.tiktok.com/)
- **Evidence basis:** Official TikTok product/business page.
- **Research date:** 2026-11-27

#### E05 — Seller Center and order management

- **Description and user purpose:** Sellers manage catalog, inventory, orders, fulfillment, and settlement.
- **Main workflow and roles:** Onboard seller → list products → receive order → fulfill → settle/reconcile. Roles: Seller; shopper; platform.
- **Mobile/web availability:** Mobile; web. TikTok availability: **REGION_DEPENDENT; BUSINESS_ACCOUNT**.
- **Backend/data/realtime requirements:** Eligibility, contracts, catalog/order systems, campaign management, disclosure, billing, and reporting.
- **Security/privacy considerations:** KYC/role checks, financial auditability, ad/content policy, disclosure, and regional compliance.
- **Dependencies and availability limitations:** Provider/market availability, merchant onboarding, tax, licensing, and local counsel. Feature qualifier: REGION_DEPENDENT; BUSINESS_ACCOUNT.
- **Official reference:** [https://seller.tiktok.com/](https://seller.tiktok.com/)
- **Evidence basis:** Official TikTok product/business page.
- **Research date:** 2026-11-27

#### E06 — Affiliate marketplace and commissions

- **Description and user purpose:** Creators promote products and earn tracked affiliate commissions.
- **Main workflow and roles:** Apply/approve → select product → create content → track conversion → calculate commission. Roles: Affiliate; seller; platform.
- **Mobile/web availability:** Mobile; web. TikTok availability: **REGION_DEPENDENT; ELIGIBILITY_GATED**.
- **Backend/data/realtime requirements:** Eligibility, contracts, catalog/order systems, campaign management, disclosure, billing, and reporting.
- **Security/privacy considerations:** KYC/role checks, financial auditability, ad/content policy, disclosure, and regional compliance.
- **Dependencies and availability limitations:** Provider/market availability, merchant onboarding, tax, licensing, and local counsel. Feature qualifier: REGION_DEPENDENT; ELIGIBILITY_GATED.
- **Official reference:** [https://business.tiktokshop.com/us/affiliate](https://business.tiktokshop.com/us/affiliate)
- **Evidence basis:** Official TikTok product/business page.
- **Research date:** 2026-11-27

#### E07 — Brand/product/service content disclosure

- **Description and user purpose:** A creator discloses paid/brand relationships when promoting a brand, product, or service.
- **Main workflow and roles:** Create promotional content → enable disclosure → persist/display label → audit. Roles: Creator; brand; viewer.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; ACCOUNT_TYPE_DEPENDENT**.
- **Backend/data/realtime requirements:** Eligibility, contracts, catalog/order systems, campaign management, disclosure, billing, and reporting.
- **Security/privacy considerations:** KYC/role checks, financial auditability, ad/content policy, disclosure, and regional compliance.
- **Dependencies and availability limitations:** Provider/market availability, merchant onboarding, tax, licensing, and local counsel. Feature qualifier: GLOBAL; ACCOUNT_TYPE_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/business-and-creator/creator-and-business-accounts/promoting-a-brand-product-or-service](https://support.tiktok.com/en/business-and-creator/creator-and-business-accounts/promoting-a-brand-product-or-service)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### E08 — TikTok One creator-brand collaborations

- **Description and user purpose:** Creators, advertisers, and brands discover, contract, and manage collaborations.
- **Main workflow and roles:** Verify eligibility → create campaign/brief → match → contract → deliver → settle. Roles: Creator; brand; advertiser.
- **Mobile/web availability:** Mobile; web. TikTok availability: **REGION_DEPENDENT; ELIGIBILITY_GATED**.
- **Backend/data/realtime requirements:** Eligibility, contracts, catalog/order systems, campaign management, disclosure, billing, and reporting.
- **Security/privacy considerations:** KYC/role checks, financial auditability, ad/content policy, disclosure, and regional compliance.
- **Dependencies and availability limitations:** Provider/market availability, merchant onboarding, tax, licensing, and local counsel. Feature qualifier: REGION_DEPENDENT; ELIGIBILITY_GATED.
- **Official reference:** [https://support.tiktok.com/en/business-and-creator/tiktok-one](https://support.tiktok.com/en/business-and-creator/tiktok-one)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### E09 — Legacy Creator Marketplace

- **Description and user purpose:** The former Creator Marketplace has migrated toward TikTok One; legacy access must not be treated as current parity.
- **Main workflow and roles:** Use current TikTok One eligibility/access guidance. Roles: Creator; brand.
- **Mobile/web availability:** Web. TikTok availability: **DISCONTINUED_OR_MIGRATED**.
- **Backend/data/realtime requirements:** Eligibility, contracts, catalog/order systems, campaign management, disclosure, billing, and reporting.
- **Security/privacy considerations:** KYC/role checks, financial auditability, ad/content policy, disclosure, and regional compliance.
- **Dependencies and availability limitations:** Provider/market availability, merchant onboarding, tax, licensing, and local counsel. Feature qualifier: DISCONTINUED_OR_MIGRATED.
- **Official reference:** [https://creatormarketplace.tiktok.com/contact](https://creatormarketplace.tiktok.com/contact)
- **Evidence basis:** Official TikTok product/business page.
- **Research date:** 2026-11-27

#### E10 — Ads Manager campaign creation

- **Description and user purpose:** An advertiser creates campaigns with objectives, creative, audience, and budget.
- **Main workflow and roles:** Create Ads Manager account → define objective → upload creative → target → set budget → launch. Roles: Advertiser; platform.
- **Mobile/web availability:** Web. TikTok availability: **REGION_DEPENDENT; BUSINESS_ACCOUNT**.
- **Backend/data/realtime requirements:** Eligibility, contracts, catalog/order systems, campaign management, disclosure, billing, and reporting.
- **Security/privacy considerations:** KYC/role checks, financial auditability, ad/content policy, disclosure, and regional compliance.
- **Dependencies and availability limitations:** Provider/market availability, merchant onboarding, tax, licensing, and local counsel. Feature qualifier: REGION_DEPENDENT; BUSINESS_ACCOUNT.
- **Official reference:** [https://ads.tiktok.com/business/en-US](https://ads.tiktok.com/business/en-US)
- **Evidence basis:** Official TikTok product/business page.
- **Research date:** 2026-11-27

#### E11 — Ad targeting, budgets, and optimization

- **Description and user purpose:** Advertisers target audiences and control budgets/optimization.
- **Main workflow and roles:** Select dimensions → set budget/bid → optimize delivery → enforce spend limits. Roles: Advertiser; ad system.
- **Mobile/web availability:** Web. TikTok availability: **REGION_DEPENDENT; BUSINESS_ACCOUNT**.
- **Backend/data/realtime requirements:** Eligibility, contracts, catalog/order systems, campaign management, disclosure, billing, and reporting.
- **Security/privacy considerations:** KYC/role checks, financial auditability, ad/content policy, disclosure, and regional compliance.
- **Dependencies and availability limitations:** Provider/market availability, merchant onboarding, tax, licensing, and local counsel. Feature qualifier: REGION_DEPENDENT; BUSINESS_ACCOUNT.
- **Official reference:** [https://ads.tiktok.com/resources/help/article/ad-targeting](https://ads.tiktok.com/resources/help/article/ad-targeting)
- **Evidence basis:** Official TikTok product/business page.
- **Research date:** 2026-11-27

#### E12 — Ad performance reporting

- **Description and user purpose:** Advertisers measure delivery, spend, conversions, and performance.
- **Main workflow and roles:** Collect delivery events → aggregate/reconcile → display report → export. Roles: Advertiser; platform.
- **Mobile/web availability:** Web. TikTok availability: **REGION_DEPENDENT; BUSINESS_ACCOUNT**.
- **Backend/data/realtime requirements:** Eligibility, contracts, catalog/order systems, campaign management, disclosure, billing, and reporting.
- **Security/privacy considerations:** KYC/role checks, financial auditability, ad/content policy, disclosure, and regional compliance.
- **Dependencies and availability limitations:** Provider/market availability, merchant onboarding, tax, licensing, and local counsel. Feature qualifier: REGION_DEPENDENT; BUSINESS_ACCOUNT.
- **Official reference:** [https://ads.tiktok.com/business/en-US](https://ads.tiktok.com/business/en-US)
- **Evidence basis:** Official TikTok product/business page.
- **Research date:** 2026-11-27

#### E13 — Promote and boosted posts

- **Description and user purpose:** An eligible creator promotes a post to increase reach.
- **Main workflow and roles:** Select post → set objective/audience/budget → pay → run promotion → report. Roles: Creator; advertiser.
- **Mobile/web availability:** Mobile; web. TikTok availability: **REGION_DEPENDENT; ELIGIBILITY_GATED**.
- **Backend/data/realtime requirements:** Eligibility, contracts, catalog/order systems, campaign management, disclosure, billing, and reporting.
- **Security/privacy considerations:** KYC/role checks, financial auditability, ad/content policy, disclosure, and regional compliance.
- **Dependencies and availability limitations:** Provider/market availability, merchant onboarding, tax, licensing, and local counsel. Feature qualifier: REGION_DEPENDENT; ELIGIBILITY_GATED.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

### Safety and moderation (10)

**Category purpose:** Prevent abuse and enforce community rules.
**Typical backend/data/realtime requirements:** Reporting, case queues, moderation actions, appeals, enforcement, audit logs, and safety classifiers.
**Typical security/privacy considerations:** Reporter privacy, least-privilege staff access, appeal integrity, and accountable enforcement.
**Common dependencies/limitations:** Staff tooling, policy/legal review, and optional automated detection.

#### X01 — Report content, accounts, and messages

- **Description and user purpose:** A user reports abusive content/account/message and receives a case reference.
- **Main workflow and roles:** Select reason/evidence → submit → dedupe → queue → protect reporter. Roles: Reporter; moderator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Reporting, case queues, moderation actions, appeals, enforcement, audit logs, and safety classifiers.
- **Security/privacy considerations:** Reporter privacy, least-privilege staff access, appeal integrity, and accountable enforcement.
- **Dependencies and availability limitations:** Staff tooling, policy/legal review, and optional automated detection. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety](https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### X02 — Moderation queue, enforcement, and audit

- **Description and user purpose:** Authorized staff review reports, take action, and maintain an audit trail.
- **Main workflow and roles:** Assign case → inspect evidence → decide → enforce → notify → audit/appeal. Roles: Moderator; staff admin.
- **Mobile/web availability:** Web/staff tools. TikTok availability: **GLOBAL; STAFF_ONLY**.
- **Backend/data/realtime requirements:** Reporting, case queues, moderation actions, appeals, enforcement, audit logs, and safety classifiers.
- **Security/privacy considerations:** Reporter privacy, least-privilege staff access, appeal integrity, and accountable enforcement.
- **Dependencies and availability limitations:** Staff tooling, policy/legal review, and optional automated detection. Feature qualifier: GLOBAL; STAFF_ONLY.
- **Official reference:** [https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety](https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### X03 — Takedown appeals

- **Description and user purpose:** A user appeals a removed post/account penalty and receives a review outcome.
- **Main workflow and roles:** Open violation notice → submit appeal → independent review → restore/uphold → notify. Roles: User; appeals reviewer.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Reporting, case queues, moderation actions, appeals, enforcement, audit logs, and safety classifiers.
- **Security/privacy considerations:** Reporter privacy, least-privilege staff access, appeal integrity, and accountable enforcement.
- **Dependencies and availability limitations:** Staff tooling, policy/legal review, and optional automated detection. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety](https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### X04 — Comment filters and keyword controls

- **Description and user purpose:** A creator filters comments by keywords/spam and controls who can comment.
- **Main workflow and roles:** Set filter/policy → evaluate comment → hide/block/review → display permitted comments. Roles: Creator; commenter; moderator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; CREATOR_POLICY_DEPENDENT**.
- **Backend/data/realtime requirements:** Reporting, case queues, moderation actions, appeals, enforcement, audit logs, and safety classifiers.
- **Security/privacy considerations:** Reporter privacy, least-privilege staff access, appeal integrity, and accountable enforcement.
- **Dependencies and availability limitations:** Staff tooling, policy/legal review, and optional automated detection. Feature qualifier: GLOBAL; CREATOR_POLICY_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/account-and-privacy/account-privacy-settings](https://support.tiktok.com/en/account-and-privacy/account-privacy-settings)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### X05 — Restricted Mode

- **Description and user purpose:** A user restricts potentially sensitive content and can disable the mode with authentication.
- **Main workflow and roles:** Enable Restricted Mode → filter discovery/LIVE → protect setting → disable with verification. Roles: User; guardian where applicable.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Reporting, case queues, moderation actions, appeals, enforcement, audit logs, and safety classifiers.
- **Security/privacy considerations:** Reporter privacy, least-privilege staff access, appeal integrity, and accountable enforcement.
- **Dependencies and availability limitations:** Staff tooling, policy/legal review, and optional automated detection. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/safety-hc/account-and-user-safety/user-safety](https://support.tiktok.com/en/safety-hc/account-and-user-safety/user-safety)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### X06 — Screen time, Family Pairing, and teen controls

- **Description and user purpose:** Users/guardians manage screen time, privacy, messages, and other youth-safety settings.
- **Main workflow and roles:** Link guardian/teen → configure controls → enforce across app → review activity. Roles: Minor; guardian.
- **Mobile/web availability:** Mobile. TikTok availability: **GLOBAL; AGE_AND_GUARDIAN_DEPENDENT**.
- **Backend/data/realtime requirements:** Reporting, case queues, moderation actions, appeals, enforcement, audit logs, and safety classifiers.
- **Security/privacy considerations:** Reporter privacy, least-privilege staff access, appeal integrity, and accountable enforcement.
- **Dependencies and availability limitations:** Staff tooling, policy/legal review, and optional automated detection. Feature qualifier: GLOBAL; AGE_AND_GUARDIAN_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/account-and-privacy/account-privacy-settings/privacy-and-safety-settings-for-users-under-age-18](https://support.tiktok.com/en/account-and-privacy/account-privacy-settings/privacy-and-safety-settings-for-users-under-age-18)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### X07 — Account suspension, bans, and enforcement notices

- **Description and user purpose:** Violations lead to account/content restrictions with notices and possible appeal.
- **Main workflow and roles:** Detect/review violation → apply penalty → notify → enforce → appeal. Roles: User; moderator; system.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; STAFF_OR_SYSTEM**.
- **Backend/data/realtime requirements:** Reporting, case queues, moderation actions, appeals, enforcement, audit logs, and safety classifiers.
- **Security/privacy considerations:** Reporter privacy, least-privilege staff access, appeal integrity, and accountable enforcement.
- **Dependencies and availability limitations:** Staff tooling, policy/legal review, and optional automated detection. Feature qualifier: GLOBAL; STAFF_OR_SYSTEM.
- **Official reference:** [https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety](https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### X08 — AI-generated content labels

- **Description and user purpose:** Creators/users disclose AI-generated content and TikTok labels detected content.
- **Main workflow and roles:** Declare/detect AIGC → attach label → display → enforce policy → allow corrections/appeals. Roles: Creator; viewer; moderator.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; PLATFORM_POLICY_DEPENDENT**.
- **Backend/data/realtime requirements:** Reporting, case queues, moderation actions, appeals, enforcement, audit logs, and safety classifiers.
- **Security/privacy considerations:** Reporter privacy, least-privilege staff access, appeal integrity, and accountable enforcement.
- **Dependencies and availability limitations:** Staff tooling, policy/legal review, and optional automated detection. Feature qualifier: GLOBAL; PLATFORM_POLICY_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/ai-generated-content](https://support.tiktok.com/en/using-tiktok/creating-videos/ai-generated-content)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### X09 — Likeness detection for AI-generated content

- **Description and user purpose:** Eligible users can manage likeness-detection protections for AI-generated content.
- **Main workflow and roles:** Enroll/consent → detect likeness → notify/review → restrict/remove → appeal. Roles: User; rights holder; moderator.
- **Mobile/web availability:** Mobile; web varies. TikTok availability: **ELIGIBILITY_GATED; LIMITED_RELEASE**.
- **Backend/data/realtime requirements:** Reporting, case queues, moderation actions, appeals, enforcement, audit logs, and safety classifiers.
- **Security/privacy considerations:** Reporter privacy, least-privilege staff access, appeal integrity, and accountable enforcement.
- **Dependencies and availability limitations:** Staff tooling, policy/legal review, and optional automated detection. Feature qualifier: ELIGIBILITY_GATED; LIMITED_RELEASE.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/ai-generated-content](https://support.tiktok.com/en/using-tiktok/creating-videos/ai-generated-content)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### X10 — Security checkup and compromised-password alerts

- **Description and user purpose:** A user completes security tasks and is alerted to exposed passwords/unfamiliar devices.
- **Main workflow and roles:** Run checkup → verify contacts → enable 2SV/passkey → review devices/activity → remediate. Roles: User; security system.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Reporting, case queues, moderation actions, appeals, enforcement, audit logs, and safety classifiers.
- **Security/privacy considerations:** Reporter privacy, least-privilege staff access, appeal integrity, and accountable enforcement.
- **Dependencies and availability limitations:** Staff tooling, policy/legal review, and optional automated detection. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety](https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

### Settings privacy accessibility localization (12)

**Category purpose:** Control privacy, accessibility, language, and display preferences.
**Typical backend/data/realtime requirements:** Versioned preference store, consistent enforcement, accessible UI, locale resources, and privacy controls.
**Typical security/privacy considerations:** Secure defaults, explicit consent, data minimization, and server-side enforcement of privacy choices.
**Common dependencies/limitations:** Translation/accessibility workflows and product-wide policy consistency.

#### Q01 — Privacy settings center

- **Description and user purpose:** A user discovers and controls account/content/message privacy from one authoritative center.
- **Main workflow and roles:** Open settings → review recommendations → change policy → persist → enforce everywhere. Roles: User.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Versioned preference store, consistent enforcement, accessible UI, locale resources, and privacy controls.
- **Security/privacy considerations:** Secure defaults, explicit consent, data minimization, and server-side enforcement of privacy choices.
- **Dependencies and availability limitations:** Translation/accessibility workflows and product-wide policy consistency. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/account-and-privacy/account-privacy-settings](https://support.tiktok.com/en/account-and-privacy/account-privacy-settings)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### Q02 — Direct-message privacy

- **Description and user purpose:** A user controls who can send direct messages.
- **Main workflow and roles:** Choose everyone/followers/no_one → persist → enforce at conversation creation and send. Roles: Recipient; sender.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Versioned preference store, consistent enforcement, accessible UI, locale resources, and privacy controls.
- **Security/privacy considerations:** Secure defaults, explicit consent, data minimization, and server-side enforcement of privacy choices.
- **Dependencies and availability limitations:** Translation/accessibility workflows and product-wide policy consistency. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/messaging-and-notifications/direct-message-settings](https://support.tiktok.com/en/using-tiktok/messaging-and-notifications/direct-message-settings)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### Q03 — Comment privacy and permissions

- **Description and user purpose:** A user controls who can comment and how comments are filtered.
- **Main workflow and roles:** Set policy → persist → enforce comment create/read → filter/moderate. Roles: Creator; commenter.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Versioned preference store, consistent enforcement, accessible UI, locale resources, and privacy controls.
- **Security/privacy considerations:** Secure defaults, explicit consent, data minimization, and server-side enforcement of privacy choices.
- **Dependencies and availability limitations:** Translation/accessibility workflows and product-wide policy consistency. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/account-and-privacy/account-privacy-settings](https://support.tiktok.com/en/account-and-privacy/account-privacy-settings)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### Q04 — Duet and Stitch privacy

- **Description and user purpose:** A user controls who can Duet or Stitch their content.
- **Main workflow and roles:** Set permission → persist → enforce on remix request → display allowed options. Roles: Owner; remixer.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Versioned preference store, consistent enforcement, accessible UI, locale resources, and privacy controls.
- **Security/privacy considerations:** Secure defaults, explicit consent, data minimization, and server-side enforcement of privacy choices.
- **Dependencies and availability limitations:** Translation/accessibility workflows and product-wide policy consistency. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/account-and-privacy/account-privacy-settings/duets](https://support.tiktok.com/en/account-and-privacy/account-privacy-settings/duets)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### Q05 — Download and original-sound permissions

- **Description and user purpose:** A user controls post downloads and whether others can reuse the original sound.
- **Main workflow and roles:** Set permission → persist → enforce download/reuse → expose allowed actions. Roles: Owner; viewer.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Versioned preference store, consistent enforcement, accessible UI, locale resources, and privacy controls.
- **Security/privacy considerations:** Secure defaults, explicit consent, data minimization, and server-side enforcement of privacy choices.
- **Dependencies and availability limitations:** Translation/accessibility workflows and product-wide policy consistency. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/account-and-privacy/account-privacy-settings](https://support.tiktok.com/en/account-and-privacy/account-privacy-settings)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### Q06 — Suggested-account and contact privacy controls

- **Description and user purpose:** A user controls discoverability/suggestions and contact-based discovery.
- **Main workflow and roles:** Set visibility/contact consent → persist → apply to candidate generation → revoke/delete. Roles: User; suggested account.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; PERMISSION_DEPENDENT**.
- **Backend/data/realtime requirements:** Versioned preference store, consistent enforcement, accessible UI, locale resources, and privacy controls.
- **Security/privacy considerations:** Secure defaults, explicit consent, data minimization, and server-side enforcement of privacy choices.
- **Dependencies and availability limitations:** Translation/accessibility workflows and product-wide policy consistency. Feature qualifier: GLOBAL; PERMISSION_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/exploring-videos/friends-tab](https://support.tiktok.com/en/using-tiktok/exploring-videos/friends-tab)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### Q07 — Activity status privacy

- **Description and user purpose:** A user enables/disables activity status and controls who sees it.
- **Main workflow and roles:** Set activity preference → persist → enforce presence projection → expire status. Roles: User; viewer.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Versioned preference store, consistent enforcement, accessible UI, locale resources, and privacy controls.
- **Security/privacy considerations:** Secure defaults, explicit consent, data minimization, and server-side enforcement of privacy choices.
- **Dependencies and availability limitations:** Translation/accessibility workflows and product-wide policy consistency. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/account-and-privacy/account-privacy-settings/activity-status-on-tiktok](https://support.tiktok.com/en/account-and-privacy/account-privacy-settings/activity-status-on-tiktok)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

#### Q08 — Language and localization

- **Description and user purpose:** A user selects app language and sees localized UI/content metadata.
- **Main workflow and roles:** Choose language → load locale resources → format dates/numbers → persist preference. Roles: User.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; LANGUAGE_DEPENDENT**.
- **Backend/data/realtime requirements:** Versioned preference store, consistent enforcement, accessible UI, locale resources, and privacy controls.
- **Security/privacy considerations:** Secure defaults, explicit consent, data minimization, and server-side enforcement of privacy choices.
- **Dependencies and availability limitations:** Translation/accessibility workflows and product-wide policy consistency. Feature qualifier: GLOBAL; LANGUAGE_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content](https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### Q09 — Auto-generated and editable captions

- **Description and user purpose:** Eligible videos receive speech-recognition captions that creators can edit/remove.
- **Main workflow and roles:** Select video language → transcribe → generate timed captions → edit → display. Roles: Creator; viewer.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL; LANGUAGE_DEPENDENT**.
- **Backend/data/realtime requirements:** Versioned preference store, consistent enforcement, accessible UI, locale resources, and privacy controls.
- **Security/privacy considerations:** Secure defaults, explicit consent, data minimization, and server-side enforcement of privacy choices.
- **Dependencies and availability limitations:** Translation/accessibility workflows and product-wide policy consistency. Feature qualifier: GLOBAL; LANGUAGE_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/accessibility](https://support.tiktok.com/en/using-tiktok/creating-videos/accessibility)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### Q10 — Photo alternative text

- **Description and user purpose:** A creator adds up to the platform-defined alt-text description to each photo for screen readers.
- **Main workflow and roles:** Upload photo → add alt text → persist per image → expose to assistive technology. Roles: Creator; viewer using screen reader.
- **Mobile/web availability:** Mobile; web varies. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Versioned preference store, consistent enforcement, accessible UI, locale resources, and privacy controls.
- **Security/privacy considerations:** Secure defaults, explicit consent, data minimization, and server-side enforcement of privacy choices.
- **Dependencies and availability limitations:** Translation/accessibility workflows and product-wide policy consistency. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/accessibility](https://support.tiktok.com/en/using-tiktok/creating-videos/accessibility)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### Q11 — Photosensitivity warnings and text-to-speech

- **Description and user purpose:** TikTok warns about photosensitive effects and can read on-video text aloud.
- **Main workflow and roles:** Detect/flag effect → show warning/opt-out → render TTS for text. Roles: Creator; viewer.
- **Mobile/web availability:** Mobile; web varies. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Versioned preference store, consistent enforcement, accessible UI, locale resources, and privacy controls.
- **Security/privacy considerations:** Secure defaults, explicit consent, data minimization, and server-side enforcement of privacy choices.
- **Dependencies and availability limitations:** Translation/accessibility workflows and product-wide policy consistency. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/accessibility](https://support.tiktok.com/en/using-tiktok/creating-videos/accessibility)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### Q12 — Appearance and dark mode

- **Description and user purpose:** A user chooses appearance/theme and the preference persists across sessions/devices as supported.
- **Main workflow and roles:** Open appearance → select theme → persist → apply design tokens → reload. Roles: User.
- **Mobile/web availability:** Mobile; web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Versioned preference store, consistent enforcement, accessible UI, locale resources, and privacy controls.
- **Security/privacy considerations:** Secure defaults, explicit consent, data minimization, and server-side enforcement of privacy choices.
- **Dependencies and availability limitations:** Translation/accessibility workflows and product-wide policy consistency. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/account-and-privacy/account-privacy-settings](https://support.tiktok.com/en/account-and-privacy/account-privacy-settings)
- **Evidence basis:** Official TikTok page/search result; article text not fully rendered where noted.
- **Research date:** 2026-11-27

### Web and mobile (5)

**Category purpose:** Deliver the product across devices and surfaces.
**Typical backend/data/realtime requirements:** Responsive clients, platform-specific builds, upload/playback support, and release pipelines.
**Typical security/privacy considerations:** Secure storage, certificate/platform controls, permission minimization, and update governance.
**Common dependencies/limitations:** Web/native toolchains, app-store approval, and device testing.

#### W01 — Responsive user web application

- **Description and user purpose:** TikTok provides a browser experience for discovery, playback, profiles, and account functions.
- **Main workflow and roles:** Open web URL → responsive layout → authenticate as needed → browse/play/manage. Roles: Viewer; user; creator.
- **Mobile/web availability:** Web. TikTok availability: **GLOBAL**.
- **Backend/data/realtime requirements:** Responsive clients, platform-specific builds, upload/playback support, and release pipelines.
- **Security/privacy considerations:** Secure storage, certificate/platform controls, permission minimization, and update governance.
- **Dependencies and availability limitations:** Web/native toolchains, app-store approval, and device testing. Feature qualifier: GLOBAL.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### W02 — Web content upload and Studio

- **Description and user purpose:** Creators use browser Studio/upload for supported content and analytics tasks.
- **Main workflow and roles:** Open web Studio → upload/edit/manage → view analytics where supported. Roles: Creator.
- **Mobile/web availability:** Web. TikTok availability: **GLOBAL; AVAILABILITY_VARIES**.
- **Backend/data/realtime requirements:** Responsive clients, platform-specific builds, upload/playback support, and release pipelines.
- **Security/privacy considerations:** Secure storage, certificate/platform controls, permission minimization, and update governance.
- **Dependencies and availability limitations:** Web/native toolchains, app-store approval, and device testing. Feature qualifier: GLOBAL; AVAILABILITY_VARIES.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### W03 — Native Android application

- **Description and user purpose:** TikTok offers a native Android app with device permissions and platform integrations.
- **Main workflow and roles:** Install → authenticate → use camera/feed/messages/LIVE → receive push. Roles: User; creator.
- **Mobile/web availability:** Android. TikTok availability: **GLOBAL; DEVICE_DEPENDENT**.
- **Backend/data/realtime requirements:** Responsive clients, platform-specific builds, upload/playback support, and release pipelines.
- **Security/privacy considerations:** Secure storage, certificate/platform controls, permission minimization, and update governance.
- **Dependencies and availability limitations:** Web/native toolchains, app-store approval, and device testing. Feature qualifier: GLOBAL; DEVICE_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### W04 — Native iOS application

- **Description and user purpose:** TikTok offers a native iOS app subject to device and regional availability.
- **Main workflow and roles:** Install → authenticate → use camera/feed/messages/LIVE → receive push. Roles: User; creator.
- **Mobile/web availability:** iOS. TikTok availability: **GLOBAL; DEVICE_DEPENDENT; REGION_DEPENDENT**.
- **Backend/data/realtime requirements:** Responsive clients, platform-specific builds, upload/playback support, and release pipelines.
- **Security/privacy considerations:** Secure storage, certificate/platform controls, permission minimization, and update governance.
- **Dependencies and availability limitations:** Web/native toolchains, app-store approval, and device testing. Feature qualifier: GLOBAL; DEVICE_DEPENDENT; REGION_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

#### W05 — TikTok Studio mobile application

- **Description and user purpose:** TikTok provides a separate Studio app for a more comprehensive creator experience.
- **Main workflow and roles:** Install Studio app → authenticate → manage content/analytics/monetization. Roles: Creator.
- **Mobile/web availability:** Mobile app. TikTok availability: **LIMITED_RELEASE; DEVICE_DEPENDENT**.
- **Backend/data/realtime requirements:** Responsive clients, platform-specific builds, upload/playback support, and release pipelines.
- **Security/privacy considerations:** Secure storage, certificate/platform controls, permission minimization, and update governance.
- **Dependencies and availability limitations:** Web/native toolchains, app-store approval, and device testing. Feature qualifier: LIMITED_RELEASE; DEVICE_DEPENDENT.
- **Official reference:** [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok)
- **Evidence basis:** Rendered official article in TikTok Support browser DOM.
- **Research date:** 2026-11-27

## 4. Proposed TikNP Extensions and Operational Controls (Not TikTok Parity)

These entries are audit requirements, not claims about TikTok. They are excluded from the 158-feature parity baseline and included in the 173-row implementation audit total.

### NP-LIVE-01 — One host plus 15 guest capacity

- **Classification:** PROPOSED_TIKNP_REQUIREMENT; TIKTOK_LIMIT_UNVERIFIED.
- **Purpose:** Proposed TikNP architecture requirement; not presented as verified TikTok public behavior.
- **Workflow and roles:** Design → implement → load/security/E2E verification before release. Roles: Host; up to 15 guests; audience viewers; platform.
- **Surfaces:** Web/mobile clients; MediaMTX/SFU.
- **Evidence basis:** User-specified audit requirement; no official TikTok source establishes a fixed 16-person limit.
- **TikNP status:** PARTIAL.
- **Research/audit date:** 2026-11-27

### NP-LIVE-02 — Layouts for 2, 4, 6, 9, and 16 participants

- **Classification:** PROPOSED_TIKNP_REQUIREMENT; TIKTOK_LIMIT_UNVERIFIED.
- **Purpose:** Proposed TikNP architecture requirement; not presented as verified TikTok public behavior.
- **Workflow and roles:** Design → implement → load/security/E2E verification before release. Roles: Host; up to 15 guests; audience viewers; platform.
- **Surfaces:** Web/mobile clients; MediaMTX/SFU.
- **Evidence basis:** User-specified audit requirement; no official TikTok source establishes a fixed 16-person limit.
- **TikNP status:** FRONTEND_ONLY.
- **Research/audit date:** 2026-11-27

### NP-LIVE-03 — Audience viewers separated from media participants

- **Classification:** PROPOSED_TIKNP_REQUIREMENT; TIKTOK_LIMIT_UNVERIFIED.
- **Purpose:** Proposed TikNP architecture requirement; not presented as verified TikTok public behavior.
- **Workflow and roles:** Design → implement → load/security/E2E verification before release. Roles: Host; up to 15 guests; audience viewers; platform.
- **Surfaces:** Web/mobile clients; MediaMTX/SFU.
- **Evidence basis:** User-specified audit requirement; no official TikTok source establishes a fixed 16-person limit.
- **TikNP status:** PARTIAL.
- **Research/audit date:** 2026-11-27

### NP-LIVE-04 — Guest invitation, acceptance, and consent

- **Classification:** PROPOSED_TIKNP_REQUIREMENT; TIKTOK_LIMIT_UNVERIFIED.
- **Purpose:** Proposed TikNP architecture requirement; not presented as verified TikTok public behavior.
- **Workflow and roles:** Design → implement → load/security/E2E verification before release. Roles: Host; up to 15 guests; audience viewers; platform.
- **Surfaces:** Web/mobile clients; MediaMTX/SFU.
- **Evidence basis:** User-specified audit requirement; no official TikTok source establishes a fixed 16-person limit.
- **TikNP status:** PARTIAL.
- **Research/audit date:** 2026-11-27

### NP-LIVE-05 — Guest publish/subscribe topology

- **Classification:** PROPOSED_TIKNP_REQUIREMENT; TIKTOK_LIMIT_UNVERIFIED.
- **Purpose:** Proposed TikNP architecture requirement; not presented as verified TikTok public behavior.
- **Workflow and roles:** Design → implement → load/security/E2E verification before release. Roles: Host; up to 15 guests; audience viewers; platform.
- **Surfaces:** Web/mobile clients; MediaMTX/SFU.
- **Evidence basis:** User-specified audit requirement; no official TikTok source establishes a fixed 16-person limit.
- **TikNP status:** NOT_IMPLEMENTED.
- **Research/audit date:** 2026-11-27

### NP-LIVE-06 — Simulcast or SVC layer selection

- **Classification:** PROPOSED_TIKNP_REQUIREMENT; TIKTOK_LIMIT_UNVERIFIED.
- **Purpose:** Proposed TikNP architecture requirement; not presented as verified TikTok public behavior.
- **Workflow and roles:** Design → implement → load/security/E2E verification before release. Roles: Host; up to 15 guests; audience viewers; platform.
- **Surfaces:** Web/mobile clients; MediaMTX/SFU.
- **Evidence basis:** User-specified audit requirement; no official TikTok source establishes a fixed 16-person limit.
- **TikNP status:** NOT_IMPLEMENTED.
- **Research/audit date:** 2026-11-27

### NP-LIVE-07 — Adaptive subscriber quality and backpressure

- **Classification:** PROPOSED_TIKNP_REQUIREMENT; TIKTOK_LIMIT_UNVERIFIED.
- **Purpose:** Proposed TikNP architecture requirement; not presented as verified TikTok public behavior.
- **Workflow and roles:** Design → implement → load/security/E2E verification before release. Roles: Host; up to 15 guests; audience viewers; platform.
- **Surfaces:** Web/mobile clients; MediaMTX/SFU.
- **Evidence basis:** User-specified audit requirement; no official TikTok source establishes a fixed 16-person limit.
- **TikNP status:** NOT_IMPLEMENTED.
- **Research/audit date:** 2026-11-27

### NP-LIVE-08 — Production TURN and ICE restart

- **Classification:** PROPOSED_TIKNP_REQUIREMENT; TIKTOK_LIMIT_UNVERIFIED.
- **Purpose:** Proposed TikNP architecture requirement; not presented as verified TikTok public behavior.
- **Workflow and roles:** Design → implement → load/security/E2E verification before release. Roles: Host; up to 15 guests; audience viewers; platform.
- **Surfaces:** Web/mobile clients; MediaMTX/SFU.
- **Evidence basis:** User-specified audit requirement; no official TikTok source establishes a fixed 16-person limit.
- **TikNP status:** PARTIAL.
- **Research/audit date:** 2026-11-27

### NP-LIVE-09 — Participant snapshots and stale-event handling

- **Classification:** PROPOSED_TIKNP_REQUIREMENT; TIKTOK_LIMIT_UNVERIFIED.
- **Purpose:** Proposed TikNP architecture requirement; not presented as verified TikTok public behavior.
- **Workflow and roles:** Design → implement → load/security/E2E verification before release. Roles: Host; up to 15 guests; audience viewers; platform.
- **Surfaces:** Web/mobile clients; MediaMTX/SFU.
- **Evidence basis:** User-specified audit requirement; no official TikTok source establishes a fixed 16-person limit.
- **TikNP status:** PARTIAL.
- **Research/audit date:** 2026-11-27

### NP-OPS-01 — Database migration integrity

- **Classification:** TIKNP_OPERATIONAL_CONTROL; NOT_A_TIKTOK_PUBLIC_FEATURE.
- **Purpose:** Production-readiness control required for TikNP; not claimed as TikTok public feature parity.
- **Workflow and roles:** Measure → harden → verify → monitor. Roles: Platform; operations; security.
- **Surfaces:** Backend; infrastructure; staff tools.
- **Evidence basis:** Repository audit requirement.
- **TikNP status:** PARTIAL.
- **Research/audit date:** 2026-11-27

### NP-OPS-02 — Secret and configuration fail-closed policy

- **Classification:** TIKNP_OPERATIONAL_CONTROL; NOT_A_TIKTOK_PUBLIC_FEATURE.
- **Purpose:** Production-readiness control required for TikNP; not claimed as TikTok public feature parity.
- **Workflow and roles:** Measure → harden → verify → monitor. Roles: Platform; operations; security.
- **Surfaces:** Backend; infrastructure; staff tools.
- **Evidence basis:** Repository audit requirement.
- **TikNP status:** PARTIAL.
- **Research/audit date:** 2026-11-27

### NP-OPS-03 — Media processing and storage safety

- **Classification:** TIKNP_OPERATIONAL_CONTROL; NOT_A_TIKTOK_PUBLIC_FEATURE.
- **Purpose:** Production-readiness control required for TikNP; not claimed as TikTok public feature parity.
- **Workflow and roles:** Measure → harden → verify → monitor. Roles: Platform; operations; security.
- **Surfaces:** Backend; infrastructure; staff tools.
- **Evidence basis:** Repository audit requirement.
- **TikNP status:** PARTIAL.
- **Research/audit date:** 2026-11-27

### NP-OPS-04 — Observability and alerting

- **Classification:** TIKNP_OPERATIONAL_CONTROL; NOT_A_TIKTOK_PUBLIC_FEATURE.
- **Purpose:** Production-readiness control required for TikNP; not claimed as TikTok public feature parity.
- **Workflow and roles:** Measure → harden → verify → monitor. Roles: Platform; operations; security.
- **Surfaces:** Backend; infrastructure; staff tools.
- **Evidence basis:** Repository audit requirement.
- **TikNP status:** NOT_IMPLEMENTED.
- **Research/audit date:** 2026-11-27

### NP-OPS-05 — Backup, restore, and disaster recovery

- **Classification:** TIKNP_OPERATIONAL_CONTROL; NOT_A_TIKTOK_PUBLIC_FEATURE.
- **Purpose:** Production-readiness control required for TikNP; not claimed as TikTok public feature parity.
- **Workflow and roles:** Measure → harden → verify → monitor. Roles: Platform; operations; security.
- **Surfaces:** Backend; infrastructure; staff tools.
- **Evidence basis:** Repository audit requirement.
- **TikNP status:** NOT_VERIFIED.
- **Research/audit date:** 2026-11-27

### NP-OPS-06 — CI, release gating, and test coverage

- **Classification:** TIKNP_OPERATIONAL_CONTROL; NOT_A_TIKTOK_PUBLIC_FEATURE.
- **Purpose:** Production-readiness control required for TikNP; not claimed as TikTok public feature parity.
- **Workflow and roles:** Measure → harden → verify → monitor. Roles: Platform; operations; security.
- **Surfaces:** Backend; infrastructure; staff tools.
- **Evidence basis:** Repository audit requirement.
- **TikNP status:** PARTIAL.
- **Research/audit date:** 2026-11-27

## 5. Official Source Register

| Source | URL | Use |
|---|---|---|
| account_safety | [https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety](https://support.tiktok.com/en/safety-hc/account-and-user-safety/account-safety) | 2SV, passkeys, trusted devices, recovery, appeals, security checkup |
| studio | [https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok](https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok) | Studio, upload limits, comments, analytics, monetization, ad/sound settings |
| recommend | [https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content](https://support.tiktok.com/en/using-tiktok/exploring-videos/how-tiktok-recommends-content) | For You/Following/Friends/LIVE ranking, search, notifications, safety filtering |
| multiguest | [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/tiktok-live-multi-guest](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/tiktok-live-multi-guest) | Guest lifecycle, permissions, layouts, availability caveat |
| match | [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/live-match](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/live-match) | Solo/team LIVE Match and scoring rules |
| live_gifts | [https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/live-gifts-on-tiktok](https://support.tiktok.com/en/live-gifts-wallet/tiktok-live/live-gifts-on-tiktok) | Diamonds, eligibility, public-interest restrictions |
| accessibility | [https://support.tiktok.com/en/using-tiktok/creating-videos/accessibility](https://support.tiktok.com/en/using-tiktok/creating-videos/accessibility) | Alt text, auto/creator captions, photosensitivity, text-to-speech |
| privacy | [https://support.tiktok.com/en/account-and-privacy/account-privacy-settings](https://support.tiktok.com/en/account-and-privacy/account-privacy-settings) | Privacy controls and account visibility |
| dm | [https://support.tiktok.com/en/using-tiktok/messaging-and-notifications/direct-message-settings](https://support.tiktok.com/en/using-tiktok/messaging-and-notifications/direct-message-settings) | Direct-message permissions |
| search | [https://support.tiktok.com/en/using-tiktok/exploring-videos/discover-and-search](https://support.tiktok.com/en/using-tiktok/exploring-videos/discover-and-search) | Search/discovery/hashtags/creators |
| sounds | [https://support.tiktok.com/en/using-tiktok/creating-videos/sounds](https://support.tiktok.com/en/using-tiktok/creating-videos/sounds) | Sound attachment and commercial/non-commercial distinction |
| commercial_music | [https://support.tiktok.com/en/business-and-creator/creator-and-business-accounts/commercial-use-of-music-on-tiktok](https://support.tiktok.com/en/business-and-creator/creator-and-business-accounts/commercial-use-of-music-on-tiktok) | Commercial Music Library constraints |
| ads | [https://ads.tiktok.com/business/en-US](https://ads.tiktok.com/business/en-US) | Ads Manager workflow |
| ad_targeting | [https://ads.tiktok.com/resources/help/article/ad-targeting](https://ads.tiktok.com/resources/help/article/ad-targeting) | Ad targeting dimensions |
| shop | [https://seller.tiktok.com/](https://seller.tiktok.com/) | Seller Center / commerce |
| affiliate | [https://business.tiktokshop.com/us/affiliate](https://business.tiktokshop.com/us/affiliate) | Affiliate marketplace |
| tiktok_one | [https://support.tiktok.com/en/business-and-creator/tiktok-one](https://support.tiktok.com/en/business-and-creator/tiktok-one) | Current creator-brand collaboration platform |
| marketplace | [https://creatormarketplace.tiktok.com/contact](https://creatormarketplace.tiktok.com/contact) | Legacy Creator Marketplace migration notice |

## 6. Catalog Reconciliation

- Verified/current-or-historical TikTok reference features: **158**.
- Proposed TikNP LIVE extensions: **9**.
- TikNP operational controls: **6**.
- Total implementation-audit entries: **173**.
- Canonical IDs are identical in this catalog, the feature matrix, and the executive status index.
