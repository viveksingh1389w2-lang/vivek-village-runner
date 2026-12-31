# VIVEK – The Village Runner 🇮🇳

A vibrant, stylized **3D endless runner** game built with **Three.js**, **Vite**, **HTML5/CSS3**, and procedural **Web Audio** — celebrating Indian village culture across 6 unlockable rural worlds.

## Play in Browser
Once GitHub Pages is enabled (Settings → Pages → Source: **GitHub Actions**), your game will be live at:
`https://viveksingh1389w2-lang.github.io/vivek-village-runner/`

You can also open the standalone offline bundle directly:
- [`share/vivek-village-runner.html`](share/vivek-village-runner.html)

## Features
- **Original 3D Character — Vivek Singh** with kurta-tee, backpack, scarf, sneakers, and smooth procedural animations (idle, run, jump, slide, lane lean, kite flight, fall).
- **6 Unlockable Indian Village Worlds**:
  1. Rajasthan Village (starter)
  2. Punjab Green Fields
  3. Gujarat Countryside
  4. Himachal Mountain
  5. Kerala Backwaters
  6. Uttar Pradesh Village
- **Obstacles & Encounters**: Tractors, bullock carts with oxen, haystacks, low hay bales, market carts (*thela*), water-filled potholes, low/high road barriers, moving auto-rickshaws, and approaching Indian Express trains.
- **5 Upgradeable Power-Ups**: Coin Magnet, Chai Turbo, Chakra Shield, 2× Gold Coins, and Patang Flight (festive kite).
- **Progression & UI**: 5 unlockable outfits, 7-day Daily Rewards, persistent `localStorage` save, Daylight / Sunset / Festival Night lighting modes, and responsive desktop/mobile controls.
- **Procedural Assets**: Zero external image/audio files needed — Canvas textures and synthesized Indian folk-inspired Web Audio (bansuri flute, dholak rhythm, birds, cowbells, train horn).

## Controls
- **Desktop**: `Arrow Left` / `A`, `Arrow Right` / `D`, `Arrow Up` / `W` / `Space` (Jump), `Arrow Down` / `S` (Slide), `P` / `Esc` (Pause).
- **Mobile**: Swipe left, right, up, or down (plus optional touch buttons on narrow/touch screens).

## Run Locally (VS Code)
```bash
npm install
npm run dev
```

Build production bundle:
```bash
npm run build
```

## Project Structure
```
src/
  main.js             # App bootstrap, HUD, modals, input wiring
  style.css           # Mobile-first Indian folk-modern UI styling
  game/
    constants.js      # Lanes, physics, power-up metadata, rewards
    worlds.js         # 6 village world definitions & lighting presets
    skins.js          # 5 outfits for Vivek Singh
    storage.js        # Persistent localStorage save & daily rewards
    textures.js       # Procedural CanvasTexture generators
    audio.js          # Procedural Web Audio folk music & SFX
    character.js      # 3D Vivek rig & procedural animation controller
    obstacles.js      # Obstacles, coins, and power-up 3D builders
    environment.js    # Procedural village chunks & landmarks
    engine.js         # Core Three.js runner engine & spawn director
share/
  vivek-village-runner.html        # Single self-contained offline HTML
  vivek-village-runner-web.zip     # Static site zip (e.g. Netlify Drop)
  vivek-village-runner-source.zip  # Source project archive
```
