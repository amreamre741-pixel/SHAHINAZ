export type UserRole = "USER" | "VIP" | "MODERATOR" | "ADMIN";

export interface User {
  id: string;
  name: string;
  username: string;
  bio: string;
  avatarEmoji: string;
  avatarUri?: string;
  verified?: boolean;
  isPrivate?: boolean;
  role?: UserRole;
  points?: number;
  frameId?: string;
  titleId?: string;
  followers: number;
  following: number;
}

export interface AdminLogItem {
  id: string;
  action: string;
  time: string;
}

export interface RolePermissions {
  canPost: boolean;
  canComment: boolean;
  canSellMarket: boolean;
  canCreateAudioRoom: boolean;
  canBoostPosts: boolean;
  canModerateContent: boolean;
}

export interface Comment {
  id: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: string;
}

export interface PollOption {
  id: string;
  label: string;
  votes: number;
}

export type ReactionEmoji = "❤️" | "🔥" | "😂" | "😮" | "😢";

export interface Post {
  id: string;
  author: User;
  content: string;
  imageUri?: string;
  videoUri?: string;
  location?: string;
  bgColor?: string;
  isSponsored?: boolean;
  isPinned?: boolean;
  myReaction?: ReactionEmoji | null;
  poll?: {
    options: PollOption[];
    votedOptionId?: string;
  };
  likes: number;
  likedByMe: boolean;
  savedByMe: boolean;
  comments: Comment[];
  createdAt: string;
}

export interface GroupItem {
  id: string;
  name: string;
  emoji: string;
  members: number;
  joined: boolean;
}

export interface Story {
  id: string;
  userId?: string;
  userName: string;
  avatarEmoji: string;
  avatarUri?: string;
  verified?: boolean;
  text?: string;
  imageUri?: string;
  bgColor?: string;
  seen: boolean;
}

export interface NotificationItem {
  id: string;
  emoji: string;
  text: string;
  time: string;
  read: boolean;
}

export interface MarketItem {
  id: string;
  sellerId?: string;
  sellerUsername?: string;
  sellerAvatarUri?: string;
  sellerVerified?: boolean;
  title: string;
  category?: string;
  description?: string;
  priceDzd: number;
  city: string;
  sellerName: string;
  phone: string;
  imageUri?: string;
  emoji: string;
  createdAt: string;
}

export interface ChatMessageItem {
  id: string;
  fromMe: boolean;
  text: string;
  imageUri?: string;
  audioUri?: string;
  durationSec?: number;
  time: string;
}

export interface ChatThread {
  id: string;
  user: User;
  lastMessage: string;
  time: string;
  unread: number;
  messages: ChatMessageItem[];
}

export interface NoteItem {
  id: string;
  userId: string;
  userName: string;
  avatarUri?: string;
  avatarEmoji: string;
  text: string;
}

export interface AudioRoom {
  id: string;
  title: string;
  hostName: string;
  hostAvatarUri?: string;
  topic: string;
  listeners: number;
  isReal?: boolean;
  speakers: { name: string; avatarUri?: string; speaking?: boolean }[];
}

export interface CodOrder {
  id: string;
  productTitle: string;
  priceDzd: number;
  deliveryFee?: number;
  status?: string;
  buyerName: string;
  phone: string;
  wilaya: string;
  createdAt: string;
}

export interface WalletTransaction {
  id: string;
  title: string;
  deltaCoins: number;
  emoji: string;
  time: string;
}

export interface DailyMissionState {
  dateKey: string;
  likesCount: number;
  commentsCount: number;
  savesCount: number;
  claimedIds: string[];
}

