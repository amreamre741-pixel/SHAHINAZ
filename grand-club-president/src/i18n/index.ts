import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ar, type TranslationKeys } from "./ar";
import { en } from "./en";
import { fr } from "./fr";
import type { SupportedLocale } from "../types/game";

const LOCALE_KEY = "GCP_LOCALE_V2";

const DICTS: Record<SupportedLocale, TranslationKeys> = { ar, en, fr };

let currentLocale: SupportedLocale = "en";
const listeners = new Set<(locale: SupportedLocale) => void>();

export const t: TranslationKeys = new Proxy({} as TranslationKeys, {
  get(_target, prop) {
    return DICTS[currentLocale][prop as keyof TranslationKeys];
  },
});

export function getLocale(): SupportedLocale {
  return currentLocale;
}

export function isEn(): boolean {
  return currentLocale === "en";
}

export function L(arText: string, enText: string): string {
  return currentLocale === "en" ? enText : arText;
}

export function setLocale(locale: SupportedLocale) {
  currentLocale = locale;
  AsyncStorage.setItem(LOCALE_KEY, locale).catch(() => {});
  listeners.forEach((fn) => fn(locale));
}

export function toggleEnglish(): SupportedLocale {
  const next: SupportedLocale = currentLocale === "en" ? "ar" : "en";
  setLocale(next);
  return next;
}

export function subscribeLocale(fn: (locale: SupportedLocale) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function useLocale(): SupportedLocale {
  const [loc, setLoc] = useState<SupportedLocale>(currentLocale);
  useEffect(() => subscribeLocale(setLoc), []);
  return loc;
}

export function clubLabel(club?: { nameEn?: string; name?: string; nameAr?: string } | null): string {
  if (!club) return "";
  return currentLocale === "en"
    ? club.nameEn || club.name || club.nameAr || ""
    : club.nameAr || club.nameEn || club.name || "";
}

const LEAGUE_NAMES_EN: Record<string, { name: string; short: string }> = {
  la_liga: { name: "La Liga", short: "La Liga" },
  premier_league: { name: "Premier League", short: "EPL" },
  serie_a: { name: "Serie A", short: "Serie A" },
  bundesliga: { name: "Bundesliga", short: "Bundesliga" },
  ligue_1: { name: "Ligue 1", short: "Ligue 1" },
  liga_portugal: { name: "Liga Portugal", short: "Portugal" },
  eredivisie: { name: "Eredivisie", short: "Eredivisie" },
  super_lig: { name: "Süper Lig", short: "Süper Lig" },
  belgian_pro: { name: "Belgian Pro League", short: "Belgium" },
  saudi_pro: { name: "Saudi Pro League", short: "Saudi Pro" },
  mls: { name: "MLS", short: "MLS" },
};

export function leagueLabel(league?: { id?: string; name?: string; nameAr?: string; shortAr?: string } | null, short = false): string {
  if (!league) return "";
  if (currentLocale === "en") {
    const mapped = league.id ? LEAGUE_NAMES_EN[league.id] : undefined;
    if (mapped) return short ? mapped.short : mapped.name;
    return league.name || league.nameAr || "";
  }
  return short ? (league.shortAr || league.nameAr || "") : (league.nameAr || league.name || "");
}

export function formatWorldName(name?: string | null): string {
  const s = String(name || "").trim();
  if (!s || currentLocale !== "en") return s;
  return s
    .replace(/العالم الأوروبي/g, "European World")
    .replace(/\(الدوريات الـ\s*5 \+ الأبطال\)/g, "(Big-5 Leagues + UCL)")
    .replace(/\(الدوريات الخمسة \+ الأبطال\)/g, "(Big-5 Leagues + UCL)")
    .replace(/سيرفر النخبة/g, "Elite Server")
    .replace(/عالم أونلاين جديد/g, "New Online World")
    .replace(/عالم جديد/g, "New World");
}

const ONLINE_TEXT_EN: Record<string, string> = {
  "صاعد": "Rookie",
  "محترف": "Pro",
  "ذهبي": "Gold",
  "نخبة": "Elite",
  "إمبراطور أوروبا": "Emperor of Europe",
  "الذكاء الاصطناعي": "AI Manager",
  "أكاديمية الاتحاد": "Free Agency",
  "البنك المركزي": "Central Bank",
  "رئيس نادٍ": "Club President",
  "المطور": "Dev",
};

export function translateOnlineText(text?: string | null): string {
  const s = String(text || "").trim();
  if (!s || currentLocale !== "en") return s;
  if (ONLINE_TEXT_EN[s]) return ONLINE_TEXT_EN[s];
  let out = s;
  for (const [arKey, enVal] of Object.entries(ONLINE_TEXT_EN)) {
    if (out.includes(arKey)) out = out.split(arKey).join(enVal);
  }
  return out;
}

export async function loadSavedLocale(): Promise<SupportedLocale> {
  try {
    const saved = await AsyncStorage.getItem(LOCALE_KEY);
    if (saved === "ar" || saved === "en" || saved === "fr") {
      currentLocale = saved;
      listeners.forEach((fn) => fn(saved));
    }
  } catch {}
  return currentLocale;
}

