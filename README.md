# Battle of the Laws: Cosmic Physics Tournament Simulation

An objective physics simulation engine, interactive tournament billboard, persistent White-Void arena visualizer, and 60fps Grand Final motion graphic where 25 historical scientists across 5 physics clans battle inside a closed 50 AU Solar System sandbox using a conserved Planet Mercury mass-energy budget (`2.97 x 10^40 J`, normalized to `10,000 EP`).

![Grand Final Face-Off](https://github.com/IlhamXkyo/battle-of-the-laws/releases/download/v1.0.0-media/still_f1_faceoff.png)

## Highlights (Seed #202612)

- **Ultimate Champion:** James Clerk Maxwell (Electromagnetism & Light, `∇×B = μ₀J + μ₀ε₀ ∂E/∂t`)
- **Grand Final:** `#1 Albert Einstein` vs `#3 James Clerk Maxwell` (13 turns, winning margin `+418 EP` / `1.24 x 10^39 J`)
- **Decisive Loophole:** Relativistic Light-Cone Preemption (`t_lag = r / c = 9,624 s`, `+32%` effective flux, `144 EP` closing strike at `19.29 AU`)
- **Conservation Audit:** `0` violations across `302` physics exchanges and `194` triggered loopholes (`108` persistent arena scars)
- **Full Narrative & Turn-by-Turn Archive:** [BATTLE_LOG_SEED_202612.md](BATTLE_LOG_SEED_202612.md)

![Grand Final Turn 13 Contact Sheet](https://github.com/IlhamXkyo/battle-of-the-laws/releases/download/v1.0.0-media/grand_final_seed_202612_contact_sheet.png)

## Project Structure

- `index.html`, `styles.css`, `app.js`: Matte obsidian Tournament Billboard, Champion Spotlight, Grand Final Motion player, Stage 1 Preliminary Battle Royale 5x5 grid, Stage 2 interactive Knockout Bracket, and accessible `<dialog>` combat log modal.
- `engine/scientists.js`: Dataset of 25 historical scientists (5 clans x 5) with strictly balanced 310-point stat budgets, real signature equations, Wikipedia portrait queries, and a strictly antisymmetric zero-sum 5-clan counter matrix.
- `engine/physics.js`: First- and Second-Law constrained energy allocator, range-dependent efficiency scaling, localized arena stability clamping, and 13 dynamic physical loophole evaluators.
- `engine/tournament.js`: Stage 1 Battle Royale (`25 -> 8`) and Stage 2 World Cup Knockout Bracket (`10,000 EP` reset per 1v1 match: QF, SF, Grand Final) with cumulative scar ledger.
- `engine/run_cli.js` & `engine/verify_physics.js`: Headless Node.js tournament runner and 200-seed conservation/fairness audit suite.
- `arena/whiteVoidCanvas.js`: Sterile pure white (`#FFFFFF` / `#F8F9FA`) Solar System Aftermath Canvas with spacetime grid warping around gravitational wells, distinct clan scars, 5-stage timeline scrubber (`0..4`), and hover/click scar telemetry inspection.
- `portraits/wikiPortraits.js`: Batched single-request Wikipedia Action API portrait loader (`origin=*`, `redirects=1`, `sessionStorage` cache) with monogram fallbacks.
- `motion/`: MotionIlo v5.5 60fps production source for the Grand Final sequence (`film.py`, `audio.py`, `edit.json`, `CREDITS.md`, archival public-domain portraits, rendered MP4 and stills are published under GitHub Releases `v1.0.0-media` to keep the repository lightweight).
- `BATTLE_LOG_SEED_202612.md`: Complete story summary, 17 preliminary eliminations, Top 8 standings, and turn-by-turn tables for all 7 knockout matches.
- `DESIGN.md`: Visual tokens, surface polarity, clan chromatic coding, and completion criteria.

## Grand Final Motion Graphic

- **Release Asset:** [grand_final_seed_202612.mp4 (v1.0.0-media)](https://github.com/IlhamXkyo/battle-of-the-laws/releases/download/v1.0.0-media/grand_final_seed_202612.mp4)
- **Specs:** `1920x1080`, `60.0 fps` (`2,280` frames), `38.0s`, `h264 / yuv420p`, `bt709`, stereo AAC 48 kHz (`-13.4 LUFS` integrated, `-0.6 dBTP`)
- **Re-render:**
  ```powershell
  python motion/audio.py
  python motion/film.py --stills --joins --render
  ```
  (Requires `skia-python`, `numpy`, `opencv-python`, `ffmpeg`, and MotionIlo studio modules.)

## Running Locally

Open `index.html` directly in a browser, or serve locally:

```powershell
python -m http.server 8765
```

### Headless CLI & Physics Audit

```powershell
node engine/run_cli.js --seed 202612
node engine/verify_physics.js
```

## Credits

Historical portrait attributions and font/engine licenses are documented in [motion/CREDITS.md](motion/CREDITS.md).
