export const STORAGE_KEY = "acf_save_v1";

export function createDefaultState() {
  return {
    cash: 100,
    gems: 15,
    luckMult: 1.0,
    cashMult: 1.0,
    bonusPct: 0,
    conveyorTier: 1,
    giftReady: true,
    giftCooldownSec: 274,
    playtimeSec: 0,
    selectedSlot: 0,
    discoveredIds: ["shadow_ninja"],
    hotbar: [
      {
        id: "shadow_ninja",
        name: "ظل النينجا",
        rarity: "نادر",
        stars: 1,
        level: 1,
        income: 2.5,
        accent: "#8b5cf6",
      },
      null,
      null,
      null,
      null,
      null,
    ],
    settings: {
      shadows: true,
      highQuality: true,
    },
    lastSavedAt: Date.now(),
  };
}

export function loadSave() {
  const base = createDefaultState();
  let offlineSec = 0;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { state: base, offlineSec: 0 };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return { state: base, offlineSec: 0 };
    }

    const lastAt = Number(parsed.lastSavedAt) || Date.now();
    offlineSec = Math.max(0, Math.floor((Date.now() - lastAt) / 1000));

    const merged = {
      ...base,
      cash: Number.isFinite(Number(parsed.cash)) ? Number(parsed.cash) : base.cash,
      gems: Number.isFinite(Number(parsed.gems)) ? Number(parsed.gems) : base.gems,
      luckMult: Number.isFinite(Number(parsed.luckMult)) ? Number(parsed.luckMult) : base.luckMult,
      cashMult: Number.isFinite(Number(parsed.cashMult)) ? Number(parsed.cashMult) : base.cashMult,
      bonusPct: Number.isFinite(Number(parsed.bonusPct)) ? Number(parsed.bonusPct) : base.bonusPct,
      conveyorTier: [1, 2, 3].includes(Number(parsed.conveyorTier)) ? Number(parsed.conveyorTier) : 1,
      giftReady: typeof parsed.giftReady === "boolean" ? parsed.giftReady : base.giftReady,
      giftCooldownSec: Number.isFinite(Number(parsed.giftCooldownSec))
        ? Math.max(0, Number(parsed.giftCooldownSec))
        : base.giftCooldownSec,
      playtimeSec: Number.isFinite(Number(parsed.playtimeSec)) ? Number(parsed.playtimeSec) : 0,
      selectedSlot: Number.isInteger(parsed.selectedSlot)
        ? Math.max(0, Math.min(5, parsed.selectedSlot))
        : 0,
      discoveredIds: Array.isArray(parsed.discoveredIds) && parsed.discoveredIds.length
        ? parsed.discoveredIds
        : base.discoveredIds,
      hotbar: Array.isArray(parsed.hotbar) && parsed.hotbar.length === 6
        ? parsed.hotbar
        : base.hotbar,
      settings: {
        ...base.settings,
        ...(parsed.settings && typeof parsed.settings === "object" ? parsed.settings : {}),
      },
      lastSavedAt: Date.now(),
    };

    return { state: merged, offlineSec };
  } catch {
    return { state: base, offlineSec: 0 };
  }
}

export function saveState(state) {
  try {
    const payload = {
      ...state,
      lastSavedAt: Date.now(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota or storage restriction errors
  }
}

export function resetSave() {
  const fresh = createDefaultState();
  saveState(fresh);
  return fresh;
}
