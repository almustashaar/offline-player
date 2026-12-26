import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { createAudioPlayer, setAudioModeAsync, AudioPlayer, AudioStatus } from 'expo-audio';
import { MediaItem, RepeatMode } from '../types';
import { useApp } from './AppContext';

interface PlayerContextValue {
  currentTrack: MediaItem | null;
  queue: MediaItem[];
  currentIndex: number;
  isPlaying: boolean;
  isBuffering: boolean;
  position: number; // seconds
  duration: number; // seconds
  shuffle: boolean;
  repeatMode: RepeatMode;
  playbackRate: number;
  sleepTimerMinutes: number | null;
  sleepRemainingSec: number | null;
  nowPlayingOpen: boolean;
  setNowPlayingOpen: (open: boolean) => void;
  playTrack: (track: MediaItem, queue?: MediaItem[], openModal?: boolean) => void;
  playQueue: (tracks: MediaItem[], startIndex?: number, shuffleStart?: boolean) => void;
  togglePlayPause: () => void;
  seekTo: (seconds: number) => Promise<void>;
  skipNext: () => void;
  skipPrevious: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setPlaybackRate: (rate: number) => void;
  setSleepTimer: (minutes: number | null) => void;
  stopPlayback: () => void;
  syncVideoState: (state: { playing?: boolean; currentTime?: number; duration?: number; ended?: boolean }) => void;
  videoControlRef: React.MutableRefObject<{
    play?: () => void;
    pause?: () => void;
    seekTo?: (sec: number) => void;
    setRate?: (rate: number) => void;
  }>;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const { settings, updateItemDuration } = useApp();
  const audioPlayerRef = useRef<AudioPlayer | null>(null);
  const videoControlRef = useRef<{
    play?: () => void;
    pause?: () => void;
    seekTo?: (sec: number) => void;
    setRate?: (rate: number) => void;
  }>({});

  const [queue, setQueue] = useState<MediaItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [playbackRate, setPlaybackRateState] = useState(settings.defaultPlaybackRate || 1.0);
  const [sleepTimerMinutes, setSleepTimerMinutes] = useState<number | null>(null);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);

  const currentTrack = currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;

  // Refs to avoid stale closures inside audio listener
  const queueRef = useRef(queue);
  const indexRef = useRef(currentIndex);
  const shuffleRef = useRef(shuffle);
  const repeatRef = useRef(repeatMode);
  const autoPlayRef = useRef(settings.autoPlayNext);
  const rateRef = useRef(playbackRate);
  const handleEndedRef = useRef<() => void>(() => {});

  queueRef.current = queue;
  indexRef.current = currentIndex;
  shuffleRef.current = shuffle;
  repeatRef.current = repeatMode;
  autoPlayRef.current = settings.autoPlayNext;
  rateRef.current = playbackRate;

  // Configure background audio session once
  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMixPersistent',
      allowsRecording: false,
      shouldRouteThroughEarpiece: false,
    }).catch(() => {});

    return () => {
      try {
        audioPlayerRef.current?.clearLockScreenControls();
        audioPlayerRef.current?.remove();
        audioPlayerRef.current = null;
      } catch {
        // ignore
      }
    };
  }, []);

  const disposeAudioPlayer = useCallback(() => {
    if (audioPlayerRef.current) {
      try {
        audioPlayerRef.current.pause();
        audioPlayerRef.current.clearLockScreenControls();
        audioPlayerRef.current.remove();
      } catch {
        // ignore
      }
      audioPlayerRef.current = null;
    }
  }, []);

  const loadAndPlayAudio = useCallback(
    (track: MediaItem) => {
      disposeAudioPlayer();
      setPosition(0);
      setDuration(track.duration || 0);
      setIsBuffering(true);

      try {
        const player = createAudioPlayer(
          { uri: track.uri, name: track.name },
          { updateInterval: 250, keepAudioSessionActive: true }
        );
        player.setPlaybackRate(rateRef.current);
        player.setActiveForLockScreen(
          true,
          {
            title: track.name,
            artist: track.extension.toUpperCase() || 'Offline Player',
            albumTitle: 'Offline Library',
          },
          {
            showSeekForward: true,
            showSeekBackward: true,
            showNextTrack: true,
            showPreviousTrack: true,
            seekForwardIntervalSeconds: 15,
            seekBackwardIntervalSeconds: 15,
          }
        );

        player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
          setIsPlaying(status.playing);
          setIsBuffering(status.isBuffering);
          if (Number.isFinite(status.currentTime)) setPosition(status.currentTime);
          if (Number.isFinite(status.duration) && status.duration > 0) {
            setDuration(status.duration);
            updateItemDuration(track.id, status.duration);
          }
          if (status.didJustFinish) {
            handleEndedRef.current();
          }
        });

        audioPlayerRef.current = player;
        player.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
        setIsBuffering(false);
      }
    },
    [disposeAudioPlayer, updateItemDuration]
  );

  const playAtIndex = useCallback(
    (list: MediaItem[], idx: number, openModal = false) => {
      if (idx < 0 || idx >= list.length) return;
      const track = list[idx];
      setQueue(list);
      setCurrentIndex(idx);
      setPosition(0);
      setDuration(track.duration || 0);

      if (track.kind === 'video') {
        disposeAudioPlayer();
        setIsPlaying(true);
        setIsBuffering(false);
        if (openModal || track.kind === 'video') {
          setNowPlayingOpen(true);
        }
      } else {
        loadAndPlayAudio(track);
        if (openModal) setNowPlayingOpen(true);
      }
    },
    [disposeAudioPlayer, loadAndPlayAudio]
  );

  const playTrack = useCallback(
    (track: MediaItem, customQueue?: MediaItem[], openModal = false) => {
      const list = customQueue && customQueue.length > 0 ? customQueue : [track];
      const playable = list.filter((it) => it.kind === 'audio' || it.kind === 'video');
      const idx = playable.findIndex((it) => it.id === track.id);
      if (idx >= 0) {
        playAtIndex(playable, idx, openModal || track.kind === 'video');
      } else {
        playAtIndex([track], 0, openModal || track.kind === 'video');
      }
    },
    [playAtIndex]
  );

  const playQueue = useCallback(
    (tracks: MediaItem[], startIndex = 0, shuffleStart = false) => {
      const playable = tracks.filter((it) => it.kind === 'audio' || it.kind === 'video');
      if (!playable.length) return;
      let ordered = [...playable];
      let targetIdx = Math.max(0, Math.min(startIndex, ordered.length - 1));
      if (shuffleStart) {
        setShuffle(true);
        targetIdx = Math.floor(Math.random() * ordered.length);
      }
      playAtIndex(ordered, targetIdx, false);
    },
    [playAtIndex]
  );

  const skipNext = useCallback(() => {
    const list = queueRef.current;
    const idx = indexRef.current;
    if (!list.length) return;

    if (shuffleRef.current && list.length > 1) {
      let nextIdx = idx;
      while (nextIdx === idx) {
        nextIdx = Math.floor(Math.random() * list.length);
      }
      playAtIndex(list, nextIdx, false);
      return;
    }

    const nextIdx = idx + 1;
    if (nextIdx < list.length) {
      playAtIndex(list, nextIdx, false);
    } else if (repeatRef.current === 'all') {
      playAtIndex(list, 0, false);
    } else {
      setIsPlaying(false);
    }
  }, [playAtIndex]);

  const skipPrevious = useCallback(() => {
    const list = queueRef.current;
    const idx = indexRef.current;
    if (!list.length) return;

    if (position > 3) {
      if (currentTrack?.kind === 'video') {
        videoControlRef.current.seekTo?.(0);
      } else {
        audioPlayerRef.current?.seekTo(0).catch(() => {});
      }
      setPosition(0);
      return;
    }

    const prevIdx = idx - 1;
    if (prevIdx >= 0) {
      playAtIndex(list, prevIdx, false);
    } else if (repeatRef.current === 'all') {
      playAtIndex(list, list.length - 1, false);
    } else {
      if (currentTrack?.kind === 'video') {
        videoControlRef.current.seekTo?.(0);
      } else {
        audioPlayerRef.current?.seekTo(0).catch(() => {});
      }
      setPosition(0);
    }
  }, [position, currentTrack?.kind, playAtIndex]);

  useEffect(() => {
    handleEndedRef.current = () => {
      const list = queueRef.current;
      const idx = indexRef.current;
      if (!list.length) return;

      if (repeatRef.current === 'one') {
        if (list[idx]?.kind === 'video') {
          videoControlRef.current.seekTo?.(0);
          videoControlRef.current.play?.();
        } else {
          audioPlayerRef.current?.seekTo(0).catch(() => {});
          audioPlayerRef.current?.play();
        }
        return;
      }

      if (autoPlayRef.current || repeatRef.current === 'all') {
        skipNext();
      } else {
        setIsPlaying(false);
      }
    };
  }, [skipNext]);

  const togglePlayPause = useCallback(() => {
    if (!currentTrack) return;
    if (currentTrack.kind === 'video') {
      if (isPlaying) {
        videoControlRef.current.pause?.();
        setIsPlaying(false);
      } else {
        videoControlRef.current.play?.();
        setIsPlaying(true);
      }
      return;
    }

    const player = audioPlayerRef.current;
    if (!player) {
      loadAndPlayAudio(currentTrack);
      return;
    }
    if (isPlaying) {
      player.pause();
      setIsPlaying(false);
    } else {
      player.play();
      setIsPlaying(true);
    }
  }, [currentTrack, isPlaying, loadAndPlayAudio]);

  const seekTo = useCallback(
    async (seconds: number) => {
      const clamped = Math.max(0, Math.min(seconds, duration || seconds));
      setPosition(clamped);
      if (currentTrack?.kind === 'video') {
        videoControlRef.current.seekTo?.(clamped);
        return;
      }
      if (audioPlayerRef.current) {
        await audioPlayerRef.current.seekTo(clamped).catch(() => {});
      }
    },
    [currentTrack?.kind, duration]
  );

  const toggleShuffle = useCallback(() => setShuffle((prev) => !prev), []);

  const cycleRepeat = useCallback(() => {
    setRepeatMode((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  }, []);

  const setPlaybackRate = useCallback(
    (rate: number) => {
      setPlaybackRateState(rate);
      if (currentTrack?.kind === 'video') {
        videoControlRef.current.setRate?.(rate);
      } else if (audioPlayerRef.current) {
        audioPlayerRef.current.setPlaybackRate(rate);
      }
    },
    [currentTrack?.kind]
  );

  const stopPlayback = useCallback(() => {
    disposeAudioPlayer();
    videoControlRef.current.pause?.();
    setQueue([]);
    setCurrentIndex(-1);
    setIsPlaying(false);
    setPosition(0);
    setDuration(0);
    setNowPlayingOpen(false);
  }, [disposeAudioPlayer]);

  const syncVideoState = useCallback(
    (state: { playing?: boolean; currentTime?: number; duration?: number; ended?: boolean }) => {
      if (typeof state.playing === 'boolean') setIsPlaying(state.playing);
      if (typeof state.currentTime === 'number' && Number.isFinite(state.currentTime)) {
        setPosition(state.currentTime);
      }
      if (typeof state.duration === 'number' && state.duration > 0) {
        setDuration(state.duration);
        if (currentTrack) updateItemDuration(currentTrack.id, state.duration);
      }
      if (state.ended) {
        handleEndedRef.current();
      }
    },
    [currentTrack, updateItemDuration]
  );

  // Sleep timer countdown
  const setSleepTimer = useCallback((minutes: number | null) => {
    setSleepTimerMinutes(minutes);
    setSleepRemainingSec(minutes ? minutes * 60 : null);
  }, []);

  useEffect(() => {
    if (sleepRemainingSec === null) return;
    if (sleepRemainingSec <= 0) {
      setSleepTimerMinutes(null);
      setSleepRemainingSec(null);
      audioPlayerRef.current?.pause();
      videoControlRef.current.pause?.();
      setIsPlaying(false);
      return;
    }
    const timer = setTimeout(() => {
      setSleepRemainingSec((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [sleepRemainingSec]);

  return (
    <PlayerContext.Provider
      value={{
        currentTrack,
        queue,
        currentIndex,
        isPlaying,
        isBuffering,
        position,
        duration,
        shuffle,
        repeatMode,
        playbackRate,
        sleepTimerMinutes,
        sleepRemainingSec,
        nowPlayingOpen,
        setNowPlayingOpen,
        playTrack,
        playQueue,
        togglePlayPause,
        seekTo,
        skipNext,
        skipPrevious,
        toggleShuffle,
        cycleRepeat,
        setPlaybackRate,
        setSleepTimer,
        stopPlayback,
        syncVideoState,
        videoControlRef,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used inside PlayerProvider');
  return ctx;
}
