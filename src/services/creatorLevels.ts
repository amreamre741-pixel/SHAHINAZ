import { User } from "../types";

export interface CreatorLevelInfo {
  level: number;
  xp: number;
  nextLevelXp: number;
  progress: number; // 0..1
  title: string;
  emoji: string;
  colors: [string, string];
}

export function computeCreatorLevel(user: User | null | undefined, postsCount = 0): CreatorLevelInfo {
  if (!user) {
    return {
      level: 1,
      xp: 0,
      nextLevelXp: 150,
      progress: 0,
      title: "عضو جديد",
      emoji: "✨",
      colors: ["#64748B", "#475569"],
    };
  }

  const xp =
    (user.points || 0) +
    (user.followers || 0) * 12 +
    postsCount * 35 +
    (user.verified ? 250 : 0) +
    (user.role === "ADMIN" ? 1500 : user.role === "VIP" ? 500 : 0);

  const level = Math.max(1, Math.min(99, Math.floor(Math.sqrt(xp / 45)) + 1));
  const currentFloorXp = Math.pow(level - 1, 2) * 45;
  const nextLevelXp = Math.pow(level, 2) * 45;
  const span = Math.max(1, nextLevelXp - currentFloorXp);
  const progress = Math.max(0.05, Math.min(1, (xp - currentFloorXp) / span));

  if (level >= 35 || user.role === "ADMIN") {
    return { level, xp, nextLevelXp, progress, title: "أسطورة شاهيناز", emoji: "👑", colors: ["#FDE68A", "#D97706"] };
  }
  if (level >= 20 || user.role === "VIP") {
    return { level, xp, nextLevelXp, progress, title: "نخبة VIP", emoji: "💎", colors: ["#A855F7", "#EC4899"] };
  }
  if (level >= 10) {
    return { level, xp, nextLevelXp, progress, title: "مبدع متألق", emoji: "🔥", colors: ["#F97316", "#EF4444"] };
  }
  if (level >= 5) {
    return { level, xp, nextLevelXp, progress, title: "نجم صاعد", emoji: "⭐", colors: ["#38BDF8", "#2563EB"] };
  }
  return { level, xp, nextLevelXp, progress, title: "عضو نشيط", emoji: "✨", colors: ["#34D399", "#059669"] };
}
