# Page Specifications

Route-group specifications for `apps/user`. Each file documents layout, data source and states for the routes in its group.

| File | Routes covered |
|---|---|
| [auth.md](auth.md) | `/auth` (login, signup, forgot, reset) |
| [feed-social.md](feed-social.md) | `/`, `/following`, `/explore`, `/search`, `/hashtag/:tag`, `/profile*`, `/followers`, `/post/:id`, `/watch/:id`, `/saved`, `/notifications`, `/inbox*` |
| [live.md](live.md) | `/live`, `/live/studio`, `/live/:id` |
| [wallet.md](wallet.md) | `/wallet*`, `/gifts`, `/earnings*` |
| [creator.md](creator.md) | `/upload`, `/upload/edit`, `/studio`, `/studio/analytics` |
| [settings.md](settings.md) | `/settings*`, `/help` |
| [admin-centres.md](admin-centres.md) | `/admin/*` inside the user app |

## Data-source legend

Every page is labelled with one of:

| Label | Meaning |
|---|---|
| **Live** | Calls the real backend through `services/api.ts` or a domain service module |
| **Partial** | Some sections live, others static or demo-imported |
| **Demo** | Reads only from `src/data/demo` — no network calls |
| **Static** | Renders fixed copy or placeholders; no data layer |

> The same rules apply as everywhere in this directory: a page is only labelled **Live** where a call site was verified in source.

## Writing a new page spec

Follow the shape used in `auth.md`: **Route → Source → Data → Layout → States → Accessibility → Known gaps**. Do not describe intentions as if they were implemented, and do not list a state as supported unless you can point at the code that renders it.
