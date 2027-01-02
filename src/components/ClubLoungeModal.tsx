import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  Copy,
  Crown,
  Eye,
  MailCheck,
  MessageCircle,
  Music,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Send,
  SkipBack,
  SkipForward,
  Smile,
  UserCheck,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  ClubDetailResponse,
  ClubEventItem,
  ClubLiveGame,
  RoomInspectResponse,
} from '../shared/protocol';
import type { LudoVariant } from '../shared/ludoEngine';
import { CLUB_MUSIC_TRACKS, clubMusic, getMusicTrackById } from '../services/clubMusic';
import { BOARD_THEMES } from '../services/themes';
import { HumanAvatar, pickHumanAvatarIndex } from './HumanAvatar';
import { LudoBoard } from './LudoBoard';

interface ClubLoungeModalProps {
  clubId: string;
  profileId: string;
  playerName: string;
  onClose: () => void;
  onCreateTable: (maxPlayers: number, stake: number, variant: LudoVariant) => void;
  onToast: (message: string) => void;
  onClubUpdated: () => void;
}

type LoungeTab = 'chat' | 'music' | 'events' | 'inspect' | 'members';

interface EmojiBundlePack {
  id: string;
  label: string;
  icon: string;
  stickers: string[];
}

const EMOJI_BUNDLES: EmojiBundlePack[] = [
  {
    id: 'ludo_vibes',
    label: 'Ludo Vibes',
    icon: '🎲',
    stickers: ['🎲🔥', '6️⃣👑', '😂💥', '🛡️⭐', '🏃💨', '🏆🎉'],
  },
  {
    id: 'party_pack',
    label: 'Party Pack',
    icon: '🥳',
    stickers: ['🎉🥳', '🎶💃', '🎊✨', '🪩🔥', '🎈🎈', '🎤🌟'],
  },
  {
    id: 'royal_flex',
    label: 'Royal Flex',
    icon: '👑',
    stickers: ['👑💎', '🦁🔥', '💰🪙', '🥂✨', '⚔️🏆', '🌟👑'],
  },
  {
    id: 'cheers_love',
    label: 'Cheers & Love',
    icon: '❤️',
    stickers: ['❤️😍', '🤗💕', '🙏🌸', '👏🙌', '☕😌', '💪🔥'],
  },
];

const TAB_ORDER: LoungeTab[] = ['chat', 'music', 'events', 'inspect', 'members'];

const COLOR_SWATCH: Record<string, string> = {
  red: 'bg-rose-500',
  green: 'bg-emerald-500',
  yellow: 'bg-amber-400',
  blue: 'bg-sky-500',
};

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function getBundleLabel(bundleId?: string | null): string | null {
  if (!bundleId) return null;
  return EMOJI_BUNDLES.find((b) => b.id === bundleId)?.label ?? null;
}

export const ClubLoungeModal: React.FC<ClubLoungeModalProps> = ({
  clubId,
  profileId,
  playerName,
  onClose,
  onCreateTable,
  onToast,
  onClubUpdated,
}) => {
  const [tab, setTab] = useState<LoungeTab>('chat');
  const [detail, setDetail] = useState<ClubDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Chat + Emoji Bundles
  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [showBundles, setShowBundles] = useState(false);
  const [activeBundleId, setActiveBundleId] = useState<string>(EMOJI_BUNDLES[0].id);
  const [floatingBurst, setFloatingBurst] = useState<{ id: number; text: string } | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const prevChatCountRef = useRef<number>(0);

  // Music Player
  const [localPlaying, setLocalPlaying] = useState(false);
  const [volume, setVolume] = useState(0.28);
  const [muted, setMuted] = useState(false);

  // Events
  const [showEventForm, setShowEventForm] = useState(false);
  const [eventTitle, setEventTitle] = useState('');
  const [eventMode, setEventMode] = useState<LudoVariant>('classic');
  const [eventStake, setEventStake] = useState(0);
  const [eventStartTime, setEventStartTime] = useState('Tonight 9:00 PM');
  const [eventDesc, setEventDesc] = useState('');
  const [creatingEvent, setCreatingEvent] = useState(false);

  // Live Game Inspector
  const [inspectCode, setInspectCode] = useState<string | null>(null);
  const [inspectData, setInspectData] = useState<RoomInspectResponse | null>(null);
  const [inspectError, setInspectError] = useState<string | null>(null);

  // Membership & Invitations
  const [requestingJoin, setRequestingJoin] = useState(false);
  const [invitePlayerId, setInvitePlayerId] = useState('');
  const [sendingInvite, setSendingInvite] = useState(false);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  // Touch swipe for tabs
  const swipeStartX = useRef<number | null>(null);

  const triggerBurst = useCallback((text: string) => {
    setFloatingBurst({ id: Date.now() + Math.random(), text });
  }, []);

  const fetchDetail = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/clubs/${encodeURIComponent(clubId)}?profileId=${encodeURIComponent(profileId)}`,
      );
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        setLoadError(errJson.error || 'Could not load club lounge.');
        return;
      }
      const json = (await res.json()) as ClubDetailResponse;
      setDetail(json);
      setLoadError(null);
    } catch {
      if (!detail) setLoadError('Network error while loading club lounge.');
    } finally {
      setLoading(false);
    }
  }, [clubId, profileId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void fetchDetail();
    const timer = window.setInterval(() => {
      void fetchDetail();
    }, 4000);
    return () => {
      window.clearInterval(timer);
    };
  }, [fetchDetail]);

  // Clean up music when leaving the club lounge
  useEffect(() => {
    return () => {
      clubMusic.stop();
    };
  }, []);

  // Auto-scroll chat when new messages arrive
  useEffect(() => {
    const count = detail?.chat.length ?? 0;
    if (count > prevChatCountRef.current && tab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
    prevChatCountRef.current = count;
  }, [detail?.chat.length, tab]);

  // Keep volume in sync with Web Audio engine
  useEffect(() => {
    clubMusic.setVolume(muted ? 0 : volume);
  }, [volume, muted]);

  // Poll live game inspector while open
  useEffect(() => {
    if (!inspectCode) {
      setInspectData(null);
      setInspectError(null);
      return;
    }
    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(inspectCode)}/inspect`);
        if (!res.ok) {
          if (!cancelled) setInspectError('This table is no longer active.');
          return;
        }
        const json = (await res.json()) as RoomInspectResponse;
        if (!cancelled) {
          setInspectData(json);
          setInspectError(null);
        }
      } catch {
        if (!cancelled) setInspectError('Could not fetch live board.');
      }
    };
    void poll();
    const id = window.setInterval(() => void poll(), 2000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [inspectCode]);

  const handleClose = () => {
    clubMusic.stop();
    setLocalPlaying(false);
    onClose();
  };

  const handleTabTouchStart = (e: React.TouchEvent) => {
    swipeStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTabTouchEnd = (e: React.TouchEvent) => {
    if (swipeStartX.current === null) return;
    const dx = (e.changedTouches[0]?.clientX ?? swipeStartX.current) - swipeStartX.current;
    swipeStartX.current = null;
    if (Math.abs(dx) < 55) return;
    const idx = TAB_ORDER.indexOf(tab);
    if (dx < 0 && idx < TAB_ORDER.length - 1) setTab(TAB_ORDER[idx + 1]);
    if (dx > 0 && idx > 0) setTab(TAB_ORDER[idx - 1]);
  };

  // --- Music actions ---
  const currentTrackId = detail?.musicTrackId || 'lofi_breeze';
  const currentTrack = getMusicTrackById(currentTrackId);

  const syncMusicState = async (trackId: string, playing: boolean) => {
    if (playing) {
      clubMusic.setVolume(muted ? 0 : volume);
      clubMusic.play(trackId);
      setLocalPlaying(true);
    } else {
      clubMusic.stop();
      setLocalPlaying(false);
    }
    setDetail((prev) =>
      prev
        ? {
            ...prev,
            musicTrackId: trackId,
            musicPlaying: playing,
            club: { ...prev.club, musicTrackId: trackId, musicPlaying: playing },
          }
        : prev,
    );
    try {
      await fetch(`/api/clubs/${encodeURIComponent(clubId)}/music`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId, trackId, playing }),
      });
      onClubUpdated();
    } catch {
      // Keep local audio playback smooth
    }
  };

  const handleToggleMusic = () => {
    void syncMusicState(currentTrackId, !localPlaying);
  };

  const handleStepTrack = (delta: number) => {
    const idx = CLUB_MUSIC_TRACKS.findIndex((t) => t.id === currentTrackId);
    const nextIdx = (idx + delta + CLUB_MUSIC_TRACKS.length) % CLUB_MUSIC_TRACKS.length;
    const nextTrack = CLUB_MUSIC_TRACKS[nextIdx];
    void syncMusicState(nextTrack.id, true);
  };

  // --- Chat & Emoji Bundle actions ---
  const sendChatMessage = async (text: string, emojiBundle?: string) => {
    const trimmed = text.trim();
    if (!trimmed || sendingChat) return;
    setSendingChat(true);
    try {
      const res = await fetch(`/api/clubs/${encodeURIComponent(clubId)}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileId,
          name: playerName,
          text: trimmed,
          emojiBundle: emojiBundle ?? null,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: ClubDetailResponse['chat'][number];
      };
      if (!res.ok || !json.ok) {
        onToast(json.error || 'Could not send message.');
        return;
      }
      if (json.message) {
        setDetail((prev) =>
          prev ? { ...prev, chat: [...prev.chat, json.message!] } : prev,
        );
      }
      if (emojiBundle) {
        triggerBurst(trimmed);
      } else {
        setChatInput('');
      }
    } catch {
      onToast('Network error while sending message.');
    } finally {
      setSendingChat(false);
    }
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendChatMessage(chatInput);
  };

  // --- Permission / Join Request / Invite actions ---
  const handleRequestJoin = async () => {
    setRequestingJoin(true);
    try {
      const res = await fetch(`/api/clubs/${encodeURIComponent(clubId)}/join-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId, name: playerName }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        onToast(json.error || 'Could not send join request.');
        return;
      }
      onToast('Join request sent! Waiting for host approval.');
      await fetchDetail();
      onClubUpdated();
    } catch {
      onToast('Network error sending join request.');
    } finally {
      setRequestingJoin(false);
    }
  };

  const handleRespondJoinRequest = async (requestId: string, action: 'accept' | 'reject') => {
    setBusyActionId(requestId);
    try {
      const res = await fetch(
        `/api/clubs/${encodeURIComponent(clubId)}/join-requests/${encodeURIComponent(requestId)}/respond`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ profileId, action }),
        },
      );
      const json = (await res.json()) as { ok?: boolean; error?: string; memberName?: string };
      if (!res.ok || !json.ok) {
        onToast(json.error || 'Could not update request.');
        return;
      }
      onToast(
        action === 'accept'
          ? `Accepted ${json.memberName || 'player'} into the club!`
          : 'Request rejected.',
      );
      await fetchDetail();
      onClubUpdated();
    } catch {
      onToast('Network error updating request.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleRespondInvite = async (inviteId: string, action: 'accept' | 'decline') => {
    setBusyActionId(inviteId);
    try {
      const res = await fetch(
        `/api/clubs/${encodeURIComponent(clubId)}/invites/${encodeURIComponent(inviteId)}/respond`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ profileId, action }),
        },
      );
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        onToast(json.error || 'Could not respond to invitation.');
        return;
      }
      onToast(
        action === 'accept'
          ? `You joined ${detail?.club.name || 'the club'}!`
          : 'Invitation declined.',
      );
      await fetchDetail();
      onClubUpdated();
    } catch {
      onToast('Network error responding to invite.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = invitePlayerId.trim();
    if (!target) return;
    setSendingInvite(true);
    try {
      const res = await fetch(`/api/clubs/${encodeURIComponent(clubId)}/invite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileId,
          targetProfileId: target,
          fromName: playerName,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        onToast(json.error || 'Could not send invitation.');
        return;
      }
      setInvitePlayerId('');
      onToast('Club invitation sent! They must accept to join.');
    } catch {
      onToast('Network error sending invitation.');
    } finally {
      setSendingInvite(false);
    }
  };

  // --- Event actions ---
  const handleToggleRsvp = async (ev: ClubEventItem) => {
    setBusyActionId(ev.id);
    try {
      const res = await fetch(
        `/api/clubs/${encodeURIComponent(clubId)}/events/${encodeURIComponent(ev.id)}/rsvp`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ profileId }),
        },
      );
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        attendeeCount?: number;
        isAttending?: boolean;
      };
      if (!res.ok || !json.ok) {
        onToast(json.error || 'Could not update RSVP.');
        return;
      }
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              events: prev.events.map((item) =>
                item.id === ev.id
                  ? {
                      ...item,
                      attendeeCount: json.attendeeCount ?? item.attendeeCount,
                      isAttending: json.isAttending ?? item.isAttending,
                    }
                  : item,
              ),
            }
          : prev,
      );
      onToast(json.isAttending ? `RSVP confirmed for "${ev.title}"` : `Left "${ev.title}"`);
    } catch {
      onToast('Network error updating RSVP.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (eventTitle.trim().length < 3) {
      onToast('Event title must be at least 3 characters.');
      return;
    }
    setCreatingEvent(true);
    try {
      const res = await fetch(`/api/clubs/${encodeURIComponent(clubId)}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileId,
          name: playerName,
          title: eventTitle.trim(),
          mode: eventMode,
          stake: eventStake,
          startTime: eventStartTime.trim() || 'Tonight',
          description: eventDesc.trim(),
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        onToast(json.error || 'Could not create event.');
        return;
      }
      setEventTitle('');
      setEventDesc('');
      setShowEventForm(false);
      onToast('Club event published!');
      await fetchDetail();
      onClubUpdated();
    } catch {
      onToast('Network error creating event.');
    } finally {
      setCreatingEvent(false);
    }
  };

  const handleCopyMyId = () => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(profileId).then(
        () => onToast('Your Player ID copied!'),
        () => onToast('Could not copy ID.'),
      );
    }
  };

  const club = detail?.club;
  const activeBundle =
    EMOJI_BUNDLES.find((b) => b.id === activeBundleId) ?? EMOJI_BUNDLES[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={club ? `${club.name} Club Lounge` : 'Club Lounge'}
      onClick={handleClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/68 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ios-glass-modal animate-sheet-up relative flex h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl text-white shadow-2xl sm:h-[86dvh] sm:rounded-3xl"
      >
        {/* Club Header */}
        <header
          className="relative shrink-0 border-b border-white/15 px-4 pb-3 pt-4"
          style={
            club
              ? {
                  background: `linear-gradient(145deg, hsl(${club.accentHue} 62% 36% / 0.9), hsl(${(club.accentHue + 38) % 360} 58% 18% / 0.95))`,
                }
              : undefined
          }
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-lg bg-black/35 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                  {club?.category ?? 'Club'}
                </span>
                {club && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-black/28 px-2 py-0.5 font-mono-num text-[10px] font-semibold text-white/90">
                    <Users className="h-3 w-3 text-emerald-300" />
                    {club.memberCount} members
                  </span>
                )}
                {club?.isOwner && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-amber-400/90 px-2 py-0.5 text-[10px] font-black text-[#241102]">
                    <Crown className="h-3 w-3" /> Host
                  </span>
                )}
              </div>
              <h2 className="font-display mt-1 truncate text-xl font-bold text-white drop-shadow-sm">
                {club?.name ?? 'Loading Club...'}
              </h2>
              {club && (
                <p className="truncate text-[11px] text-white/80">
                  {club.region} · Hosted by {club.ownerName}
                </p>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {/* Quick Mini Music Toggle */}
              <button
                type="button"
                onClick={handleToggleMusic}
                aria-label={localPlaying ? 'Pause club music' : 'Play club music'}
                className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-[11px] font-bold transition active:scale-95 ${
                  localPlaying
                    ? 'bg-emerald-400/95 text-[#082619] shadow'
                    : 'bg-black/32 text-white hover:bg-white/20'
                }`}
              >
                {localPlaying ? (
                  <span className="flex h-3 items-end gap-[2px]">
                    <span className="club-eq-bar h-3 w-[2.5px] rounded-full bg-current" />
                    <span
                      className="club-eq-bar h-2 w-[2.5px] rounded-full bg-current"
                      style={{ animationDelay: '0.18s' }}
                    />
                    <span
                      className="club-eq-bar h-3 w-[2.5px] rounded-full bg-current"
                      style={{ animationDelay: '0.36s' }}
                    />
                  </span>
                ) : (
                  <Music className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">{localPlaying ? 'On Air' : 'Music'}</span>
              </button>

              <button
                type="button"
                onClick={handleClose}
                aria-label="Close club lounge"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-black/32 text-white transition hover:bg-white/25"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Pending Invite Banner (if invited user hasn't accepted yet) */}
          {detail?.myInvite && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300/60 bg-amber-400/20 px-3 py-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-100">
                <MailCheck className="h-4 w-4 shrink-0 text-amber-300" />
                <span>
                  <b>{detail.myInvite.fromName}</b> invited you to join this club.
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={busyActionId === detail.myInvite.id}
                  onClick={() => void handleRespondInvite(detail.myInvite!.id, 'accept')}
                  className="cursor-pointer rounded-lg bg-emerald-400 px-3 py-1 text-[11px] font-extrabold text-[#062417] hover:bg-emerald-300 disabled:opacity-60"
                >
                  Accept
                </button>
                <button
                  type="button"
                  disabled={busyActionId === detail.myInvite.id}
                  onClick={() => void handleRespondInvite(detail.myInvite!.id, 'decline')}
                  className="cursor-pointer rounded-lg bg-white/15 px-3 py-1 text-[11px] font-bold text-white hover:bg-white/25 disabled:opacity-60"
                >
                  Decline
                </button>
              </div>
            </div>
          )}

          {/* Swipeable Tabs */}
          <nav
            aria-label="Club sections"
            className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-0.5"
          >
            {[
              { id: 'chat' as const, label: 'Chat', icon: MessageCircle, badge: 0 },
              { id: 'music' as const, label: 'Music', icon: Music, badge: localPlaying ? 1 : 0 },
              { id: 'events' as const, label: 'Events', icon: Calendar, badge: detail?.events.length ?? 0 },
              { id: 'inspect' as const, label: 'Inspect', icon: Eye, badge: detail?.liveGames.length ?? 0 },
              {
                id: 'members' as const,
                label: 'Members',
                icon: Users,
                badge: club?.isOwner ? club.pendingRequestCount : 0,
                highlight: Boolean(club?.isOwner && club.pendingRequestCount > 0),
              },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition ${
                    active
                      ? 'bg-white text-[#2b1557] shadow'
                      : 'bg-black/28 text-white/85 hover:bg-white/18'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                  {item.badge > 0 && item.id !== 'music' && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono-num text-[9px] font-extrabold leading-none ${
                        item.highlight
                          ? 'bg-amber-400 text-[#261103]'
                          : active
                            ? 'bg-purple-600/20 text-[#2b1557]'
                            : 'bg-white/20 text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                  {item.id === 'music' && localPlaying && (
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  )}
                </button>
              );
            })}
          </nav>
        </header>

        {/* Body Content */}
        <div
          className="relative flex min-h-0 flex-1 flex-col overflow-hidden"
          onTouchStart={handleTabTouchStart}
          onTouchEnd={handleTabTouchEnd}
        >
          {/* Floating Emoji Burst Overlay */}
          {floatingBurst && (
            <div
              key={floatingBurst.id}
              aria-hidden="true"
              className="pointer-events-none absolute bottom-24 left-1/2 z-30 -translate-x-1/2"
            >
              <div className="club-emoji-float rounded-2xl border border-amber-300/60 bg-purple-900/75 px-4 py-2 text-3xl shadow-2xl backdrop-blur-sm">
                {floatingBurst.text}
              </div>
            </div>
          )}

          {loading ? (
            <div className="flex flex-1 items-center justify-center text-sm text-white/75">
              Loading club lounge...
            </div>
          ) : loadError || !detail || !club ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
              <p className="text-sm text-rose-200">{loadError || 'Club not found.'}</p>
              <button
                type="button"
                onClick={handleClose}
                className="cursor-pointer rounded-xl bg-white/15 px-4 py-2 text-xs font-bold hover:bg-white/25"
              >
                Back to Clubs
              </button>
            </div>
          ) : (
            <>
              {/* ========= CHAT + EMOJI BUNDLES ========= */}
              {tab === 'chat' && (
                <div className="flex min-h-0 flex-1 flex-col">
                  <div className="scroll-quiet flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
                    {detail.chat.length === 0 ? (
                      <div className="mt-10 rounded-2xl border border-white/12 bg-black/20 p-5 text-center">
                        <p className="text-sm font-semibold text-white/90">
                          No messages in {club.name} yet
                        </p>
                        <p className="mt-1 text-xs text-white/65">
                          Say hello or drop an Emoji Bundle sticker!
                        </p>
                      </div>
                    ) : (
                      detail.chat.map((msg) => {
                        const mine = msg.senderId === profileId;
                        const bundleLabel = getBundleLabel(msg.emojiBundle);
                        return (
                          <div
                            key={msg.id}
                            className={`flex items-end gap-2 ${mine ? 'flex-row-reverse' : 'flex-row'}`}
                          >
                            <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full ring-1 ring-white/30">
                              <HumanAvatar
                                index={pickHumanAvatarIndex(msg.senderId)}
                                alt={msg.senderName}
                                className="h-full w-full"
                              />
                            </div>
                            <div
                              className={`max-w-[76%] ${mine ? 'items-end' : 'items-start'} flex flex-col`}
                            >
                              <div className="mb-0.5 flex items-center gap-1.5 text-[10px] text-white/65">
                                <span className="font-semibold text-white/85">
                                  {mine ? 'You' : msg.senderName}
                                </span>
                                <span className="font-mono-num">{formatTime(msg.timestamp)}</span>
                              </div>
                              {bundleLabel ? (
                                <div
                                  className={`rounded-2xl border px-4 py-2 text-center shadow-lg ${
                                    mine
                                      ? 'border-amber-300/60 bg-gradient-to-br from-amber-400/35 to-fuchsia-500/30'
                                      : 'border-white/25 bg-white/14'
                                  }`}
                                >
                                  <div className="text-2xl leading-none tracking-wider">
                                    {msg.text}
                                  </div>
                                  <div className="mt-1 text-[9px] font-bold uppercase tracking-wider text-amber-200/90">
                                    {bundleLabel}
                                  </div>
                                </div>
                              ) : (
                                <div
                                  className={`rounded-2xl px-3 py-2 text-xs leading-relaxed shadow ${
                                    mine
                                      ? 'rounded-br-sm bg-gradient-to-br from-amber-400 to-orange-500 font-semibold text-[#231002]'
                                      : 'rounded-bl-sm bg-white/14 text-white'
                                  }`}
                                >
                                  {msg.text}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  {/* Emoji Bundle Picker Drawer */}
                  {club.isMember && showBundles && (
                    <div className="shrink-0 border-t border-white/15 bg-[#1b0e38]/95 px-3 pb-2 pt-2.5">
                      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-2">
                        {EMOJI_BUNDLES.map((pack) => (
                          <button
                            key={pack.id}
                            type="button"
                            onClick={() => setActiveBundleId(pack.id)}
                            className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold transition ${
                              activeBundle.id === pack.id
                                ? 'bg-amber-400 text-[#231002]'
                                : 'bg-white/12 text-white/80 hover:bg-white/20'
                            }`}
                          >
                            <span>{pack.icon}</span>
                            <span>{pack.label}</span>
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                        {activeBundle.stickers.map((sticker) => (
                          <button
                            key={sticker}
                            type="button"
                            disabled={sendingChat}
                            onClick={() => void sendChatMessage(sticker, activeBundle.id)}
                            className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/10 text-xl transition hover:scale-105 hover:bg-white/20 active:scale-95 disabled:opacity-50"
                          >
                            {sticker}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Chat Composer OR Permission Gate */}
                  <div className="shrink-0 border-t border-white/15 bg-black/25 p-3">
                    {club.isMember ? (
                      <form onSubmit={handleChatSubmit} className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowBundles((v) => !v)}
                          aria-label="Toggle emoji bundles"
                          className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl transition active:scale-95 ${
                            showBundles
                              ? 'bg-amber-400 text-[#231002]'
                              : 'bg-white/14 text-amber-200 hover:bg-white/22'
                          }`}
                        >
                          <Smile className="h-5 w-5" />
                        </button>
                        <input
                          type="text"
                          maxLength={240}
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          placeholder="Write a message to your club..."
                          className="min-h-[40px] flex-1 rounded-xl border border-white/20 bg-black/30 px-3 text-xs text-white placeholder:text-white/50 outline-none focus:border-amber-300"
                        />
                        <button
                          type="submit"
                          disabled={sendingChat || !chatInput.trim()}
                          aria-label="Send message"
                          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 text-[#231002] shadow transition hover:brightness-105 active:scale-95 disabled:opacity-50"
                        >
                          <Send className="h-4 w-4" />
                        </button>
                      </form>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-white/80">
                          {club.hasPendingRequest
                            ? 'Your join request is waiting for host approval.'
                            : 'Ask the club host to approve you to chat & send emoji bundles.'}
                        </p>
                        {!club.hasPendingRequest && !detail.myInvite && (
                          <button
                            type="button"
                            disabled={requestingJoin}
                            onClick={() => void handleRequestJoin()}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-[#231002] hover:bg-amber-300 disabled:opacity-60"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            <span>{requestingJoin ? 'Sending...' : 'Request to Join'}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ========= MUSIC DECK ========= */}
              {tab === 'music' && (
                <div className="scroll-quiet flex-1 space-y-4 overflow-y-auto p-4">
                  <section
                    className={`relative overflow-hidden rounded-3xl border border-white/25 bg-gradient-to-br ${currentTrack.accent} p-5 shadow-xl`}
                  >
                    <div className="absolute inset-0 bg-black/28" />
                    <div className="relative flex items-center justify-between gap-3">
                      <div>
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-black/35 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white/95">
                          <Music className="h-3 w-3" />
                          <span>{localPlaying ? 'Playing Now' : 'Club DJ Deck'}</span>
                        </span>
                        <h3 className="font-display mt-2 text-2xl font-bold text-white">
                          {currentTrack.title}
                        </h3>
                        <p className="text-xs text-white/85">
                          {currentTrack.mood} · {currentTrack.bpm} BPM
                        </p>
                      </div>

                      {/* Visualizer Bars */}
                      <div className="flex h-12 items-end gap-1 rounded-2xl bg-black/30 px-3 py-2">
                        {[0, 0.15, 0.3, 0.1, 0.25].map((delay, idx) => (
                          <span
                            key={idx}
                            className={`w-1.5 rounded-full bg-white ${
                              localPlaying ? 'club-eq-bar h-8' : 'h-2 opacity-50'
                            }`}
                            style={{ animationDelay: `${delay}s` }}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Controls */}
                    <div className="relative mt-5 flex items-center justify-center gap-4">
                      <button
                        type="button"
                        onClick={() => handleStepTrack(-1)}
                        aria-label="Previous track"
                        className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-black/35 text-white transition hover:bg-black/50 active:scale-95"
                      >
                        <SkipBack className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleMusic}
                        aria-label={localPlaying ? 'Pause music' : 'Play music'}
                        className="flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-white text-[#241046] shadow-xl transition hover:scale-105 active:scale-95"
                      >
                        {localPlaying ? (
                          <Pause className="h-6 w-6 fill-current" />
                        ) : (
                          <Play className="ml-0.5 h-6 w-6 fill-current" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStepTrack(1)}
                        aria-label="Next track"
                        className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-black/35 text-white transition hover:bg-black/50 active:scale-95"
                      >
                        <SkipForward className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Volume Slider */}
                    <div className="relative mt-4 flex items-center gap-2.5 rounded-2xl bg-black/28 px-3 py-2">
                      <button
                        type="button"
                        onClick={() => setMuted((m) => !m)}
                        aria-label={muted ? 'Unmute' : 'Mute'}
                        className="cursor-pointer text-white/90 hover:text-white"
                      >
                        {muted || volume === 0 ? (
                          <VolumeX className="h-4 w-4" />
                        ) : (
                          <Volume2 className="h-4 w-4" />
                        )}
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={0.6}
                        step={0.02}
                        value={muted ? 0 : volume}
                        onChange={(e) => {
                          setMuted(false);
                          setVolume(Number(e.target.value));
                        }}
                        aria-label="Music volume"
                        className="h-1.5 flex-1 cursor-pointer accent-amber-300"
                      />
                      <span className="w-9 text-right font-mono-num text-[10px] font-bold text-white/90">
                        {Math.round(((muted ? 0 : volume) / 0.6) * 100)}%
                      </span>
                    </div>
                  </section>

                  {/* Track List */}
                  <div className="space-y-2">
                    <h4 className="px-1 text-xs font-bold uppercase tracking-wider text-white/70">
                      Club Lounge Tracks
                    </h4>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {CLUB_MUSIC_TRACKS.map((track) => {
                        const selected = track.id === currentTrackId;
                        return (
                          <button
                            key={track.id}
                            type="button"
                            onClick={() => void syncMusicState(track.id, true)}
                            className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3 text-left transition active:scale-[0.99] ${
                              selected
                                ? 'border-amber-300/70 bg-white/18 shadow-lg'
                                : 'border-white/12 bg-black/22 hover:bg-white/12'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div
                                className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${track.accent} text-white shadow`}
                              >
                                {selected && localPlaying ? (
                                  <Pause className="h-4 w-4 fill-current" />
                                ) : (
                                  <Play className="ml-0.5 h-4 w-4 fill-current" />
                                )}
                              </div>
                              <div>
                                <div className="text-xs font-bold text-white">{track.title}</div>
                                <div className="text-[10px] text-white/70">
                                  {track.mood} · {track.bpm} BPM
                                </div>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* ========= CLUB EVENTS ========= */}
              {tab === 'events' && (
                <div className="scroll-quiet flex-1 space-y-3 overflow-y-auto p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg font-bold text-white">Club Events</h3>
                      <p className="text-[11px] text-white/70">
                        RSVP to tournaments & special family nights
                      </p>
                    </div>
                    {club.isMember && (
                      <button
                        type="button"
                        onClick={() => setShowEventForm((v) => !v)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-amber-400 px-3 py-2 text-xs font-extrabold text-[#231002] shadow transition hover:bg-amber-300 active:scale-95"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>{showEventForm ? 'Close' : 'Create'}</span>
                      </button>
                    )}
                  </div>

                  {showEventForm && club.isMember && (
                    <form
                      onSubmit={handleCreateEvent}
                      className="space-y-2.5 rounded-2xl border border-amber-300/40 bg-black/30 p-3.5"
                    >
                      <input
                        type="text"
                        maxLength={48}
                        value={eventTitle}
                        onChange={(e) => setEventTitle(e.target.value)}
                        placeholder="Event title (e.g. Friday Ludo Showdown)"
                        className="min-h-[38px] w-full rounded-xl border border-white/20 bg-black/35 px-3 text-xs text-white placeholder:text-white/45 outline-none focus:border-amber-300"
                      />
                      <div className="grid grid-cols-3 gap-2">
                        <select
                          value={eventMode}
                          onChange={(e) => setEventMode(e.target.value as LudoVariant)}
                          className="min-h-[36px] rounded-xl border border-white/20 bg-[#27164c] px-2 text-xs text-white outline-none"
                        >
                          <option value="classic">Classic</option>
                          <option value="quick">Quick</option>
                          <option value="team">2v2 Team</option>
                        </select>
                        <select
                          value={eventStake}
                          onChange={(e) => setEventStake(Number(e.target.value))}
                          className="min-h-[36px] rounded-xl border border-white/20 bg-[#27164c] px-2 text-xs text-white outline-none"
                        >
                          <option value={0}>Free</option>
                          <option value={100}>100 Coins</option>
                          <option value={500}>500 Coins</option>
                          <option value={1000}>1,000 Coins</option>
                        </select>
                        <input
                          type="text"
                          maxLength={32}
                          value={eventStartTime}
                          onChange={(e) => setEventStartTime(e.target.value)}
                          placeholder="Time"
                          className="min-h-[36px] rounded-xl border border-white/20 bg-black/35 px-2 text-xs text-white placeholder:text-white/45 outline-none"
                        />
                      </div>
                      <input
                        type="text"
                        maxLength={120}
                        value={eventDesc}
                        onChange={(e) => setEventDesc(e.target.value)}
                        placeholder="Short description (optional)"
                        className="min-h-[36px] w-full rounded-xl border border-white/20 bg-black/35 px-3 text-xs text-white placeholder:text-white/45 outline-none"
                      />
                      <button
                        type="submit"
                        disabled={creatingEvent}
                        className="w-full cursor-pointer rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 py-2 text-xs font-extrabold text-[#231002] disabled:opacity-60"
                      >
                        {creatingEvent ? 'Publishing...' : 'Publish Event'}
                      </button>
                    </form>
                  )}

                  {detail.events.length === 0 ? (
                    <div className="rounded-2xl bg-black/22 p-6 text-center text-xs text-white/75">
                      No upcoming events yet.
                    </div>
                  ) : (
                    detail.events.map((ev) => (
                      <article
                        key={ev.id}
                        className="rounded-2xl border border-white/15 bg-black/26 p-3.5 shadow"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded-md bg-fuchsia-500/35 px-2 py-0.5 text-[10px] font-bold uppercase text-fuchsia-100">
                                {ev.mode === 'team' ? '2v2 Team' : ev.mode}
                              </span>
                              <span className="rounded-md bg-amber-400/25 px-2 py-0.5 font-mono-num text-[10px] font-bold text-amber-200">
                                {ev.stake > 0 ? `${ev.stake} Coins` : 'Free Entry'}
                              </span>
                              <span className="text-[10px] font-semibold text-emerald-200">
                                {ev.startTime}
                              </span>
                            </div>
                            <h4 className="mt-1.5 text-sm font-bold text-white">{ev.title}</h4>
                            {ev.description && (
                              <p className="mt-0.5 text-xs text-white/75">{ev.description}</p>
                            )}
                            <p className="mt-1 text-[10px] text-white/60">
                              By {ev.createdBy} · {ev.attendeeCount} going
                            </p>
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busyActionId === ev.id}
                            onClick={() => void handleToggleRsvp(ev)}
                            className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition active:scale-[0.98] disabled:opacity-60 ${
                              ev.isAttending
                                ? 'border border-emerald-300/50 bg-emerald-500/25 text-emerald-100'
                                : 'bg-white/14 text-white hover:bg-white/24'
                            }`}
                          >
                            {ev.isAttending ? <Check className="h-3.5 w-3.5" /> : <Calendar className="h-3.5 w-3.5" />}
                            <span>{ev.isAttending ? 'Going' : 'Join Event'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleClose();
                              onCreateTable(4, ev.stake, ev.mode);
                            }}
                            className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-amber-400 py-2 text-xs font-extrabold text-[#231002] transition hover:bg-amber-300 active:scale-[0.98]"
                          >
                            <Play className="h-3.5 w-3.5 fill-current" />
                            <span>Start Table</span>
                          </button>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              )}

              {/* ========= LIVE GAME INSPECT ========= */}
              {tab === 'inspect' && (
                <div className="scroll-quiet flex-1 space-y-3 overflow-y-auto p-4">
                  {inspectCode ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setInspectCode(null)}
                          className="cursor-pointer rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold hover:bg-white/25"
                        >
                          ← Back to Tables
                        </button>
                        <div className="inline-flex items-center gap-1.5 rounded-xl bg-black/30 px-2.5 py-1 font-mono-num text-[11px] font-bold text-amber-200">
                          <Eye className="h-3.5 w-3.5" />
                          <span>Room {inspectCode}</span>
                        </div>
                      </div>

                      {inspectError ? (
                        <div className="rounded-2xl border border-rose-300/35 bg-rose-500/20 p-6 text-center text-xs text-rose-100">
                          {inspectError}
                        </div>
                      ) : !inspectData ? (
                        <div className="rounded-2xl bg-black/22 p-8 text-center text-xs text-white/75">
                          Connecting to live board...
                        </div>
                      ) : (
                        <>
                          <div className="mx-auto w-full max-w-[360px] overflow-hidden rounded-2xl border border-white/20 bg-black/25 p-2 shadow-xl">
                            <LudoBoard
                              game={inspectData.game}
                              theme={BOARD_THEMES[0]}
                              compactPreview
                            />
                          </div>

                          <div className="grid grid-cols-3 gap-2 text-center">
                            <div className="rounded-xl bg-black/25 p-2">
                              <div className="text-[10px] text-white/65">Status</div>
                              <div className="text-xs font-bold uppercase text-emerald-300">
                                {inspectData.status}
                              </div>
                            </div>
                            <div className="rounded-xl bg-black/25 p-2">
                              <div className="text-[10px] text-white/65">Turn</div>
                              <div className="font-mono-num text-xs font-bold text-white">
                                #{inspectData.game.turnNumber}
                              </div>
                            </div>
                            <div className="rounded-xl bg-black/25 p-2">
                              <div className="text-[10px] text-white/65">Stake</div>
                              <div className="font-mono-num text-xs font-bold text-amber-200">
                                {inspectData.stake > 0 ? `${inspectData.stake}` : 'Free'}
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            {inspectData.game.players.map((p, idx) => {
                              const homeCount = p.pawns.filter((pw) => pw.step >= 56).length;
                              const isTurn = idx === inspectData.game.turnIndex && inspectData.game.status === 'playing';
                              return (
                                <div
                                  key={p.id}
                                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                                    isTurn
                                      ? 'border-amber-300/80 bg-amber-400/18'
                                      : 'border-white/12 bg-black/22'
                                  }`}
                                >
                                  <div className="flex min-w-0 items-center gap-2">
                                    <span
                                      className={`h-3 w-3 shrink-0 rounded-full ${COLOR_SWATCH[p.color] || 'bg-white'}`}
                                    />
                                    <span className="truncate text-xs font-semibold text-white">
                                      {p.name}
                                    </span>
                                  </div>
                                  <span className="shrink-0 font-mono-num text-[10px] text-white/80">
                                    {homeCount}/4 home
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h3 className="font-display text-lg font-bold text-white">
                            Live Game Inspect
                          </h3>
                          <p className="text-[11px] text-white/70">
                            Watch active tables live without interrupting the match
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void fetchDetail()}
                          aria-label="Refresh live games"
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-white/14 text-white hover:bg-white/24"
                        >
                          <RefreshCw className="h-4 w-4" />
                        </button>
                      </div>

                      {detail.liveGames.length === 0 ? (
                        <div className="mt-4 rounded-2xl border border-white/12 bg-black/22 p-6 text-center">
                          <Eye className="mx-auto h-7 w-7 text-white/50" />
                          <p className="mt-2 text-xs font-semibold text-white/90">
                            No active tables right now
                          </p>
                          <p className="mt-1 text-[11px] text-white/65">
                            Start a table so club members can inspect and cheer live!
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              handleClose();
                              onCreateTable(4, 0, 'classic');
                            }}
                            className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-[#231002]"
                          >
                            <Play className="h-3.5 w-3.5 fill-current" />
                            <span>Host a Table</span>
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {detail.liveGames.map((g: ClubLiveGame) => (
                            <div
                              key={g.code}
                              className="flex items-center justify-between gap-3 rounded-2xl border border-white/15 bg-black/26 p-3"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className={`rounded-md px-1.5 py-0.5 text-[9px] font-black uppercase ${
                                      g.status === 'playing'
                                        ? 'bg-emerald-400 text-[#052617]'
                                        : 'bg-sky-400 text-[#041d2f]'
                                    }`}
                                  >
                                    {g.status === 'playing' ? 'LIVE' : 'WAIT'}
                                  </span>
                                  <span className="font-mono-num text-xs font-bold text-amber-200">
                                    #{g.code}
                                  </span>
                                  <span className="text-[10px] uppercase text-white/65">
                                    {g.variant}
                                  </span>
                                </div>
                                <p className="mt-1 truncate text-xs font-semibold text-white">
                                  Host: {g.hostName}
                                </p>
                                <p className="font-mono-num text-[10px] text-white/70">
                                  {g.playerCount}/{g.maxPlayers} players · Turn {g.turnNumber} ·{' '}
                                  {g.stake > 0 ? `${g.stake} coins` : 'Free'}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setInspectCode(g.code)}
                                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-b from-sky-300 to-indigo-500 px-3 py-2 text-xs font-extrabold text-white shadow transition hover:brightness-110 active:scale-95"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>Inspect</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* ========= MEMBERS, JOIN REQUESTS & INVITES ========= */}
              {tab === 'members' && (
                <div className="scroll-quiet flex-1 space-y-4 overflow-y-auto p-4">
                  {/* Your ID Share Strip */}
                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/15 bg-black/25 px-3 py-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-white/65">
                        Your Player ID (for invites)
                      </div>
                      <div className="truncate font-mono-num text-xs font-bold text-amber-200">
                        {profileId}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyMyId}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1.5 text-[10px] font-bold hover:bg-white/25"
                    >
                      <Copy className="h-3 w-3" /> Copy
                    </button>
                  </div>

                  {/* Non-member Join Request Card */}
                  {!club.isMember && !detail.myInvite && (
                    <section className="rounded-2xl border border-amber-300/45 bg-amber-400/12 p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="text-xs font-bold text-amber-100">
                            Membership Requires Approval
                          </h4>
                          <p className="mt-0.5 text-[11px] text-white/75">
                            {club.hasPendingRequest
                              ? 'Your request was sent to the club host. Wait for acceptance.'
                              : 'Send a request — the host must accept before you are added.'}
                          </p>
                        </div>
                        {club.hasPendingRequest ? (
                          <span className="rounded-xl bg-amber-400/30 px-3 py-1.5 text-[11px] font-bold text-amber-100">
                            Pending
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={requestingJoin}
                            onClick={() => void handleRequestJoin()}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-[#231002] hover:bg-amber-300 disabled:opacity-60"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            <span>{requestingJoin ? 'Sending...' : 'Request to Join'}</span>
                          </button>
                        )}
                      </div>
                    </section>
                  )}

                  {/* Host: Pending Join Requests Queue */}
                  {club.isOwner && detail.pendingRequests.length > 0 && (
                    <section className="space-y-2 rounded-2xl border border-amber-300/50 bg-amber-500/15 p-3.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
                        <UserCheck className="h-4 w-4" />
                        <span>Join Requests ({detail.pendingRequests.length})</span>
                      </div>
                      {detail.pendingRequests.map((reqItem) => (
                        <div
                          key={reqItem.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-black/30 px-3 py-2"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full ring-1 ring-amber-300/60">
                              <HumanAvatar
                                index={pickHumanAvatarIndex(reqItem.profileId)}
                                alt={reqItem.name}
                                className="h-full w-full"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-xs font-bold text-white">
                                {reqItem.name}
                              </div>
                              <div className="truncate font-mono-num text-[9px] text-white/60">
                                {reqItem.profileId}
                              </div>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyActionId === reqItem.id}
                              onClick={() => void handleRespondJoinRequest(reqItem.id, 'accept')}
                              className="cursor-pointer rounded-lg bg-emerald-400 px-2.5 py-1 text-[11px] font-extrabold text-[#062417] hover:bg-emerald-300 disabled:opacity-60"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              disabled={busyActionId === reqItem.id}
                              onClick={() => void handleRespondJoinRequest(reqItem.id, 'reject')}
                              className="cursor-pointer rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-500/40 disabled:opacity-60"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                    </section>
                  )}

                  {/* Invite by Player ID (members/host can invite; target MUST accept) */}
                  {club.isMember && (
                    <form
                      onSubmit={handleSendInvite}
                      className="space-y-2 rounded-2xl border border-white/15 bg-black/22 p-3.5"
                    >
                      <label
                        htmlFor="club-invite-id"
                        className="block text-xs font-bold text-white"
                      >
                        Invite Player by ID (Requires their acceptance)
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="club-invite-id"
                          type="text"
                          value={invitePlayerId}
                          onChange={(e) => setInvitePlayerId(e.target.value)}
                          placeholder="Paste friend's Player ID..."
                          className="min-h-[38px] flex-1 rounded-xl border border-white/20 bg-black/30 px-3 font-mono-num text-xs text-white placeholder:text-white/45 outline-none focus:border-amber-300"
                        />
                        <button
                          type="submit"
                          disabled={sendingInvite || !invitePlayerId.trim()}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-gradient-to-b from-fuchsia-400 to-purple-600 px-3.5 text-xs font-bold text-white shadow disabled:opacity-50"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          <span>{sendingInvite ? '...' : 'Invite'}</span>
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Approved Members List */}
                  <div className="space-y-2">
                    <h4 className="px-1 text-xs font-bold uppercase tracking-wider text-white/70">
                      Approved Members ({detail.members.length})
                    </h4>
                    <div className="space-y-1.5">
                      {detail.members.map((m) => (
                        <div
                          key={m.profileId}
                          className="flex items-center justify-between gap-2 rounded-2xl border border-white/12 bg-black/20 px-3 py-2"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div className="relative h-9 w-9 shrink-0">
                              <div className="h-full w-full overflow-hidden rounded-full ring-1 ring-white/30">
                                <HumanAvatar
                                  index={pickHumanAvatarIndex(m.profileId)}
                                  imageUrl={m.avatarUrl}
                                  alt={m.name}
                                  className="h-full w-full"
                                />
                              </div>
                              <span
                                className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-[#231043] ${
                                  m.online ? 'bg-emerald-400' : 'bg-white/35'
                                }`}
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-xs font-bold text-white">
                                  {m.name}
                                </span>
                                {m.role === 'owner' && (
                                  <span className="inline-flex items-center gap-0.5 rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-[#231002]">
                                    <Crown className="h-2.5 w-2.5" /> Host
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-white/60">
                                {m.online ? 'Online' : 'Offline'}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
