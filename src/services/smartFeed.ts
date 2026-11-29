import AsyncStorage from "@react-native-async-storage/async-storage";
import { Post } from "../types";

const FEED_CACHE_KEY = "shahinaz_feed_cache_v24";
const LOW_DATA_KEY = "shahinaz_low_data_mode_v24";

export function scorePostForYou(
  post: Post,
  followingUserIds: string[],
  currentUserId?: string,
  index = 0
): number {
  let score = 0;
  // Pinned & sponsored priority
  if (post.isPinned) score += 250;
  // Engagement signals
  score += (post.likes || 0) * 2.5;
  score += (post.comments?.length || 0) * 5;
  if (post.myReaction) score += 15;
  if (post.savedByMe) score += 20;
  // Rich media boost (Reels/Video & Photos rank higher)
  if (post.videoUri) score += 40;
  else if (post.imageUri) score += 22;
  if (post.poll) score += 18;
  // Author affinity & verified creator boost
  if (post.author?.id === currentUserId) score += 30;
  if (followingUserIds.includes(post.author?.id)) score += 35;
  if (post.author?.verified) score += 18;
  // Recency decay (newer items near top of source list stay fresh)
  score += Math.max(0, 45 - index * 2.2);
  return score;
}

export function rankForYouPosts(
  posts: Post[],
  followingUserIds: string[],
  currentUserId?: string
): Post[] {
  return [...posts]
    .map((post, idx) => ({
      post,
      score: scorePostForYou(post, followingUserIds, currentUserId, idx),
    }))
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.post);
}

export function rankTrendingPosts(posts: Post[]): Post[] {
  return [...posts].sort(
    (a, b) =>
      (b.likes || 0) + (b.comments?.length || 0) * 3 - ((a.likes || 0) + (a.comments?.length || 0) * 3)
  );
}

export async function saveCachedFeed(posts: Post[]): Promise<void> {
  try {
    // Keep latest 35 posts compact in AsyncStorage for instant offline/weak-4G boot
    await AsyncStorage.setItem(FEED_CACHE_KEY, JSON.stringify(posts.slice(0, 35)));
  } catch {
    // ignore storage quota errors
  }
}

export async function loadCachedFeed(): Promise<Post[]> {
  try {
    const raw = await AsyncStorage.getItem(FEED_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveLowDataMode(enabled: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(LOW_DATA_KEY, enabled ? "1" : "0");
  } catch {}
}

export async function loadLowDataMode(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(LOW_DATA_KEY)) === "1";
  } catch {
    return false;
  }
}
