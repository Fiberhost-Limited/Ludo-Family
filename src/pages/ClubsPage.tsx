import React, { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  Crown,
  Flame,
  Globe,
  Heart,
  MailCheck,
  MessageCircle,
  Music,
  Play,
  Plus,
  Search,
  ShoppingBag,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type {
  ClubCategory,
  ClubInviteEntry,
  ClubsApiResponse,
  ClubSummary,
} from '../shared/protocol';
import type { LudoVariant } from '../shared/ludoEngine';
import { HumanAvatar, pickHumanAvatarIndex } from '../components/HumanAvatar';
import { ClubLoungeModal } from '../components/ClubLoungeModal';

interface ClubsPageProps {
  profileId: string;
  playerName: string;
  onOpenShop: () => void;
  onOpenOnline: (variant?: LudoVariant) => void;
  onCreateTable: (maxPlayers: number, stake: number, variant: LudoVariant) => void;
  onToast: (message: string) => void;
}

const REGIONS = ['Global', 'Bangladesh', 'India', 'Pakistan', 'Saudi Arabia', 'UK', 'USA'];
const CATEGORIES: ClubCategory[] = ['Family', 'Friends', 'Fun', 'Party'];

export const ClubsPage: React.FC<ClubsPageProps> = ({
  profileId,
  playerName,
  onOpenShop,
  onOpenOnline,
  onCreateTable,
  onToast,
}) => {
  const [tab, setTab] = useState<'explore' | 'hot' | 'my'>('explore');
  const [mySub, setMySub] = useState<'followed' | 'recents'>('followed');
  const [region, setRegion] = useState('Global');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [data, setData] = useState<ClubsApiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [clubName, setClubName] = useState('');
  const [clubRegion, setClubRegion] = useState('Bangladesh');
  const [clubCategory, setClubCategory] = useState<ClubCategory>('Family');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);
  const [respondingInviteId, setRespondingInviteId] = useState<string | null>(null);

  const loadClubs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        profileId,
        mode: tab,
        region,
        mySub,
      });
      if (query.trim()) params.set('q', query.trim());
      const res = await fetch(`/api/clubs?${params.toString()}`);
      if (res.ok) {
        const json = (await res.json()) as ClubsApiResponse;
        setData(json);
      }
    } catch {
      // Offline gracefully
    } finally {
      setLoading(false);
    }
  }, [profileId, tab, region, mySub, query]);

  useEffect(() => {
    void loadClubs();
  }, [loadClubs]);

  const handleToggleFollow = async (club: ClubSummary) => {
    try {
      const res = await fetch(`/api/clubs/${encodeURIComponent(club.id)}/follow`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId }),
      });
      if (!res.ok) return;
      const json = (await res.json()) as { followerCount: number; isFollowing: boolean };
      setData((prev) =>
        prev
          ? {
              ...prev,
              clubs: prev.clubs.map((c) =>
                c.id === club.id
                  ? { ...c, followerCount: json.followerCount, isFollowing: json.isFollowing }
                  : c,
              ),
            }
          : prev,
      );
      onToast(json.isFollowing ? `Followed ${club.name}` : `Unfollowed ${club.name}`);
    } catch {
      onToast('Could not update follow state.');
    }
  };

  const handleOpenLounge = (club: ClubSummary) => {
    setSelectedClubId(club.id);
    void fetch(`/api/clubs/${encodeURIComponent(club.id)}/visit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileId }),
    }).catch(() => {
      // Non-blocking
    });
  };

  const handleRespondTopInvite = async (invite: ClubInviteEntry, action: 'accept' | 'decline') => {
    setRespondingInviteId(invite.id);
    try {
      const res = await fetch(
        `/api/clubs/${encodeURIComponent(invite.clubId)}/invites/${encodeURIComponent(invite.id)}/respond`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ profileId, action }),
        },
      );
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        onToast(json.error || 'Could not update invitation.');
        return;
      }
      onToast(
        action === 'accept'
          ? `Joined ${invite.clubName}!`
          : `Declined invitation from ${invite.clubName}.`,
      );
      void loadClubs();
    } catch {
      onToast('Network error updating invitation.');
    } finally {
      setRespondingInviteId(null);
    }
  };

  const handleVisitAndPlay = async (club: ClubSummary) => {
    try {
      await fetch(`/api/clubs/${encodeURIComponent(club.id)}/visit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId }),
      });
    } catch {
      // Non-blocking
    }
    onCreateTable(4, 0, 'classic');
  };

  const handleCreateClub = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    const trimmed = clubName.trim();
    if (trimmed.length < 3) {
      setCreateError('Club name must be at least 3 characters.');
      return;
    }
    setCreating(true);
    try {
      const res = await fetch('/api/clubs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileId,
          ownerName: playerName,
          name: trimmed,
          region: clubRegion,
          category: clubCategory,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setCreateError(json.error || 'Could not create club.');
        return;
      }
      setClubName('');
      setShowCreate(false);
      setTab('my');
      setMySub('followed');
      onToast(`Created "${trimmed}" club!`);
      void loadClubs();
    } catch {
      setCreateError('Network error while creating club.');
    } finally {
      setCreating(false);
    }
  };

  const clubs = data?.clubs ?? [];
  const topOwners = data?.topOwners ?? [];
  const myInvites = data?.myInvites ?? [];

  return (
    <div className="mx-auto min-h-[calc(100dvh-110px)] w-full max-w-4xl overflow-x-clip px-3 pb-28 pt-3 sm:px-6 lg:pb-12 lg:pt-5">
      {/* Top Club Banner & Quick Utilities */}
      <section className="ios-glass relative overflow-hidden rounded-3xl border border-white/25 p-4 shadow-xl">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-fuchsia-500/25 via-purple-700/15 to-amber-400/15" />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-200">
              <Crown className="h-3.5 w-3.5" />
              <span>Ludo Family Clubs</span>
            </p>
            <h1 className="font-display mt-0.5 text-2xl font-bold text-white sm:text-3xl">
              Clubs Hub
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenShop}
              className="flex cursor-pointer flex-col items-center gap-0.5 rounded-2xl bg-white/12 px-2.5 py-1.5 text-[10px] font-bold text-white transition hover:bg-white/22 active:scale-95"
            >
              <ShoppingBag className="h-4 w-4 text-amber-200" />
              <span>Store</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('hot')}
              className="flex cursor-pointer flex-col items-center gap-0.5 rounded-2xl bg-white/12 px-2.5 py-1.5 text-[10px] font-bold text-white transition hover:bg-white/22 active:scale-95"
            >
              <Trophy className="h-4 w-4 text-amber-300" />
              <span>Top</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenOnline('team')}
              className="flex cursor-pointer flex-col items-center gap-0.5 rounded-2xl bg-white/12 px-2.5 py-1.5 text-[10px] font-bold text-white transition hover:bg-white/22 active:scale-95"
            >
              <Calendar className="h-4 w-4 text-pink-200" />
              <span>2v2</span>
            </button>
          </div>
        </div>

        {/* Main Explore / Hot / My Tabs + Search toggle */}
        <div className="relative mt-4 flex items-center gap-2">
          <div className="grid flex-1 grid-cols-3 gap-1 rounded-2xl bg-black/28 p-1">
            <button
              type="button"
              onClick={() => setTab('explore')}
              className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
                tab === 'explore'
                  ? 'bg-gradient-to-b from-fuchsia-400 to-purple-600 text-white shadow-md'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              <span>Explore</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('hot')}
              className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
                tab === 'hot'
                  ? 'bg-gradient-to-b from-amber-300 to-orange-500 text-[#261103] shadow-md'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              <span>Hot</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('my')}
              className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
                tab === 'my'
                  ? 'bg-gradient-to-b from-rose-400 to-pink-600 text-white shadow-md'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              <Heart className="h-3.5 w-3.5" />
              <span>My</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Search clubs"
            className={`flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-2xl transition active:scale-95 ${
              searchOpen ? 'bg-amber-400 text-[#1a130b]' : 'bg-white/15 text-white hover:bg-white/25'
            }`}
          >
            {searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
          </button>
        </div>

        {searchOpen && (
          <div className="relative mt-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/55" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search club name, host, or region..."
              className="min-h-[42px] w-full rounded-xl border border-white/20 bg-black/30 pl-9 pr-3 text-xs text-white placeholder:text-white/50 outline-none focus:border-amber-300"
            />
          </div>
        )}
      </section>

      {/* Pending Club Invitations (User must Accept or Decline) */}
      {myInvites.length > 0 && (
        <section className="mt-4 space-y-2 rounded-3xl border border-amber-300/55 bg-amber-400/18 p-3.5 shadow-lg">
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
            <MailCheck className="h-4 w-4" />
            <span>Club Invitations ({myInvites.length})</span>
          </div>
          {myInvites.map((inv) => (
            <div
              key={inv.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-black/30 px-3 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-white">{inv.clubName}</p>
                <p className="truncate text-[10px] text-white/75">
                  Invited by {inv.fromName}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={respondingInviteId === inv.id}
                  onClick={() => void handleRespondTopInvite(inv, 'accept')}
                  className="cursor-pointer rounded-xl bg-emerald-400 px-3 py-1.5 text-[11px] font-extrabold text-[#062417] hover:bg-emerald-300 disabled:opacity-60"
                >
                  Accept
                </button>
                <button
                  type="button"
                  disabled={respondingInviteId === inv.id}
                  onClick={() => void handleRespondTopInvite(inv, 'decline')}
                  className="cursor-pointer rounded-xl bg-white/15 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-white/25 disabled:opacity-60"
                >
                  Decline
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Sub-controls: My -> Followed / Recents OR Explore/Hot -> Region filter */}
      {tab === 'my' ? (
        <div className="mt-4 flex justify-center">
          <div className="inline-flex gap-1 rounded-2xl bg-black/28 p-1">
            <button
              type="button"
              onClick={() => setMySub('followed')}
              className={`min-h-[34px] cursor-pointer rounded-xl px-5 text-xs font-bold transition ${
                mySub === 'followed'
                  ? 'bg-gradient-to-b from-violet-400 to-purple-600 text-white shadow'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              Followed
            </button>
            <button
              type="button"
              onClick={() => setMySub('recents')}
              className={`min-h-[34px] cursor-pointer rounded-xl px-5 text-xs font-bold transition ${
                mySub === 'recents'
                  ? 'bg-gradient-to-b from-violet-400 to-purple-600 text-white shadow'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              Recents
            </button>
          </div>
        </div>
      ) : (
        <div className="no-scrollbar mt-4 flex gap-1.5 overflow-x-auto pb-1">
          {REGIONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRegion(r)}
              className={`min-h-[32px] shrink-0 cursor-pointer rounded-xl px-3 text-xs font-semibold transition ${
                region === r
                  ? 'bg-amber-400 text-[#1a130b] shadow-sm'
                  : 'bg-white/12 text-white/80 hover:bg-white/20'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      )}

      {/* Top Creators Strip (only shown on Explore/Hot when real clubs exist) */}
      {tab !== 'my' && topOwners.length > 0 && (
        <section className="mt-4 rounded-3xl border border-white/15 bg-black/22 p-3.5">
          <div className="mb-2 flex items-center justify-between text-xs font-bold text-amber-200">
            <span className="inline-flex items-center gap-1.5">
              <Crown className="h-3.5 w-3.5" />
              <span>Top Club Hosts</span>
            </span>
          </div>
          <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
            {topOwners.map((owner, idx) => (
              <div
                key={owner.profileId}
                className="flex w-[76px] shrink-0 flex-col items-center gap-1 text-center"
              >
                <div className="relative h-12 w-12">
                  <div className="h-full w-full overflow-hidden rounded-full ring-2 ring-amber-300/80">
                    <HumanAvatar
                      index={pickHumanAvatarIndex(owner.profileId)}
                      imageUrl={owner.avatarUrl}
                      alt={owner.name}
                      className="h-full w-full"
                    />
                  </div>
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-amber-400 px-1.5 font-mono-num text-[9px] font-black text-[#261103]">
                    #{idx + 1}
                  </span>
                </div>
                <span className="w-full truncate text-[10px] font-semibold text-white">
                  {owner.name}
                </span>
                <span className="font-mono-num text-[9px] text-white/65">
                  {owner.followers} followers
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Clubs 2-Column Grid */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {/* + Create my Club card */}
        <button
          type="button"
          onClick={() => {
            setCreateError(null);
            setShowCreate(true);
          }}
          className="group flex min-h-[168px] cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-fuchsia-300/60 bg-gradient-to-br from-purple-700/55 via-fuchsia-700/40 to-indigo-800/55 p-4 text-center shadow-lg transition hover:brightness-110 active:scale-[0.98]"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/20 text-white shadow-inner ring-1 ring-white/40 transition group-hover:scale-105">
            <Plus className="h-6 w-6 stroke-[2.8]" />
          </span>
          <span className="font-display text-sm font-bold text-white">
            Create my Club
          </span>
          <span className="text-[10px] text-white/75">Host your family & friends</span>
        </button>

        {!data && loading && [0, 1].map((idx) => (
          <div
            key={`club-skeleton-${idx}`}
            aria-hidden="true"
            className="min-h-[168px] animate-pulse rounded-3xl border border-white/10 bg-white/8"
          />
        ))}

        {clubs.map((club) => (
          <div
            key={club.id}
            className="flex min-h-[178px] flex-col justify-between overflow-hidden rounded-3xl border border-white/18 bg-black/28 shadow-lg transition hover:border-amber-200/45"
          >
            <div
              role="button"
              tabIndex={0}
              onClick={() => handleOpenLounge(club)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleOpenLounge(club);
                }
              }}
              className="relative flex flex-1 cursor-pointer flex-col justify-between p-3 text-left"
              style={{
                background: `linear-gradient(155deg, hsl(${club.accentHue} 62% 38% / 0.85), hsl(${(club.accentHue + 38) % 360} 58% 20% / 0.92))`,
              }}
            >
              <div className="flex items-start justify-between gap-1">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="rounded-lg bg-black/35 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-200">
                    {club.category}
                  </span>
                  {club.musicPlaying && (
                    <span
                      title="Music playing in lounge"
                      className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-400 text-[#052617]"
                    >
                      <Music className="h-2.5 w-2.5" />
                    </span>
                  )}
                  {club.pendingRequestCount > 0 && (
                    <span className="rounded-md bg-amber-400 px-1.5 py-0.5 font-mono-num text-[9px] font-black text-[#231002]">
                      {club.pendingRequestCount} req
                    </span>
                  )}
                  {club.hasPendingInvite && (
                    <span className="rounded-md bg-emerald-400 px-1.5 py-0.5 text-[9px] font-black text-[#052617]">
                      Invited
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleToggleFollow(club);
                  }}
                  aria-label={club.isFollowing ? `Unfollow ${club.name}` : `Follow ${club.name}`}
                  className={`flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition active:scale-90 ${
                    club.isFollowing
                      ? 'bg-rose-500 text-white shadow'
                      : 'bg-black/35 text-white/80 hover:bg-white/25'
                  }`}
                >
                  <Heart className={`h-3.5 w-3.5 ${club.isFollowing ? 'fill-current' : ''}`} />
                </button>
              </div>

              <div className="mt-3">
                <h2 className="font-display line-clamp-1 text-sm font-bold text-white drop-shadow-sm">
                  {club.name}
                </h2>
                <p className="truncate text-[10px] text-white/80">
                  {club.region} · {club.ownerName}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-1.5 bg-[#1c0f38]/92 px-2.5 py-2">
              <div className="inline-flex items-center gap-1 font-mono-num text-[10px] font-semibold text-white/85">
                <Users className="h-3 w-3 text-emerald-300" />
                <span>{club.memberCount || club.followerCount}</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleOpenLounge(club)}
                  className="inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded-lg bg-white/14 px-2 text-[10px] font-bold text-white transition hover:bg-white/24 active:scale-95"
                >
                  <MessageCircle className="h-2.5 w-2.5 text-sky-200" />
                  <span>Lounge</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleVisitAndPlay(club)}
                  aria-label={`Play table in ${club.name}`}
                  className="inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded-lg bg-amber-400 px-2 text-[10px] font-extrabold text-[#1f1003] transition hover:bg-amber-300 active:scale-95"
                >
                  <Play className="h-2.5 w-2.5 fill-current" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {!loading && clubs.length === 0 && (
        <div className="mt-4 rounded-2xl bg-black/22 px-4 py-6 text-center">
          <p className="text-xs font-semibold text-white/90">
            {tab === 'my'
              ? mySub === 'recents'
                ? 'No recently visited clubs yet.'
                : 'You have not followed or created a club yet.'
              : 'No clubs match this filter yet — start the first one!'}
          </p>
        </div>
      )}

      {/* Create Club Modal */}
      {showCreate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create a Ludo Family club"
          onClick={() => setShowCreate(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleCreateClub}
            onClick={(e) => e.stopPropagation()}
            className="ios-glass-modal relative w-full max-w-sm rounded-3xl p-5 text-white shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              aria-label="Close"
              className="absolute right-3 top-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              <X className="h-4 w-4" />
            </button>

            <h2 className="font-display text-xl font-bold text-white">Create my Club</h2>
            <p className="mt-1 text-xs text-white/70">
              Gather your family and friends under one club banner.
            </p>

            <div className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="club-name" className="block text-xs font-semibold text-white/85">
                  Club Name
                </label>
                <input
                  id="club-name"
                  type="text"
                  maxLength={26}
                  value={clubName}
                  onChange={(e) => setClubName(e.target.value)}
                  placeholder="e.g. Dhaka Family Stars"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-white/20 bg-black/30 px-3 text-sm text-white placeholder:text-white/40 outline-none focus:border-amber-300"
                />
              </div>

              <div>
                <label htmlFor="club-region" className="block text-xs font-semibold text-white/85">
                  Region
                </label>
                <select
                  id="club-region"
                  value={clubRegion}
                  onChange={(e) => setClubRegion(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-white/20 bg-[#27164c] px-3 text-sm text-white outline-none focus:border-amber-300"
                >
                  {REGIONS.filter((r) => r !== 'Global').map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-semibold text-white/85">Category</span>
                <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setClubCategory(cat)}
                      className={`min-h-[34px] cursor-pointer rounded-xl text-[11px] font-bold transition ${
                        clubCategory === cat
                          ? 'bg-amber-400 text-[#1a130b]'
                          : 'bg-white/12 text-white/80 hover:bg-white/20'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {createError && (
                <div className="rounded-xl border border-rose-300/40 bg-rose-500/20 px-3 py-2 text-xs text-rose-100">
                  {createError}
                </div>
              )}

              <button
                type="submit"
                disabled={creating}
                className="flex min-h-[46px] w-full cursor-pointer items-center justify-center rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 text-sm font-extrabold text-[#261103] shadow-lg transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60"
              >
                {creating ? 'Creating...' : 'Create Club'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Club Lounge Modal (Chat, Emoji Bundles, Music, Events, Live Inspect, Join Requests/Invites) */}
      {selectedClubId && (
        <ClubLoungeModal
          clubId={selectedClubId}
          profileId={profileId}
          playerName={playerName}
          onClose={() => setSelectedClubId(null)}
          onCreateTable={onCreateTable}
          onToast={onToast}
          onClubUpdated={() => void loadClubs()}
        />
      )}
    </div>
  );
};
