import { Audio } from "expo-av";

let isMuted = false;

export function setLudoMuted(muted: boolean) {
  isMuted = muted;
}

export function getLudoMuted(): boolean {
  return isMuted;
}

// Generate a tiny PCM 8-bit 8kHz mono WAV data URI in pure JS (zero external assets needed)
function buildWavDataUri(notes: { freq: number; ms: number; vol?: number }[]): string {
  const sampleRate = 8000;
  const totalSamples = notes.reduce((acc, n) => acc + Math.floor((sampleRate * n.ms) / 1000), 0);
  const bytes = new Uint8Array(44 + totalSamples);
  const view = new DataView(bytes.buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) bytes[offset + i] = s.charCodeAt(i);
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + totalSamples, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  writeStr(36, "data");
  view.setUint32(40, totalSamples, true);

  let idx = 44;
  for (const note of notes) {
    const count = Math.floor((sampleRate * note.ms) / 1000);
    const amp = Math.min(1, note.vol ?? 0.55) * 110;
    for (let i = 0; i < count; i++) {
      const env = Math.max(0, 1 - i / count);
      const sample = note.freq > 0 ? Math.sin((2 * Math.PI * note.freq * i) / sampleRate) * amp * env : 0;
      bytes[idx++] = Math.max(0, Math.min(255, Math.round(128 + sample)));
    }
  }

  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let b64 = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b1 = bytes[i];
    const b2 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b3 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const triplet = (b1 << 16) | (b2 << 8) | b3;
    b64 += chars[(triplet >> 18) & 63];
    b64 += chars[(triplet >> 12) & 63];
    b64 += i + 1 < bytes.length ? chars[(triplet >> 6) & 63] : "=";
    b64 += i + 2 < bytes.length ? chars[triplet & 63] : "=";
  }
  return `data:audio/wav;base64,${b64}`;
}

const SOUND_URIS = {
  dice: buildWavDataUri([
    { freq: 320, ms: 40, vol: 0.5 },
    { freq: 0, ms: 20 },
    { freq: 440, ms: 40, vol: 0.5 },
    { freq: 0, ms: 20 },
    { freq: 580, ms: 55, vol: 0.6 },
  ]),
  step: buildWavDataUri([{ freq: 540, ms: 55, vol: 0.45 }]),
  capture: buildWavDataUri([
    { freq: 480, ms: 70, vol: 0.7 },
    { freq: 280, ms: 90, vol: 0.75 },
    { freq: 160, ms: 130, vol: 0.75 },
  ]),
  home: buildWavDataUri([
    { freq: 660, ms: 85, vol: 0.6 },
    { freq: 880, ms: 130, vol: 0.65 },
  ]),
  win: buildWavDataUri([
    { freq: 523, ms: 95, vol: 0.65 },
    { freq: 659, ms: 95, vol: 0.65 },
    { freq: 784, ms: 110, vol: 0.7 },
    { freq: 1046, ms: 220, vol: 0.75 },
  ]),
  lose: buildWavDataUri([
    { freq: 340, ms: 120, vol: 0.55 },
    { freq: 240, ms: 190, vol: 0.6 },
  ]),
  chat: buildWavDataUri([{ freq: 760, ms: 65, vol: 0.4 }]),
  tap: buildWavDataUri([{ freq: 620, ms: 42, vol: 0.45 }]),
  drop: buildWavDataUri([
    { freq: 420, ms: 45, vol: 0.55 },
    { freq: 280, ms: 60, vol: 0.65 },
  ]),
  kick: buildWavDataUri([
    { freq: 210, ms: 55, vol: 0.8 },
    { freq: 130, ms: 75, vol: 0.7 },
  ]),
  goal: buildWavDataUri([
    { freq: 587, ms: 90, vol: 0.7 },
    { freq: 740, ms: 90, vol: 0.7 },
    { freq: 880, ms: 190, vol: 0.8 },
  ]),
  save: buildWavDataUri([
    { freq: 290, ms: 80, vol: 0.65 },
    { freq: 210, ms: 90, vol: 0.6 },
  ]),
  flip: buildWavDataUri([{ freq: 500, ms: 48, vol: 0.42 }]),
  match: buildWavDataUri([
    { freq: 700, ms: 65, vol: 0.55 },
    { freq: 940, ms: 105, vol: 0.65 },
  ]),
  boom: buildWavDataUri([
    { freq: 190, ms: 90, vol: 0.85 },
    { freq: 120, ms: 150, vol: 0.85 },
    { freq: 85, ms: 170, vol: 0.75 },
  ]),
  wrong: buildWavDataUri([
    { freq: 260, ms: 85, vol: 0.55 },
    { freq: 195, ms: 125, vol: 0.55 },
  ]),
};

async function playKey(key: keyof typeof SOUND_URIS) {
  if (isMuted) return;
  try {
    const { sound } = await Audio.Sound.createAsync(
      { uri: SOUND_URIS[key] },
      { shouldPlay: true, volume: 0.85 }
    );
    sound.setOnPlaybackStatusUpdate((status) => {
      if (status.isLoaded && status.didJustFinish) {
        sound.unloadAsync().catch(() => {});
      }
    });
  } catch {
    // ignore audio focus / simulator issues
  }
}

export const ludoSounds = {
  dice: () => void playKey("dice"),
  step: () => void playKey("step"),
  capture: () => void playKey("capture"),
  home: () => void playKey("home"),
  win: () => void playKey("win"),
  chat: () => void playKey("chat"),
};

export const gameSounds = {
  ...ludoSounds,
  lose: () => void playKey("lose"),
  tap: () => void playKey("tap"),
  drop: () => void playKey("drop"),
  kick: () => void playKey("kick"),
  goal: () => void playKey("goal"),
  save: () => void playKey("save"),
  flip: () => void playKey("flip"),
  match: () => void playKey("match"),
  boom: () => void playKey("boom"),
  wrong: () => void playKey("wrong"),
};
