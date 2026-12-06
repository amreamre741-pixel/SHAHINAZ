import { ar } from "./ar";

export type SupportedLocale = "ar";

let currentLocale: SupportedLocale = "ar";

export function getLocale(): SupportedLocale {
  return currentLocale;
}

export function setLocale(locale: SupportedLocale) {
  currentLocale = locale;
}

export const t = ar;
