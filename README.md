# Daily Master Musical Chairs

A small browser game that picks the **Daily Master** for your team's standup
by playing musical chairs. Employees run around chairs, the music stops, one
of them doesn't get a chair, a demon hand pulls them down, and that's your
host for the day. Once selected, a person is excluded until everyone else has
had their turn — then the cycle resets.

Built per [`daily_master_musical_chairs_game_spec.md`](daily_master_musical_chairs_game_spec.md).

## Stack

- **TypeScript** — typed source
- **[Phaser 3](https://phaser.io)** — the gameplay scene only (running, sit-down, demon grab)
- **HTML + CSS** — start screen, result screen, admin drawer, dialogs
- **[Vite](https://vitejs.dev)** — dev server + production bundler
- **`localStorage`** — roster, cycle, history, audio settings
- **No backend.** V1 is fully client-side; the spec describes an optional V2
  with Azure Functions + Blob Storage for shared team state.

## Quick start

Requires **Node.js 18+**.

```bash
npm install
npm run dev      # http://localhost:5173 — hot reload
npm run build    # writes static site to dist/
npm run preview  # serves the built site locally
```

## Deploying

`dist/` is a fully static site. Drop it on any static host:

- **Azure Static Web Apps** (the original target — see spec): `swa deploy ./dist`
- GitHub Pages, Netlify, Vercel, Cloudflare Pages — upload `dist/` directly
- Any nginx/apache/IIS — serve `dist/` as static files

For sub-path hosting (e.g. GitHub Pages at `/repo-name/`) edit
[`vite.config.ts`](vite.config.ts) and set `base: '/repo-name/'` instead of
`'./'`, then rebuild.

## Playing

1. **Start screen** lists everyone eligible this round. Click **Start
   selection**.
2. The arena spins up: characters run around N-1 chairs while music plays.
3. Music stops at a random moment (4–7s). Everyone but the loser sits.
4. The demon hand reaches up from below, grabs the loser, drags them off.
5. **Result screen** announces the Daily Master. Choose **Play next round**
   or **Back to start**.

The selected person moves to the *waiting* list and is skipped next round.
When fewer than two active people remain, the next round triggers an
automatic cycle reset (everyone returns to active, cycle counter
increments). History is preserved across cycle resets.

## Managing the roster

Click **Manage roster** in the top bar to open the admin drawer.

- **Team name** — shown on the start screen
- **Audio sliders** — music volume (running track) and SFX volume (demon roar
  + panic scream). Music volume updates live mid-round.
- **Add employee** — type a name, click *Add*
- Per-employee: avatar preview, name, **Character** (which sprite from the
  pack to use), enable/disable, remove
- **Reset cycle** — bumps cycle number, returns everyone to active, keeps
  history
- **Reset all (incl. history)** — full wipe back to cycle 1
- **Export JSON / Import JSON** — backup or migrate the roster + history

All confirmations use a styled in-app modal (no native browser pop-ups).

## Assets

The included asset pack lives in `public/assets/`:

- `characters/character_1.png`..`character_12.png` — 48×64 sprite sheets,
  16×16 frames in a 3×4 grid (LPC-style: row 0 = up, row 1 = left,
  row 2 = down/front, row 3 = right; col 0/1/2 = walk frames)
- `chairs/chair_red.png`, `chair_blue.png`, `chair_orange.png`, `chair_pink.png`
  — 64×32, 16×32 frames, 4 angles per chair
- `demon_hand.png` — single image used by the grab animation
- `sounds/running_music.mp3` — background music while running
- `sounds/demon.wav` — demon roar
- `sounds/panic.wav` — human panic scream

To swap any of them, replace the file in `public/assets/` keeping the same
name. To swap **and** rename, update the matching key in
[`src/game/scenes/BootScene.ts`](src/game/scenes/BootScene.ts).

> **Note:** Vite's static handler doesn't decode `%23`, `%5B`, `%5D` in
> filenames, so audio/sprite files must use ASCII-safe names (no `#`, `[`,
> `]`, spaces).

## Project layout

```
public/assets/        — sprites, chairs, demon hand, audio
src/
  game/
    config.ts         — sizes, scales, frame indices, colors
    createGame.ts     — Phaser bootstrap + integer canvas scaling
    scenes/
      BootScene.ts          — preload + animations
      MusicalChairsScene.ts — gameplay (running, sitting, demon grab)
  state/store.ts      — localStorage-backed reactive state
  shared/
    types.ts          — Employee / DailyMasterState / AudioSettings
    defaults.ts       — seed roster (Anna, Mark, Sofia, John, Yuki, Diego)
  admin/
    EmployeeEditor.ts — admin drawer UI
    dialog.ts         — styled confirm/alert modal
  main.ts             — orchestrates HTML screens + Phaser game
  style.css           — entire UI + admin styles
index.html            — three-screen shell (start, game, result)
```

## Things that were intentionally cut

- Per-character recoloring (skin/hair/shirt/pants pickers). The asset pack is
  baked PNGs with no tinting — those fields stayed in the data model for
  future generative-character V2 but are hidden from the admin UI.
- Backend / shared state. Pure-browser V1 per spec.
- Mobile layout. Desktop-first; works on a phone but not optimized.
- Sound settings persistence across browsers (it's in `localStorage`, so
  one browser only).

## Known sharp edges

- **Roster is per-browser.** Each person who opens the page sees their own
  state unless someone exports JSON and shares it.
- **Audio needs a user gesture.** The browser blocks autoplay; clicking
  *Start selection* counts, so the music starts on the first round.
- **Pixel scale.** The canvas tries to use an integer scale (1×, 2×, 3×) for
  crisp pixels. If the browser window is too short for 1×, it falls back to
  a fractional scale — slightly soft but always fits.
