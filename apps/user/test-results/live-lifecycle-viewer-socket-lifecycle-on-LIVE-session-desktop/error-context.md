# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: live-lifecycle.spec.ts >> viewer socket lifecycle on LIVE session
- Location: e2e\live-lifecycle.spec.ts:12:1

# Error details

```
Test timeout of 150000ms exceeded.
```

# Page snapshot

```yaml
- generic [ref=e2]:
  - generic [aria-hidden]:
    - generic:
      - generic: ✦
      - generic: ✦
  - generic [ref=e4]:
    - complementary [ref=e5]:
      - generic [ref=e6]:
        - generic [ref=e7]:
          - link "TikNP home" [ref=e8] [cursor=pointer]:
            - /url: /
            - generic [ref=e9]: TikNP
            - generic [ref=e17]: TikNP
          - button "Collapse sidebar" [ref=e18]
        - textbox "Search TikNP" [ref=e23]
        - generic [ref=e24]:
          - generic [ref=e25]: Join TikNP to personalize your feed
          - generic [ref=e26]:
            - button "Log in" [ref=e27]
            - button "Sign up" [ref=e28]
        - navigation "Primary" [ref=e29]:
          - generic [ref=e30]:
            - link "For You" [ref=e31] [cursor=pointer]:
              - /url: /
            - link "Explore" [ref=e38] [cursor=pointer]:
              - /url: /explore
            - link "Following" [ref=e44] [cursor=pointer]:
              - /url: /following
            - link "LIVE" [ref=e50] [cursor=pointer]:
              - /url: /live
            - link "Messages" [ref=e59] [cursor=pointer]:
              - /url: /inbox
            - link "Activity" [ref=e64] [cursor=pointer]:
              - /url: /notifications
            - link "Upload" [ref=e70] [cursor=pointer]:
              - /url: /upload
            - link "Profile" [ref=e74] [cursor=pointer]:
              - /url: /profile
            - link "Wallet" [ref=e80] [cursor=pointer]:
              - /url: /wallet
            - link "Studio" [ref=e86] [cursor=pointer]:
              - /url: /studio
          - button "More" [ref=e94]
        - generic [ref=e103]:
          - generic [ref=e104]: Following accounts
          - generic [ref=e105]: Log in to see accounts you follow.
        - generic [ref=e106]:
          - generic "Quick actions" [ref=e107]:
            - link "Get Coins" [ref=e108] [cursor=pointer]:
              - /url: /wallet/recharge
            - button "Get App" [ref=e116]
          - button "Log in" [ref=e124]:
            - generic "Guest" [ref=e126]: G
            - generic [ref=e127]:
              - generic [ref=e128]: Guest
              - generic [ref=e129]: Sign in to personalize
    - main [ref=e131]:
      - generic [ref=e135]:
        - heading "No videos available" [level=3] [ref=e140]
        - paragraph [ref=e141]: Could not load the feed.
        - button "Refresh" [ref=e143]
```