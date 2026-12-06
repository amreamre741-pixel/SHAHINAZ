const SUFFIXES = [
  "",
  "K",
  "M",
  "B",
  "T",
  "Qa",
  "Qi",
  "Sx",
  "Sp",
  "Oc",
  "No",
  "Dc",
  "Ud",
  "Dd",
  "Td",
  "Qad",
  "Qid",
  "Sxd",
];

export function formatCash(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return "$0.00";
  if (num < 10) return `$${num.toFixed(2)}`;
  if (num < 1000) return `$${num.toFixed(1)}`;

  const tier = Math.min(
    SUFFIXES.length - 1,
    Math.floor(Math.log10(num) / 3)
  );
  const scaled = num / Math.pow(10, tier * 3);
  return `$${scaled.toFixed(2)}${SUFFIXES[tier]}`;
}

export function formatMult(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return "1.00x";
  return `${num.toFixed(2)}x`;
}

export function formatCountdown(totalSec) {
  const sec = Math.max(0, Math.floor(Number(totalSec) || 0));
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}
