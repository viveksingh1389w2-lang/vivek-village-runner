import './style.css';
import { GAME_STATES, POWERUP_META, DAILY_REWARDS } from './game/constants.js';
import { WORLDS, getWorldById } from './game/worlds.js';
import { SKINS, getSkinById } from './game/skins.js';
import { loadSave, persistSave, getTodayKey, canClaimDaily, getNextDailyDay } from './game/storage.js';
import { VillageAudio } from './game/audio.js';
import { VillageRunnerEngine } from './game/engine.js';

const save = loadSave();
const audio = new VillageAudio();
audio.setPreferences({ music: save.settings.music, sfx: save.settings.sfx });

const $ = (id) => document.getElementById(id);

const ui = {
  canvas: $('gameCanvas'),
  menuOverlay: $('menuOverlay'),
  hudOverlay: $('hudOverlay'),
  pauseOverlay: $('pauseOverlay'),
  gameoverOverlay: $('gameoverOverlay'),
  menuCoins: $('menuCoins'),
  menuBestScore: $('menuBestScore'),
  menuWorldBadge: $('menuWorldBadge'),
  dailyDot: $('dailyDot'),
  muteGlyph: $('muteGlyph'),
  hudScore: $('hudScore'),
  hudDistance: $('hudDistance'),
  hudSpeed: $('hudSpeed'),
  hudCoins: $('hudCoins'),
  hudCombo: $('hudCombo'),
  powerupBar: $('powerupBar'),
  toastBanner: $('toastBanner'),
  pauseWorldLabel: $('pauseWorldLabel'),
  newBestTag: $('newBestTag'),
  goUnlockNote: $('goUnlockNote'),
  goScore: $('goScore'),
  goBest: $('goBest'),
  goDistance: $('goDistance'),
  goCoins: $('goCoins'),
};

let toastTimer = null;
function showToast(text) {
  ui.toastBanner.textContent = text;
  ui.toastBanner.classList.remove('hidden');
  // Restart animation
  void ui.toastBanner.offsetWidth;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toastBanner.classList.add('hidden'), 1350);
}

const initialWorld = getWorldById(save.selectedWorld);
const initialSkin = getSkinById(save.selectedSkin);

const engine = new VillageRunnerEngine({
  canvas: ui.canvas,
  world: initialWorld,
  skin: initialSkin,
  lightingMode: save.settings.lighting,
  quality: save.settings.quality,
  audio,
  onStateChange: handleStateChange,
  onHudUpdate: handleHudUpdate,
  onGameOver: handleGameOver,
  onPowerupPickup: (meta) => showToast(`${meta.label.toUpperCase()}!`),
});
engine.setPowerupLevels(save.powerupLevels);

// Keep window handle handy for inspection/debugging
window.__vivekGame = { engine, save };

function refreshMenuHeader() {
  const world = getWorldById(save.selectedWorld);
  ui.menuCoins.textContent = save.coins.toLocaleString();
  ui.menuBestScore.textContent = save.highScore.toLocaleString();
  ui.menuWorldBadge.textContent = world.name;
  ui.pauseWorldLabel.textContent = world.name;
  ui.dailyDot.classList.toggle('hidden', !canClaimDaily(save));
  ui.muteGlyph.textContent = save.settings.music || save.settings.sfx ? '🔊' : '🔇';
}

function handleStateChange(state) {
  ui.menuOverlay.classList.toggle('hidden', state !== GAME_STATES.MENU);
  ui.hudOverlay.classList.toggle('hidden', state !== GAME_STATES.PLAYING);
  ui.pauseOverlay.classList.toggle('hidden', state !== GAME_STATES.PAUSED);
  ui.gameoverOverlay.classList.toggle('hidden', state !== GAME_STATES.GAMEOVER);
  refreshMenuHeader();
}

function handleHudUpdate({ score, distance, coins, speedKmh, combo, powerups }) {
  ui.hudScore.textContent = score.toLocaleString();
  ui.hudDistance.textContent = `${distance} m`;
  ui.hudSpeed.textContent = `${speedKmh} km/h`;
  ui.hudCoins.textContent = coins.toLocaleString();
  if (combo > 1) {
    ui.hudCombo.textContent = `×${combo}`;
    ui.hudCombo.classList.remove('hidden');
  } else {
    ui.hudCombo.classList.add('hidden');
  }

  // Render active power-up bars
  const activeEntries = Object.entries(powerups).filter(([, t]) => t > 0.05);
  ui.powerupBar.innerHTML = activeEntries
    .map(([key, remaining]) => {
      const meta = POWERUP_META[key];
      const maxDur = meta.baseDuration + (save.powerupLevels[key] || 0) * 2.2;
      const pct = Math.max(0, Math.min(100, (remaining / maxDur) * 100));
      return `
        <div class="pu-chip" style="border-color:${meta.accent}">
          <div class="pu-row">
            <span>${meta.short}</span>
            <span>${remaining.toFixed(1)}s</span>
          </div>
          <div class="pu-track">
            <div class="pu-fill" style="width:${pct}%;background:${meta.color}"></div>
          </div>
        </div>
      `;
    })
    .join('');
}

function checkAutoWorldUnlocks() {
  const newlyUnlocked = [];
  WORLDS.forEach((w) => {
    if (!save.unlockedWorlds.includes(w.id) && w.unlockDistance > 0 && save.bestDistance >= w.unlockDistance) {
      save.unlockedWorlds.push(w.id);
      newlyUnlocked.push(w.name);
    }
  });
  return newlyUnlocked;
}

function handleGameOver({ score, distance, coins }) {
  const isNewBest = score > save.highScore;
  if (isNewBest) save.highScore = score;
  if (distance > save.bestDistance) save.bestDistance = distance;
  save.totalDistance += distance;
  save.totalRuns += 1;
  save.coins += coins;

  const unlocked = checkAutoWorldUnlocks();
  persistSave(save);

  ui.newBestTag.classList.toggle('hidden', !isNewBest);
  ui.goScore.textContent = score.toLocaleString();
  ui.goBest.textContent = save.highScore.toLocaleString();
  ui.goDistance.textContent = `${distance} m`;
  ui.goCoins.textContent = `+${coins}`;

  if (unlocked.length > 0) {
    ui.goUnlockNote.textContent = `Unlocked ${unlocked.join(', ')}!`;
    ui.goUnlockNote.classList.remove('hidden');
  } else {
    ui.goUnlockNote.classList.add('hidden');
  }
  refreshMenuHeader();
}

// === MODALS ===
function openModal(id) {
  audio.playClick();
  $(id).classList.remove('hidden');
}

function closeModal(id) {
  audio.playClick();
  $(id).classList.add('hidden');
}

document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => closeModal(btn.dataset.close));
});

function renderWorldsModal() {
  const grid = $('worldsGrid');
  grid.innerHTML = WORLDS.map((w) => {
    const unlocked = save.unlockedWorlds.includes(w.id);
    const selected = save.selectedWorld === w.id;
    let actionHtml = '';
    if (selected) {
      actionHtml = `<button class="card-btn active" disabled>PLAYING HERE</button>`;
    } else if (unlocked) {
      actionHtml = `<button class="card-btn equip" data-world-select="${w.id}">SELECT</button>`;
    } else {
      const canAfford = save.coins >= w.unlockCoins;
      actionHtml = `<button class="card-btn ${canAfford ? 'buy' : 'locked'}" data-world-buy="${w.id}">
        UNLOCK · ₹${w.unlockCoins}
      </button>`;
    }
    return `
      <div class="item-card ${selected ? 'selected' : ''}">
        <div class="item-banner" style="background:linear-gradient(135deg,${w.themeColor},${w.accentColor})">
          <span>${w.badge}</span>
          <span>${unlocked ? 'OPEN' : `${w.unlockDistance}m goal`}</span>
        </div>
        <div class="item-body">
          <h3 class="item-title">${w.name}</h3>
          <p class="item-desc">${w.subtitle}</p>
          ${actionHtml}
        </div>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('[data-world-select]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.playClick();
      save.selectedWorld = btn.dataset.worldSelect;
      persistSave(save);
      engine.setWorld(getWorldById(save.selectedWorld));
      refreshMenuHeader();
      renderWorldsModal();
    });
  });

  grid.querySelectorAll('[data-world-buy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const w = getWorldById(btn.dataset.worldBuy);
      if (save.coins < w.unlockCoins) {
        showToast('NEED MORE COINS');
        return;
      }
      audio.playPowerup();
      save.coins -= w.unlockCoins;
      save.unlockedWorlds.push(w.id);
      save.selectedWorld = w.id;
      persistSave(save);
      engine.setWorld(w);
      refreshMenuHeader();
      renderWorldsModal();
    });
  });
}

function renderOutfitsModal() {
  const grid = $('outfitsGrid');
  grid.innerHTML = SKINS.map((s) => {
    const owned = save.ownedSkins.includes(s.id);
    const selected = save.selectedSkin === s.id;
    let btn = '';
    if (selected) btn = `<button class="card-btn active" disabled>EQUIPPED</button>`;
    else if (owned) btn = `<button class="card-btn equip" data-skin-select="${s.id}">EQUIP</button>`;
    else btn = `<button class="card-btn ${save.coins >= s.cost ? 'buy' : 'locked'}" data-skin-buy="${s.id}">BUY · ₹${s.cost}</button>`;

    return `
      <div class="item-card ${selected ? 'selected' : ''}">
        <div class="item-banner" style="background:linear-gradient(135deg,${s.shirt},${s.pants})">
          <div class="swatch-pair">
            <span class="swatch-dot" style="background:${s.shirt}"></span>
            <span class="swatch-dot" style="background:${s.shirtAccent}"></span>
            <span class="swatch-dot" style="background:${s.backpack}"></span>
          </div>
          <span>${owned ? 'OWNED' : 'STYLE'}</span>
        </div>
        <div class="item-body">
          <h3 class="item-title">${s.name}</h3>
          <p class="item-desc">${s.desc}</p>
          ${btn}
        </div>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('[data-skin-select]').forEach((b) => {
    b.addEventListener('click', () => {
      audio.playClick();
      save.selectedSkin = b.dataset.skinSelect;
      persistSave(save);
      engine.setSkin(getSkinById(save.selectedSkin));
      renderOutfitsModal();
    });
  });

  grid.querySelectorAll('[data-skin-buy]').forEach((b) => {
    b.addEventListener('click', () => {
      const s = getSkinById(b.dataset.skinBuy);
      if (save.coins < s.cost) {
        showToast('NEED MORE COINS');
        return;
      }
      audio.playPowerup();
      save.coins -= s.cost;
      save.ownedSkins.push(s.id);
      save.selectedSkin = s.id;
      persistSave(save);
      engine.setSkin(s);
      refreshMenuHeader();
      renderOutfitsModal();
    });
  });
}

function renderShopModal() {
  const grid = $('shopGrid');
  grid.innerHTML = Object.values(POWERUP_META).map((m) => {
    const lvl = save.powerupLevels[m.id] || 0;
    const maxLvl = 5;
    const cost = m.upgradeCost + lvl * 180;
    const pips = Array.from({ length: maxLvl }, (_, i) => `<span class="pip ${i < lvl ? 'filled' : ''}"></span>`).join('');
    const dur = (m.baseDuration + lvl * 2.2).toFixed(1);
    const btn = lvl >= maxLvl
      ? `<button class="card-btn active" disabled>MAX LEVEL</button>`
      : `<button class="card-btn ${save.coins >= cost ? 'buy' : 'locked'}" data-pu-buy="${m.id}">UPGRADE · ₹${cost}</button>`;

    return `
      <div class="item-card">
        <div class="item-banner" style="background:linear-gradient(135deg,${m.color},${m.accent});color:#2b1d14">
          <span>${m.short.toUpperCase()}</span>
          <span>${dur}s</span>
        </div>
        <div class="item-body">
          <h3 class="item-title">${m.label}</h3>
          <p class="item-desc">${m.desc}</p>
          <div class="level-pips">${pips}</div>
          ${btn}
        </div>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('[data-pu-buy]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.puBuy;
      const m = POWERUP_META[id];
      const lvl = save.powerupLevels[id] || 0;
      const cost = m.upgradeCost + lvl * 180;
      if (lvl >= 5 || save.coins < cost) return;
      audio.playPowerup();
      save.coins -= cost;
      save.powerupLevels[id] = lvl + 1;
      persistSave(save);
      engine.setPowerupLevels(save.powerupLevels);
      refreshMenuHeader();
      renderShopModal();
    });
  });
}

function renderDailyModal() {
  const claimable = canClaimDaily(save);
  const nextDay = getNextDailyDay(save);
  const grid = $('dailyGrid');
  grid.innerHTML = DAILY_REWARDS.map((d) => {
    const claimed = d.day < nextDay || (!claimable && d.day === nextDay);
    const isToday = claimable && d.day === nextDay;
    return `
      <div class="daily-tile ${isToday ? 'today' : ''} ${claimed ? 'claimed' : ''}">
        <div class="daily-day">${d.label}</div>
        <div class="daily-amt">₹${d.coins}</div>
      </div>
    `;
  }).join('');
  const btn = $('claimDailyBtn');
  btn.disabled = !claimable;
  btn.textContent = claimable ? `CLAIM DAY ${nextDay} REWARD` : 'COME BACK TOMORROW';
}

function syncSettingsUI() {
  const musicBtn = $('toggleMusicBtn');
  musicBtn.textContent = save.settings.music ? 'ON' : 'OFF';
  musicBtn.classList.toggle('on', save.settings.music);

  const sfxBtn = $('toggleSfxBtn');
  sfxBtn.textContent = save.settings.sfx ? 'ON' : 'OFF';
  sfxBtn.classList.toggle('on', save.settings.sfx);

  document.querySelectorAll('#lightingGroup .seg-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.light === save.settings.lighting);
  });
  document.querySelectorAll('#qualityGroup .seg-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.qual === save.settings.quality);
  });
}

// === BUTTON WIRING ===
$('playBtn').addEventListener('click', () => {
  audio.playClick();
  engine.startGame();
});
$('pauseBtn').addEventListener('click', () => {
  audio.playClick();
  engine.pauseGame();
});
$('resumeBtn').addEventListener('click', () => {
  audio.playClick();
  engine.resumeGame();
});
$('pauseRestartBtn').addEventListener('click', () => {
  audio.playClick();
  engine.startGame();
});
$('pauseHomeBtn').addEventListener('click', () => {
  audio.playClick();
  engine.goHome();
});
$('goRestartBtn').addEventListener('click', () => {
  audio.playClick();
  engine.startGame();
});
$('goHomeBtn').addEventListener('click', () => {
  audio.playClick();
  engine.goHome();
});

$('worldsBtn').addEventListener('click', () => {
  renderWorldsModal();
  openModal('worldsModal');
});
$('outfitsBtn').addEventListener('click', () => {
  renderOutfitsModal();
  openModal('outfitsModal');
});
$('shopBtn').addEventListener('click', () => {
  renderShopModal();
  openModal('shopModal');
});
$('dailyBtn').addEventListener('click', () => {
  renderDailyModal();
  openModal('dailyModal');
});
$('claimDailyBtn').addEventListener('click', () => {
  if (!canClaimDaily(save)) return;
  const day = getNextDailyDay(save);
  const reward = DAILY_REWARDS.find((d) => d.day === day) || DAILY_REWARDS[0];
  save.coins += reward.coins;
  save.daily.streak = day;
  save.daily.lastClaimDate = getTodayKey();
  persistSave(save);
  audio.playPowerup();
  refreshMenuHeader();
  renderDailyModal();
  showToast(`+₹${reward.coins} COINS!`);
});

$('muteBtn').addEventListener('click', () => {
  const next = !(save.settings.music || save.settings.sfx);
  save.settings.music = next;
  save.settings.sfx = next;
  audio.setPreferences({ music: next, sfx: next });
  persistSave(save);
  refreshMenuHeader();
  syncSettingsUI();
});

$('settingsBtn').addEventListener('click', () => {
  syncSettingsUI();
  openModal('settingsModal');
});

$('toggleMusicBtn').addEventListener('click', () => {
  save.settings.music = !save.settings.music;
  audio.setPreferences({ music: save.settings.music });
  persistSave(save);
  syncSettingsUI();
  refreshMenuHeader();
});

$('toggleSfxBtn').addEventListener('click', () => {
  save.settings.sfx = !save.settings.sfx;
  audio.setPreferences({ sfx: save.settings.sfx });
  persistSave(save);
  syncSettingsUI();
  refreshMenuHeader();
});

document.querySelectorAll('#lightingGroup .seg-btn').forEach((b) => {
  b.addEventListener('click', () => {
    audio.playClick();
    save.settings.lighting = b.dataset.light;
    engine.setLightingMode(save.settings.lighting);
    persistSave(save);
    syncSettingsUI();
  });
});

document.querySelectorAll('#qualityGroup .seg-btn').forEach((b) => {
  b.addEventListener('click', () => {
    audio.playClick();
    save.settings.quality = b.dataset.qual;
    engine.setQuality(save.settings.quality);
    persistSave(save);
    syncSettingsUI();
  });
});

$('resetProgressBtn').addEventListener('click', () => {
  if (!confirm('Reset all coins, scores, unlocked worlds, and outfits?')) return;
  localStorage.removeItem('vivek_village_runner_v1');
  location.reload();
});

// Touch micro-controls
document.querySelectorAll('.touch-mini').forEach((b) => {
  b.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const act = b.dataset.act;
    if (act === 'left') engine.moveLeft();
    else if (act === 'right') engine.moveRight();
    else if (act === 'jump') engine.jump();
    else if (act === 'slide') engine.slide();
  }, { passive: false });
  b.addEventListener('mousedown', () => {
    const act = b.dataset.act;
    if (act === 'left') engine.moveLeft();
    else if (act === 'right') engine.moveRight();
    else if (act === 'jump') engine.jump();
    else if (act === 'slide') engine.slide();
  });
});

// === KEYBOARD CONTROLS ===
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  if (engine.gameState === GAME_STATES.PLAYING) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') engine.moveLeft();
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') engine.moveRight();
    else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') engine.jump();
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') engine.slide();
    else if (e.code === 'KeyP' || e.code === 'Escape') engine.pauseGame();
  } else if (engine.gameState === GAME_STATES.PAUSED) {
    if (e.code === 'KeyP' || e.code === 'Escape' || e.code === 'Space') engine.resumeGame();
  } else if (engine.gameState === GAME_STATES.GAMEOVER) {
    if (e.code === 'Enter' || e.code === 'Space') engine.startGame();
  }
});

// === SWIPE GESTURE CONTROLS (MOBILE) ===
let touchStartX = 0;
let touchStartY = 0;
let touchHandled = false;

ui.canvas.addEventListener('touchstart', (e) => {
  if (e.touches.length === 0) return;
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
  touchHandled = false;
}, { passive: true });

ui.canvas.addEventListener('touchmove', (e) => {
  if (touchHandled || engine.gameState !== GAME_STATES.PLAYING || e.touches.length === 0) return;
  const dx = e.touches[0].clientX - touchStartX;
  const dy = e.touches[0].clientY - touchStartY;
  const threshold = 28;
  if (Math.abs(dx) > threshold || Math.abs(dy) > threshold) {
    touchHandled = true;
    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx > 0) engine.moveRight();
      else engine.moveLeft();
    } else {
      if (dy < 0) engine.jump();
      else engine.slide();
    }
  }
}, { passive: true });

// Initial sync
refreshMenuHeader();
syncSettingsUI();
