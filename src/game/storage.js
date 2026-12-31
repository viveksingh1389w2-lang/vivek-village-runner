const STORAGE_KEY = 'vivek_village_runner_v1';

const DEFAULT_SAVE = {
  coins: 150,
  highScore: 0,
  bestDistance: 0,
  totalDistance: 0,
  totalRuns: 0,
  selectedWorld: 'rajasthan',
  unlockedWorlds: ['rajasthan'],
  selectedSkin: 'casual',
  ownedSkins: ['casual'],
  powerupLevels: {
    magnet: 0,
    speed: 0,
    shield: 0,
    double: 0,
    fly: 0,
  },
  daily: {
    streak: 0,
    lastClaimDate: null,
  },
  settings: {
    music: true,
    sfx: true,
    lighting: 'day',
    quality: 'auto',
  },
};

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return deepClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw);
    return {
      ...deepClone(DEFAULT_SAVE),
      ...parsed,
      powerupLevels: { ...DEFAULT_SAVE.powerupLevels, ...(parsed.powerupLevels || {}) },
      daily: { ...DEFAULT_SAVE.daily, ...(parsed.daily || {}) },
      settings: { ...DEFAULT_SAVE.settings, ...(parsed.settings || {}) },
      unlockedWorlds: Array.isArray(parsed.unlockedWorlds) && parsed.unlockedWorlds.length
        ? Array.from(new Set(['rajasthan', ...parsed.unlockedWorlds]))
        : ['rajasthan'],
      ownedSkins: Array.isArray(parsed.ownedSkins) && parsed.ownedSkins.length
        ? Array.from(new Set(['casual', ...parsed.ownedSkins]))
        : ['casual'],
    };
  } catch {
    return deepClone(DEFAULT_SAVE);
  }
}

export function persistSave(save) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors
  }
}

export function getTodayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function canClaimDaily(save) {
  return save.daily.lastClaimDate !== getTodayKey();
}

export function getNextDailyDay(save) {
  const today = getTodayKey();
  if (!save.daily.lastClaimDate) return 1;
  if (save.daily.lastClaimDate === today) return save.daily.streak || 1;
  const last = new Date(save.daily.lastClaimDate + 'T00:00:00');
  const now = new Date(today + 'T00:00:00');
  const diffDays = Math.round((now - last) / (1000 * 60 * 60 * 24));
  if (diffDays === 1) {
    return (save.daily.streak % 7) + 1;
  }
  return 1;
}
