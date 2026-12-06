import AsyncStorage from "@react-native-async-storage/async-storage";
import { ar, type TranslationKeys } from "./ar";
import { en } from "./en";
import { fr } from "./fr";
import type { SupportedLocale } from "../types/game";

const LOCALE_KEY = "GCP_LOCALE_V1";

const DICTS: Record<SupportedLocale, TranslationKeys> = { ar, en, fr };

let currentLocale: SupportedLocale = "ar";

export const t: TranslationKeys = new Proxy({} as TranslationKeys, {
  get(_target, prop) {
    return DICTS[currentLocale][prop as keyof TranslationKeys];
  },
});

export function getLocale(): SupportedLocale {
  return currentLocale;
}

export function setLocale(locale: SupportedLocale) {
  currentLocale = locale;
  AsyncStorage.setItem(LOCALE_KEY, locale).catch(() => {});
}

export async function loadSavedLocale(): Promise<SupportedLocale> {
  try {
    const saved = await AsyncStorage.getItem(LOCALE_KEY);
    if (saved === "ar" || saved === "en" || saved === "fr") {
      currentLocale = saved;
    }
  } catch {}
  return currentLocale;
}
