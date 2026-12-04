# ABYSS (local dev)

Needs Node 18+ (Node.js LTS). No npm packages are required.

## Run it

Practice mode, no internet needed:

```powershell
npm run dev:offline
```

Live Wikipedia and Wikidata discovery (PowerShell):

```powershell
$env:ABYSS_CONTACT="you@example.com"; npm run dev
```

Mac/Linux:

```bash
ABYSS_CONTACT=you@example.com npm run dev
```

Then open http://localhost:3000 (or http://localhost:3000/?title=Rosetta%20Stone).

## How discovery works

- `public/index.html` is the front end: intro, dives, XP, treasure, topic vents and collection. Progress is saved in the browser.
- `api/` contains discover, related, subject and categories handlers.
- `lib/pool.js` now samples random mainspace articles from Wikipedia for live discoveries. The filter panel exposes broad subject areas, and each article is classified from its Wikipedia categories. There is no fixed online subject list or small per-category cap.
- `lib/providers/wikipedia.js` gets article text and page images, then searches Wikimedia Commons when Wikipedia has no page image.
- `lib/providers/wikidata.js` adds useful structured facts when available.
- `lib/compose.js` turns source data into the discovery cards and stages.
- `data/offline/` contains a small fixed practice set. Offline mode is intentionally finite; live mode is the expansive one.

Tuning:
- XP values are in the `XP` object near the top of the script in `public/index.html`.
- Topic classification and the broad filter list are in `TOPICS` in `lib/pool.js`.
- The live discovery batch size is the `randomArticles(50)` call in `lib/pool.js`.

If the live API fails, the page can fall back to its built-in sample. Open browser developer tools (F12) and check Console for the reason.
