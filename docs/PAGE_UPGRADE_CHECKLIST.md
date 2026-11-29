# Page Upgrade Checklist — Golden Theme

Each page should follow [THEME_UPGRADE_GUIDE.md](./THEME_UPGRADE_GUIDE.md).

## Priority pages
- [ ] Auth (login/signup) — AuthCard, AuthLayout
- [ ] Shell sidebar — collapsed/expanded states
- [ ] Feed, Explore, Search
- [ ] Profile, EditProfile
- [ ] Messages, Notifications
- [ ] Wallet, PaymentHistory, TransactionHistory
- [ ] Upload, Studio, VideoDetail
- [ ] Settings, AppearanceSettings

## Admin/ops pages
- [ ] Admin* (all admin centers)
- [ ] CRMCenter, FinanceCenter, SecurityCenter, etc.

## Per-page steps
1. Replace hardcoded colors with `var(--ds-*)` tokens.
2. Apply premium card/button/input patterns.
3. Verify select/option visibility.
4. Test in light/dark/golden themes.
5. Check mobile + collapsed sidebar.

## Done
- Default theme set to golden (pink).
- Global select/option color rule added.
- Sidebar token-driven (auto adapts).
- UI components token-driven.
