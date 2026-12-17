# 🎁 Secret Santa

**Make this Christmas a little more magical.** Forget paper chits. Type in your team's names and draw them with a magical shaking gift box or a spinning wheel. Send private reveal links to remote teammates, and browse gift ideas by budget.

Free, open source, no sign-up, no backend. Everything runs in the browser.

**Live demo:** `https://<your-username>.github.io/secret-santa/` (after you deploy, see below)

---

## Features

- **Dead simple setup.** The site opens straight onto the setup screen, built for phones first. Give your team a name, type in everyone's names (or paste a whole list), and you're ready. Duplicate names are caught, and you need at least 3 people.
- **The name-drawing ceremony.** Pass the device around. Each person taps their name, then:
  - **Gift box mode:** the box shakes harder and harder, names flick past like stirred chits, a 3-2-1 countdown builds, the lid pops off, and their match rises out in a burst of confetti.
  - **Wheel mode:** a countdown, then a prize wheel spins, ticks and slows down to land on the match.
  - Then "Got it! Hide & pass it on" clears the screen for the next person.
- **Private reveal links** (optional, for remote teams). One encrypted link per person, holding only their own match. Copy it, send it on WhatsApp, use the phone's share sheet, or export everything as CSV or text. Opening a link shows a wrapped gift; **Unwrap your surprise** reveals the name.
- **Gift ideas tab.** A separate page, not tied to the draw: pick a budget (Under ₹500 up to ₹2,000) and browse about 70 curated ideas, filter by category, and save favourites. Prices are marked as indicative.
- **Santa Me: stickers and a Christmas photoshoot.** Take a selfie with the in-app camera (the preview shows the whole picture) or upload one. A Santa hat is placed on your head automatically; drag, pinch or use the sliders to perfect it. You then get **6 big-head Santa stickers** (your real head on a cartoon Santa: waving, holding a gift, cocoa break, with a reindeer, holiday dress, candy cane) as transparent PNGs with a white die-cut border, plus a sticker sheet, and **7 portraits** (Santa Studio, Magazine Cover, Snowy Night, Vintage Card, Black & Gold, Snow Globe, Pop Art). Swipe or tap the strip to browse, then save or share. Face finding and the cut-out (MediaPipe) and all the drawing happen on the device; the photo is never uploaded.
- **Saved in your browser.** Close the tab and come back later to resume. "Start over" empties the bowl.
- **Sound.** Synthesized sound effects (wheel ticks, box rattle, lid pop, reveal chime) and optional background music, all generated with the Web Audio API, so there are no audio files. You can mute either.
- **Accessibility.** Follows `prefers-reduced-motion`, with an in-app animation toggle as well. Also keyboard focus styles, ARIA labels, live regions and good colour contrast.
- **Responsive** from small phones to desktops.

## How the draw works

The assignment is **computed before any animation starts**. The gift box and the wheel only *reveal* that pre-computed match. They never decide it.

An assignment is a perfect matching in the bipartite graph *giver → allowed recipient*, where "allowed" means not yourself. (The algorithm also supports exclusion rules such as "couples can't draw each other"; the UI doesn't expose them to keep things simple, but they're tested.) [`src/utils/santaAlgorithm.js`](src/utils/santaAlgorithm.js) solves it in two bounded phases:

1. **Rejection sampling, capped at 200 attempts.** A uniformly random permutation is a valid derangement with probability ≈ 1/e, so with no or mild exclusions this almost always succeeds within a few tries and gives a *uniformly random* valid assignment.
2. **Randomized augmenting-path matching (Kuhn's algorithm with shuffled orders).** If sampling runs out because exclusion rules are very strict, this exact algorithm finds a valid assignment whenever one exists and proves it impossible otherwise.

There are no unbounded shuffle loops anywhere.

### Tests

```bash
npm test
```

The test suite (Vitest) covers:

- 3, 5, 10 and 50 participants (hundreds of seeded runs each)
- no self-assignment, no duplicate recipients, everyone gives and receives exactly once
- uniformity: all 9 derangements of 4 people appear with roughly equal frequency
- one-way and mutual (couple) exclusions
- a forced single valid assignment, and a heavily constrained 50-person draw that needs the matching fallback
- impossible cases: fewer than 3 people, someone who can draw nobody, someone nobody can draw, Hall's-condition failures, a 3-person group with a couple
- reveal-link encryption round-trip, tamper detection and no plaintext names in tokens
- the gift filter
- Santa Me geometry (eye frame, photo placement, hat placement and its inverse, fallbacks)

## Privacy, and its honest limits

This is a frontend-only app with no server, so here is exactly what it does:

- **The draw happens in the browser of whoever set it up** and is saved in that browser's `localStorage`. It never leaves the device unless you share links.
- **Each reveal link contains only one person's match.** It is AES-GCM encrypted with the Web Crypto API under a fresh random 256-bit key, and that key is inside the same link after the `#`. The part after `#` is never sent to the web server (GitHub Pages).
- **What encryption protects against:** names being visible at a glance in the URL, in chat link previews or in server logs, and links being edited (tampering is detected and rejected).
- **What it does not protect against:** *anyone who has a link can open it.* The link itself is the secret, so send each one privately.
- **Whoever set it up can see everything.** Their browser holds the full assignment so it can create and re-send links. If they want to stay surprised, they shouldn't open other people's links or the exported file. A dishonest organizer could peek; preventing that would need a server or a more complex cryptographic protocol, which is out of scope.
- **Pass-the-device mode** relies on everyone not peeking. Already-picked names are marked, and replaying a reveal asks for confirmation first.
- **No analytics, no cookies, no tracking.** The only external requests are Google Fonts and, only when you open Santa Me, the MediaPipe WebAssembly runtime from jsDelivr (version-pinned). Your selfie is processed on the device and never sent anywhere. "Look it up" on a gift opens a regular web search in a new tab.

## Tech stack

React 19 · Vite · JavaScript · Tailwind CSS v4 · Framer Motion · Lucide icons · React Router (`HashRouter`) · Web Crypto API · Web Audio API · Vitest · GitHub Actions

## Run it locally

You need Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Then open the URL Vite prints (usually http://localhost:5173).

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server with hot reload |
| `npm test` | Run the test suite once |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |

## Deploy to GitHub Pages

1. Create a GitHub repository (for example `secret-santa`) and push this project to its `main` branch.
2. On GitHub, open **Settings → Pages** and set **Source: Deploy from a branch**, **Branch: `main`**, **`/ (root)`**, then **Save**. (This is GitHub's default when you first enable Pages.)
3. Every push to `main` runs [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). It installs dependencies, runs the tests, builds the app, and commits the built site (`index.html`, `assets/`, `models/`, `favicon.svg`, `.nojekyll`) to the root of `main`, which is what Pages serves.

The site is then served at `https://<your-username>.github.io/<repo>/`.

> **Heads-up:** because the workflow commits the build back to `main`, run `git pull` before your next push.
>
> **Blank page?** If the browser console shows `GET …/src/main.jsx 404`, Pages is serving an old copy from before the workflow's build commit. Check the Actions tab for a failed "Deploy to GitHub Pages" run.

Nothing needs configuring:

- `vite.config.js` uses a **relative base path** (`./`), so the same build works at any repository name or custom domain. The development entry is `src/index.html`; the `index.html` at the repo root is the generated build.
- The app uses **`HashRouter`** (`#/draw`, `#/reveal/…`), so refreshing any page or opening a shared link never hits a GitHub Pages 404.
- There are **no API keys, secrets or environment variables.**

If you fork this, also update `REPO_URL` in [`src/components/ui.jsx`](src/components/ui.jsx) so the footer's "Source" link points at your repository.

## Routes

| Route | Screen |
| --- | --- |
| `#/` | Team name and names (autosaved). The site opens straight here. |
| `#/draw` | The draw: **Same room** (gift box or wheel) or **Send links** (private reveal links and export) |
| `#/reveal/<token>` | A participant's private reveal page |
| `#/gifts` | Gift ideas by budget |
| `#/santa-me` | Santa Me stickers and portraits (`?step=camera` / `adjust` / `results`, so the back button works) |

## Project structure

```
index.html, assets/  Generated build (committed by the deploy workflow; don't edit)
src/
  index.html      Development entry page
  components/     Navbar, ShareLinks, CameraCapture, HatAdjuster, Snowfall, GiftBox, NameWheel, GiftCard, Confetti,
                  Decorations, ui (dialogs, empty states)
  context/        SettingsContext (sound, music, motion), EventContext (event + autosave),
                  AppContext (favourites, toasts)
  pages/          CreateEvent, DrawNames, Reveal, GiftDiscovery, SantaMe
  utils/          santaAlgorithm, encryption, giftFilter, sharing, budget, sound, localStorage,
                  faceGeometry, vision, santaStudio, santaStickers (Santa Me)
  utils/__tests__ Vitest suites
  data/gifts.js   The curated gift dataset
  hooks/          useLocalStorage
```

### Adding gift ideas

Add an object to `GIFTS` in [`src/data/gifts.js`](src/data/gifts.js):

```js
{
  id: "coffee-tumbler",
  name: "Coffee Tumbler",
  category: "Lifestyle",        // one of CATEGORIES
  minPrice: 500,
  maxPrice: 1000,               // indicative ₹ range
  tags: ["coffee", "office", "useful", "travel"], // "funny" / "useful" / "personalized" power the quick filters
  audience: ["everyone"],       // "everyone" = gender-neutral
  emoji: "🥤",
  description: "A stylish, leak-proof insulated tumbler.",
  why: "Their coffee stays hot through the whole commute.",
}
```

The dataset tests check that ids are unique, categories are valid and every budget has enough ideas.

## Screenshot checklist

Add screenshots to `docs/screenshots/` and link them here before you share the repo:

- [ ] Adding names to the bowl (phone)
- [ ] Adding names to the bowl (desktop)
- [ ] Draw: "Who's picking a name?" ornaments
- [ ] Draw: gift box mid-shake with the countdown
- [ ] Draw: gift box reveal with confetti
- [ ] Draw: wheel landing on a name
- [ ] Draw page, Send links tab
- [ ] Reveal page before and after unwrapping
- [ ] Gift ideas tab with a budget selected
- [ ] Santa Me sticker sheet and portrait carousel on a phone

## License

[MIT](LICENSE). Use it for your office party, your family, or your next side project.
