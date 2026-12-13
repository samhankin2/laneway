# laneway

Sam and Chloe's Melbourne list: food, activities and events to try, the
closest untried ones to wherever we're house-sitting, our own calendar of
sits and plans, ideas from Instagram and Gmail, and a link to the meal plan.

This repo is the **frontend only**. The backend is HealthLog's server
(`../healthlog`): the `/api/laneway/*` routes and the `lw_*` tables live
there, documented in HealthLog's `SPEC.md` (§4 "Laneway tables", §6 "Laneway").

- Svelte 5 + Vite + TypeScript, plain (not SvelteKit), hash routing
- Hosted on GitHub Pages at `<user>.github.io/laneway`, the same origin as
  HealthLog and mealplan, so CORS needs no change and the sign-in is shared
- Sign in with a HealthLog account. Laneway belongs to the meal planner's
  household: the two linked partners share one list, one calendar
- Design: the "Original" page of the mock-up (see `DESIGN.md`)

## Screens

| Tab | What it does |
| --- | --- |
| Nearby | Where we are (today's sit, a sit picked by hand, or the phone's location), the closest untried places, Pick for us, the next free day between sits, Swipe to decide, Date night builder, coming up, deals tonight, new ideas |
| Our list | Food, activities, events; To try / Both keen / Tried; closest first. Tap one: tried, directions, rate, who's keen, add to our calendar, cook it at home, deals, edit |
| Calendar | Our sits (coloured bands) and plans, free days between sits with suggestions, add a plan or a sit. Kept apart from Google Calendar |
| Deals | Deals on places on our list, tonight's, and new ones from Gmail or Instagram |
| Ideas | Instagram: accounts we follow, ideas waiting for Save. Gmail: bookings, tickets, newsletters and offers Claude found, each to add or ignore |
| Meals | HealthLog's meal plan for the week: a dinner out on our calendar shows as eating out (never over a planned meal without asking), and the want-to-make list |

## Where ideas come from

Instagram and Gmail have no API that lets a small server read a feed you
follow or an inbox, so finds arrive three ways:

- **Share sheet**: on Android, install Laneway (browser menu, Install app),
  then Share on an Instagram post, Laneway. On iPhone, copy the post link,
  then Ideas, Share from Instagram, Paste the link.
- **Paste a link** in + (Instagram post or Google Maps link). A Maps link
  fills in the name, address and location.
- **Claude**: with the HealthLog connector (and Gmail) connected, ask Claude
  to look through your Gmail or the accounts you follow. It uses
  `laneway_add_idea`; nothing goes on the list until one of you taps Save.

## Develop

```bash
# terminal 1: the API (HealthLog)
cd ../healthlog && node server/index.js         # http://127.0.0.1:8787

# terminal 2: this app
npm install
npm run dev                                     # http://localhost:5176, /api proxied to :8787
```

`npm run build` runs `svelte-check` and writes `dist/`.

`node qa/browser-test.mjs` (after a build) seeds two linked accounts and
drives every screen in headless Edge at phone size; `SHOT_DIR=qa/shots`
saves screenshots, `EDGE_PATH` points it at another Chromium.

## Deploy

Push to `main`. `.github/workflows/pages.yml` builds and publishes to Pages and
writes `dist/api-config.js` from the repository variable `API_BASE_URL` (the
HealthLog API origin). One-time setup: create the repo, set that variable, and
choose "GitHub Actions" as the Pages source.
