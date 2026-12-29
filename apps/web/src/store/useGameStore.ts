import { create } from 'zustand';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type {
  CardType,
  GameEvent,
  GameState,
  SeatColor,
} from '@business-ludo/game-rules';
import { invokeEdgeFunction, supabase } from '../lib/supabase';
import { soundManager } from '../lib/audio';
import type { Language } from '../i18n/translations';

export type ScreenName =
  | 'welcome'
  | 'login'
  | 'create'
  | 'join'
  | 'lobby'
  | 'game'
  | 'profile'
  | 'leaderboard'
  | 'result'
  | 'history';

export type QualitySetting = 'auto' | 'low' | 'medium' | 'high';
export type ResolvedQuality = 'low' | 'medium' | 'high';
export type AvatarId = 'lion' | 'robot' | 'dino' | 'panda';

export interface ProfileData {
  id: string;
  display_name: string;
  avatar_id: AvatarId;
  total_points: number;
  wins: number;
  matches_played: number;
  win_streak: number;
  best_streak: number;
  last_daily_reward_ist: string | null;
  achievements: string[];
}

export interface RoomPlayerInfo {
  id: string;
  player_id: string;
  seat: SeatColor;
  is_ready: boolean;
  is_online: boolean;
  display_name: string;
  avatar_id: AvatarId;
}

export interface RoomInfo {
  id: string;
  code: string;
  host_id: string;
  status: 'lobby' | 'playing' | 'finished' | 'expired';
  mySeat: SeatColor;
  players: RoomPlayerInfo[];
}

export interface CardPopup {
  card: CardType;
  seat: SeatColor;
  pointsAwarded: number;
}

interface GameStore {
  screen: ScreenName;
  language: Language;
  quality: QualitySetting;
  resolvedQuality: ResolvedQuality;
  topView: boolean;
  musicMuted: boolean;
  sfxMuted: boolean;

  profile: ProfileData | null;
  room: RoomInfo | null;
  matchId: string | null;
  gameState: GameState | null;
  turnStartedAt: string | null;
  recentEvents: GameEvent[];
  activeCardPopup: CardPopup | null;

  prefillRoomCode: string;
  errorMsg: string | null;
  actionInFlight: boolean;
  diceRolling: boolean;
  connectionStatus: 'connected' | 'connecting' | 'reconnecting' | 'disconnected';
  channel: RealtimeChannel | null;

  setScreen: (screen: ScreenName) => void;
  setLanguage: (lang: Language) => void;
  setQuality: (q: QualitySetting) => void;
  setResolvedQuality: (q: ResolvedQuality) => void;
  setTopView: (v: boolean) => void;
  toggleMusicMute: () => void;
  toggleSfxMute: () => void;
  clearError: () => void;
  dismissCardPopup: () => void;
  setPrefillRoomCode: (code: string) => void;

  initSession: () => Promise<void>;
  signInAsGuest: (displayName: string, avatarId: AvatarId) => Promise<boolean>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  createRoom: () => Promise<void>;
  joinRoom: (code: string) => Promise<void>;
  toggleReady: () => Promise<void>;
  startMatch: () => Promise<void>;
  sendRoll: () => Promise<void>;
  sendMove: (tokenId: number) => Promise<void>;
  sendTimeout: () => Promise<void>;
  reloadMatchState: () => Promise<void>;
  claimDailyReward: () => Promise<{ ok: boolean; error?: string }>;
  leaveRoom: () => Promise<void>;
}

export const useGameStore = create<GameStore>((set, get) => ({
  screen: 'welcome',
  language: 'en',
  quality: 'auto',
  resolvedQuality: 'medium',
  topView: false,
  musicMuted: false,
  sfxMuted: false,

  profile: null,
  room: null,
  matchId: null,
  gameState: null,
  turnStartedAt: null,
  recentEvents: [],
  activeCardPopup: null,

  prefillRoomCode: '',
  errorMsg: null,
  actionInFlight: false,
  diceRolling: false,
  connectionStatus: 'connected',
  channel: null,

  setScreen: (screen) => set({ screen, errorMsg: null }),
  setLanguage: (language) => set({ language }),
  setQuality: (quality) =>
    set({
      quality,
      resolvedQuality: quality === 'auto' ? get().resolvedQuality : quality,
    }),
  setResolvedQuality: (resolvedQuality) => set({ resolvedQuality }),
  setTopView: (topView) => set({ topView }),
  toggleMusicMute: () => {
    const next = !get().musicMuted;
    soundManager.setMusicMuted(next);
    set({ musicMuted: next });
  },
  toggleSfxMute: () => {
    const next = !get().sfxMuted;
    soundManager.setSfxMuted(next);
    set({ sfxMuted: next });
  },
  clearError: () => set({ errorMsg: null }),
  dismissCardPopup: () => set({ activeCardPopup: null }),
  setPrefillRoomCode: (prefillRoomCode) => set({ prefillRoomCode }),

  initSession: async () => {
    // Check ?room=123456 in URL for WhatsApp share links
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam && /^\d{6}$/.test(roomParam)) {
      set({ prefillRoomCode: roomParam });
    }

    if (!supabase) return;

    supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session?.user) {
        set({
          profile: null,
          room: null,
          matchId: null,
          gameState: null,
          screen: 'welcome',
        });
      }
    });

    const { data } = await supabase.auth.getUser();
    if (data.user) {
      await get().refreshProfile();
      if (roomParam && /^\d{6}$/.test(roomParam)) {
        set({ screen: 'join' });
      }
    }
  },

  signOut: async () => {
    const { channel } = get();
    if (channel && supabase) {
      await supabase.removeChannel(channel);
    }
    if (supabase) {
      await supabase.auth.signOut();
    }
    set({
      profile: null,
      room: null,
      matchId: null,
      gameState: null,
      recentEvents: [],
      activeCardPopup: null,
      channel: null,
      screen: 'welcome',
    });
  },

  signInAsGuest: async (displayName, avatarId) => {
    if (!supabase) {
      set({ errorMsg: 'SUPABASE_NOT_CONFIGURED' });
      return false;
    }
    set({ actionInFlight: true, errorMsg: null });
    try {
      let { data: sessionData } = await supabase.auth.getSession();
      let userId = sessionData.session?.user?.id;

      if (!userId) {
        const { data, error } = await supabase.auth.signInAnonymously();
        if (error || !data.user) {
          set({ errorMsg: error?.message ?? 'GENERIC' });
          return false;
        }
        userId = data.user.id;
      }

      const trimmedName = displayName.trim() || 'Player';
      const { error: profErr } = await supabase.from('profiles').upsert({
        id: userId,
        display_name: trimmedName,
        avatar_id: avatarId,
      });

      if (profErr) {
        set({ errorMsg: profErr.message });
        return false;
      }

      await get().refreshProfile();
      const prefill = get().prefillRoomCode;
      set({ screen: prefill ? 'join' : 'create' });
      return true;
    } finally {
      set({ actionInFlight: false });
    }
  },

  refreshProfile: async () => {
    if (!supabase) return;
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userData.user.id)
      .single();
    if (data) {
      set({
        profile: {
          ...data,
          achievements: Array.isArray(data.achievements) ? data.achievements : [],
        } as ProfileData,
      });
    }
  },

  createRoom: async () => {
    if (get().actionInFlight) return;
    set({ actionInFlight: true, errorMsg: null });
    try {
      const res = await invokeEdgeFunction<{
        roomId: string;
        code: string;
        seat: SeatColor;
        error?: string;
      }>('create-room');

      if (res.error || !res.data?.roomId) {
        set({ errorMsg: res.error ?? res.data?.error ?? 'GENERIC' });
        return;
      }

      await subscribeToRoom(res.data.roomId, res.data.seat, set, get);
      set({ screen: 'lobby' });
    } finally {
      set({ actionInFlight: false });
    }
  },

  joinRoom: async (code) => {
    if (get().actionInFlight) return;
    const clean = code.trim();
    if (!/^\d{6}$/.test(clean)) {
      set({ errorMsg: 'INVALID_ROOM_CODE' });
      return;
    }

    set({ actionInFlight: true, errorMsg: null });
    try {
      const res = await invokeEdgeFunction<{
        ok: boolean;
        room_id?: string;
        seat?: SeatColor;
        rejoined?: boolean;
        error?: string;
      }>('join-room', { code: clean });

      if (res.error || !res.data?.ok || !res.data.room_id || !res.data.seat) {
        set({ errorMsg: res.data?.error ?? res.error ?? 'GENERIC' });
        return;
      }

      await subscribeToRoom(res.data.room_id, res.data.seat, set, get);

      // If match is already playing (rejoin), load match state directly
      const room = get().room;
      if (room?.status === 'playing') {
        await get().reloadMatchState();
        set({ screen: 'game' });
      } else {
        set({ screen: 'lobby' });
      }
    } finally {
      set({ actionInFlight: false });
    }
  },

  toggleReady: async () => {
    const { room, profile, actionInFlight } = get();
    if (!supabase || !room || !profile || actionInFlight) return;
    const me = room.players.find((p) => p.player_id === profile.id);
    if (!me) return;

    set({ actionInFlight: true });
    try {
      await supabase
        .from('room_players')
        .update({ is_ready: !me.is_ready })
        .eq('room_id', room.id)
        .eq('player_id', profile.id);
    } finally {
      set({ actionInFlight: false });
    }
  },

  startMatch: async () => {
    const { room, actionInFlight } = get();
    if (!room || actionInFlight) return;
    set({ actionInFlight: true, errorMsg: null });
    try {
      const res = await invokeEdgeFunction<{
        ok: boolean;
        matchId?: string;
        state?: GameState;
        error?: string;
      }>('start-match', { roomId: room.id });

      if (res.error || !res.data?.ok) {
        set({ errorMsg: res.data?.error ?? res.error ?? 'GENERIC' });
        return;
      }

      set({
        matchId: res.data.matchId ?? null,
        gameState: res.data.state ?? null,
        screen: 'game',
      });
    } finally {
      set({ actionInFlight: false });
    }
  },

  sendRoll: async () => {
    const { matchId, gameState, actionInFlight } = get();
    if (!matchId || !gameState || actionInFlight) return;

    set({ actionInFlight: true, diceRolling: true, errorMsg: null });
    soundManager.play('dice');

    try {
      const res = await invokeEdgeFunction<{
        ok: boolean;
        state?: GameState;
        events?: GameEvent[];
        error?: string;
      }>('game-action', {
        matchId,
        action: 'roll',
        expectedVersion: gameState.version,
      });

      if (res.error === 'STALE_VERSION' || res.data?.error === 'STALE_VERSION') {
        await get().reloadMatchState();
        return;
      }

      if (res.data?.ok && res.data.state) {
        applyServerEvents(res.data.events ?? [], get().room?.mySeat, set, get);
        set({ gameState: res.data.state });
      } else if (res.error || res.data?.error) {
        set({ errorMsg: res.data?.error ?? res.error ?? 'GENERIC' });
      }
    } finally {
      set({ actionInFlight: false, diceRolling: false });
    }
  },

  sendMove: async (tokenId) => {
    const { matchId, gameState, actionInFlight } = get();
    if (!matchId || !gameState || actionInFlight) return;

    set({ actionInFlight: true, errorMsg: null });
    try {
      const res = await invokeEdgeFunction<{
        ok: boolean;
        state?: GameState;
        events?: GameEvent[];
        error?: string;
      }>('game-action', {
        matchId,
        action: 'move',
        tokenId,
        expectedVersion: gameState.version,
      });

      if (res.error === 'STALE_VERSION' || res.data?.error === 'STALE_VERSION') {
        await get().reloadMatchState();
        return;
      }

      if (res.data?.ok && res.data.state) {
        applyServerEvents(res.data.events ?? [], get().room?.mySeat, set, get);
        set({ gameState: res.data.state });
      } else if (res.error || res.data?.error) {
        set({ errorMsg: res.data?.error ?? res.error ?? 'GENERIC' });
      }
    } finally {
      set({ actionInFlight: false });
    }
  },

  sendTimeout: async () => {
    const { matchId, gameState, actionInFlight } = get();
    if (!matchId || !gameState || actionInFlight) return;

    set({ actionInFlight: true });
    try {
      const res = await invokeEdgeFunction<{
        ok: boolean;
        state?: GameState;
        events?: GameEvent[];
      }>('game-action', {
        matchId,
        action: 'timeout',
        expectedVersion: gameState.version,
      });
      if (res.data?.ok && res.data.state) {
        applyServerEvents(res.data.events ?? [], get().room?.mySeat, set, get);
        set({ gameState: res.data.state });
      }
    } finally {
      set({ actionInFlight: false });
    }
  },

  reloadMatchState: async () => {
    const { room } = get();
    if (!supabase || !room) return;
    const { data } = await supabase
      .from('matches')
      .select('*')
      .eq('room_id', room.id)
      .single();

    if (data) {
      const state = data.state as GameState;
      set({
        matchId: data.id,
        gameState: state,
        turnStartedAt: data.turn_started_at,
        screen: state.status === 'finished' ? 'result' : 'game',
      });
    }
  },

  claimDailyReward: async () => {
    const res = await invokeEdgeFunction<{ ok: boolean; error?: string }>(
      'claim-daily-reward',
    );
    if (res.data?.ok) {
      await get().refreshProfile();
      return { ok: true };
    }
    return { ok: false, error: res.data?.error ?? res.error ?? 'GENERIC' };
  },

  leaveRoom: async () => {
    const { channel } = get();
    if (channel && supabase) {
      await supabase.removeChannel(channel);
    }
    set({
      room: null,
      matchId: null,
      gameState: null,
      recentEvents: [],
      activeCardPopup: null,
      channel: null,
      screen: 'create',
    });
  },
}));

function applyServerEvents(
  events: GameEvent[],
  mySeat: SeatColor | undefined,
  set: (partial: Partial<GameStore>) => void,
  get: () => GameStore,
) {
  if (events.length === 0) return;

  for (const ev of events) {
    if (ev.type === 'moved') soundManager.play('hop');
    if (ev.type === 'captured') soundManager.play('capture');
    if (ev.type === 'card') {
      soundManager.play('card');
      set({
        activeCardPopup: {
          card: ev.card,
          seat: ev.seat,
          pointsAwarded: ev.pointsAwarded,
        },
      });
    }
    if (ev.type === 'finished') {
      soundManager.play(ev.winner === mySeat ? 'win' : 'lose');
      set({ screen: 'result' });
      void get().refreshProfile();
    }
  }

  set({
    recentEvents: [...get().recentEvents, ...events].slice(-20),
  });
}

async function fetchRoomPlayers(roomId: string): Promise<RoomPlayerInfo[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('room_players')
    .select('id, player_id, seat, is_ready, is_online, profiles(display_name, avatar_id)')
    .eq('room_id', roomId);

  return (data ?? []).map((row) => {
    const prof = (row as unknown as { profiles?: { display_name?: string; avatar_id?: AvatarId } }).profiles;
    return {
      id: row.id,
      player_id: row.player_id,
      seat: row.seat as SeatColor,
      is_ready: row.is_ready,
      is_online: row.is_online,
      display_name: prof?.display_name ?? 'Player',
      avatar_id: prof?.avatar_id ?? 'lion',
    };
  });
}

async function subscribeToRoom(
  roomId: string,
  mySeat: SeatColor,
  set: (partial: Partial<GameStore>) => void,
  get: () => GameStore,
) {
  if (!supabase) return;

  const existingChannel = get().channel;
  if (existingChannel) {
    await supabase.removeChannel(existingChannel);
  }

  const { data: roomRow } = await supabase
    .from('rooms')
    .select('*')
    .eq('id', roomId)
    .single();

  const players = await fetchRoomPlayers(roomId);

  if (roomRow) {
    set({
      room: {
        id: roomRow.id,
        code: roomRow.code,
        host_id: roomRow.host_id,
        status: roomRow.status,
        mySeat,
        players,
      },
    });
  }

  const channel = supabase
    .channel(`room:${roomId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'room_players', filter: `room_id=eq.${roomId}` },
      async () => {
        const updatedPlayers = await fetchRoomPlayers(roomId);
        const currentRoom = get().room;
        if (currentRoom) {
          set({ room: { ...currentRoom, players: updatedPlayers } });
        }
      },
    )
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` },
      async (payload) => {
        const updated = payload.new as { status: RoomInfo['status'] };
        const currentRoom = get().room;
        if (currentRoom) {
          set({ room: { ...currentRoom, status: updated.status } });
        }
        if (updated.status === 'playing' && !get().gameState) {
          await get().reloadMatchState();
        }
      },
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'matches', filter: `room_id=eq.${roomId}` },
      async (payload) => {
        const row = payload.new as {
          id: string;
          state: GameState;
          version: number;
          turn_started_at: string;
        };
        const currentVersion = get().gameState?.version ?? 0;

        // If we missed a version, reload full state cleanly
        if (currentVersion > 0 && row.version > currentVersion + 1) {
          await get().reloadMatchState();
          return;
        }

        if (row.version >= currentVersion) {
          set({
            matchId: row.id,
            gameState: row.state,
            turnStartedAt: row.turn_started_at,
            screen: row.state.status === 'finished' ? 'result' : 'game',
          });
        }
      },
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'match_events' },
      (payload) => {
        const row = payload.new as { match_id: string; payload: GameEvent };
        if (row.match_id === get().matchId && row.payload) {
          applyServerEvents([row.payload], get().room?.mySeat, set, get);
        }
      },
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        set({ connectionStatus: 'connected' });
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        set({ connectionStatus: 'reconnecting' });
        void get().reloadMatchState();
      } else if (status === 'CLOSED') {
        set({ connectionStatus: 'disconnected' });
      }
    });

  set({ channel });
}
