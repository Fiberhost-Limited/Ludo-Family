import type { LudoGameState, LudoVariant, PlayerCareerStats, PlayerColor } from './ludoEngine.ts';

export type ClubCategory = 'Family' | 'Friends' | 'Fun' | 'Party';

export interface PublicRoomSummary {
  code: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  stake: number;
  variant: LudoVariant;
  status: 'waiting' | 'playing' | 'finished';
  createdAt: number;
}

export interface FriendEntry {
  fbId: string;
  profileId: string | null;
  name: string;
  avatarUrl: string | null;
  online: boolean;
  roomCode: string | null;
  stats: PlayerCareerStats | null;
}

export interface GoogleAccountInfo {
  googleId: string;
  name: string;
  email: string | null;
  avatarUrl: string | null;
}

export interface FriendsApiResponse {
  facebookConfigured: boolean;
  facebookConnected: boolean;
  currentUser: {
    fbId: string;
    name: string;
    avatarUrl: string | null;
  } | null;
  googleConfigured: boolean;
  googleConnected: boolean;
  googleUser: GoogleAccountInfo | null;
  onlineFriends: FriendEntry[];
  allFriends: FriendEntry[];
  error?: string;
}

export interface BuddySummary {
  profileId: string;
  name: string;
  avatarUrl: string | null;
  authProvider: 'guest' | 'facebook' | 'google';
  online: boolean;
  roomCode: string | null;
  stats: PlayerCareerStats | null;
}

export interface BuddyRequestEntry {
  id: string;
  fromProfileId: string;
  toProfileId: string;
  otherName: string;
  otherAvatarUrl: string | null;
  otherOnline: boolean;
  createdAt: number;
}

export interface ChatMessageItem {
  id: string;
  fromProfileId: string;
  toProfileId: string;
  text: string;
  timestamp: number;
}

export interface SocialOverviewResponse {
  buddies: BuddySummary[];
  incomingRequests: BuddyRequestEntry[];
  outgoingRequests: BuddyRequestEntry[];
  maxBuddies: number;
}

export interface ClubSummary {
  id: string;
  name: string;
  region: string;
  category: ClubCategory;
  ownerProfileId: string;
  ownerName: string;
  followerCount: number;
  onlineCount: number;
  isFollowing: boolean;
  accentHue: number;
  level: number;
  createdAt: number;
}

export interface ClubsApiResponse {
  clubs: ClubSummary[];
  topOwners: Array<{
    profileId: string;
    name: string;
    avatarUrl: string | null;
    followers: number;
  }>;
}

export interface RoomEmote {
  id: string;
  color: PlayerColor;
  playerName: string;
  text: string;
  timestamp: number;
}

export interface RoomSnapshot {
  code: string;
  maxPlayers: number;
  stake: number;
  variant: LudoVariant;
  hostPlayerId: string;
  yourPlayerId: string | null;
  yourColor: PlayerColor | null;
  game: LudoGameState;
  lastEmote: RoomEmote | null;
}

export type ClientMessage =
  | { type: 'presence:hello'; profileId: string }
  | {
      type: 'room:create';
      name: string;
      maxPlayers: number;
      stake: number;
      variant?: LudoVariant;
      profileId?: string;
    }
  | { type: 'room:join'; code: string; name: string; profileId?: string }
  | { type: 'room:rejoin'; code: string; playerId: string; token: string }
  | { type: 'room:toggle_ready' }
  | { type: 'room:add_bot' }
  | { type: 'room:remove_bot'; playerId: string }
  | { type: 'room:start' }
  | { type: 'game:roll' }
  | { type: 'game:move'; pawnId: number }
  | { type: 'game:emote'; text: string }
  | { type: 'chat:send'; toProfileId: string; text: string }
  | { type: 'buddy:challenge'; toProfileId: string; roomCode: string }
  | { type: 'room:rematch' }
  | { type: 'room:leave' };

export type ServerMessage =
  | { type: 'room:joined'; snapshot: RoomSnapshot; token: string; playerId: string }
  | { type: 'room:state'; snapshot: RoomSnapshot }
  | { type: 'room:error'; message: string }
  | { type: 'room:left' }
  | { type: 'game:emote'; emote: RoomEmote }
  | { type: 'chat:message'; message: ChatMessageItem }
  | { type: 'buddy:request_notify'; fromName: string }
  | { type: 'buddy:challenge_notify'; fromName: string; roomCode: string }
  | { type: 'game:sound'; kind: 'roll' | 'move' | 'capture' | 'home' | 'triple_six' | 'no_move' | 'win' };
