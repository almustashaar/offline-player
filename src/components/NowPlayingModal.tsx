import React, { useEffect, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Slider from '@react-native-community/slider';
import { useVideoPlayer, VideoView } from 'expo-video';
import * as Sharing from 'expo-sharing';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { usePlayer } from '../context/PlayerContext';
import { TrackArtwork } from './TrackArtwork';
import { formatDuration } from '../services/fileService';
import { pickGradient } from '../theme/colors';
import { MediaItem } from '../types';

const SPEEDS = [0.75, 1.0, 1.25, 1.5, 2.0];
const SLEEP_OPTIONS = [null, 5, 15, 30, 60];
const SCREEN_WIDTH = Dimensions.get('window').width;

function InlineVideoSurface({ track }: { track: MediaItem }) {
  const { syncVideoState, videoControlRef, playbackRate } = usePlayer();
  const player = useVideoPlayer(track.uri, (p) => {
    p.staysActiveInBackground = true;
    p.playbackRate = playbackRate;
    p.play();
  });

  useEffect(() => {
    videoControlRef.current = {
      play: () => player.play(),
      pause: () => player.pause(),
      seekTo: (sec: number) => {
        player.currentTime = sec;
      },
      setRate: (rate: number) => {
        player.playbackRate = rate;
      },
    };

    const interval = setInterval(() => {
      syncVideoState({
        playing: player.playing,
        currentTime: player.currentTime,
        duration: player.duration,
      });
    }, 300);

    const endSub = player.addListener('playToEnd', () => {
      syncVideoState({ ended: true });
    });

    return () => {
      clearInterval(interval);
      endSub.remove();
    };
  }, [player, syncVideoState, videoControlRef]);

  return (
    <VideoView
      player={player}
      style={styles.videoView}
      allowsPictureInPicture
      contentFit="contain"
      nativeControls
    />
  );
}

interface NowPlayingModalProps {
  onAddToPlaylist: (item: MediaItem) => void;
}

export function NowPlayingModal({ onAddToPlaylist }: NowPlayingModalProps) {
  const { colors, t, rtl, items, toggleFavorite } = useApp();
  const {
    currentTrack,
    queue,
    currentIndex,
    isPlaying,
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
    togglePlayPause,
    seekTo,
    skipNext,
    skipPrevious,
    toggleShuffle,
    cycleRepeat,
    setPlaybackRate,
    setSleepTimer,
  } = usePlayer();

  const insets = useSafeAreaInsets();
  const [showQueue, setShowQueue] = useState(false);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [showSleepMenu, setShowSleepMenu] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const [scrubVal, setScrubVal] = useState(0);

  if (!currentTrack) return null;

  const liveItem = items.find((i) => i.id === currentTrack.id) || currentTrack;
  const grad = pickGradient(liveItem.id || liveItem.name);
  const displayPos = scrubbing ? scrubVal : position;
  const maxDur = duration > 0 ? duration : 1;

  const handleShare = async () => {
    try {
      const ok = await Sharing.isAvailableAsync();
      if (ok) await Sharing.shareAsync(liveItem.uri);
    } catch {
      // ignore
    }
  };

  return (
    <Modal
      visible={nowPlayingOpen}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={() => setNowPlayingOpen(false)}
    >
      <View style={[styles.root, { backgroundColor: colors.bg }]}>
        <LinearGradient
          colors={[`${grad[0]}38`, `${grad[1]}14`, colors.bg]}
          style={StyleSheet.absoluteFill}
        />

        {/* Header */}
        <View
          style={[
            styles.header,
            {
              paddingTop: Math.max(insets.top, 16) + 4,
              flexDirection: rtl ? 'row-reverse' : 'row',
            },
          ]}
        >
          <TouchableOpacity
            onPress={() => setNowPlayingOpen(false)}
            style={[styles.iconBtn, { backgroundColor: colors.surface2 }]}
          >
            <Ionicons name="chevron-down" size={24} color={colors.text} />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={[styles.headerEyebrow, { color: colors.textSecondary }]}>
              {t.player.nowPlaying}
            </Text>
            <Text style={[styles.headerSub, { color: colors.textMuted }]}>
              {liveItem.kind === 'video' ? t.player.videoMode : t.player.audioMode} •{' '}
              {liveItem.extension.toUpperCase()}
            </Text>
          </View>

          <TouchableOpacity
            onPress={() => setShowQueue((prev) => !prev)}
            style={[
              styles.iconBtn,
              { backgroundColor: showQueue ? colors.accentSoft : colors.surface2 },
            ]}
          >
            <Ionicons
              name="list"
              size={22}
              color={showQueue ? colors.accent : colors.text}
            />
          </TouchableOpacity>
        </View>

        {showQueue ? (
          <ScrollView style={styles.queueWrap} contentContainerStyle={{ paddingBottom: 40 }}>
            <Text
              style={[
                styles.sectionTitle,
                { color: colors.text, textAlign: rtl ? 'right' : 'left' },
              ]}
            >
              {t.player.queue} ({queue.length})
            </Text>
            {queue.map((item, idx) => {
              const active = idx === currentIndex;
              return (
                <TouchableOpacity
                  key={`${item.id}-${idx}`}
                  onPress={() => playTrack(item, queue, false)}
                  style={[
                    styles.queueRow,
                    {
                      backgroundColor: active ? colors.accentSoft : 'transparent',
                      flexDirection: rtl ? 'row-reverse' : 'row',
                    },
                  ]}
                >
                  <TrackArtwork item={item} size={44} borderRadius={10} />
                  <View style={{ flex: 1, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
                    <Text
                      style={[
                        styles.queueTitle,
                        { color: active ? colors.accent : colors.text },
                      ]}
                      numberOfLines={1}
                    >
                      {item.name}
                    </Text>
                    <Text style={[styles.queueMeta, { color: colors.textMuted }]}>
                      {item.extension.toUpperCase()} • {formatDuration(item.duration)}
                    </Text>
                  </View>
                  {active && <Ionicons name="volume-high" size={18} color={colors.accent} />}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ) : (
          <ScrollView
            contentContainerStyle={[
              styles.body,
              { paddingBottom: Math.max(insets.bottom, 20) + 12 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            {/* Artwork or Video */}
            <View style={styles.stageWrap}>
              {liveItem.kind === 'video' ? (
                <View style={styles.videoContainer}>
                  <InlineVideoSurface track={liveItem} />
                </View>
              ) : (
                <TrackArtwork
                  item={liveItem}
                  size={Math.min(SCREEN_WIDTH - 68, 310)}
                  borderRadius={26}
                  showShadow
                />
              )}
            </View>

            {/* Title + Favorite */}
            <View style={[styles.titleRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              <View style={{ flex: 1, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
                <Text style={[styles.trackTitle, { color: colors.text }]} numberOfLines={2}>
                  {liveItem.name}
                </Text>
                <Text style={[styles.trackSub, { color: colors.textSecondary }]}>
                  {liveItem.kind === 'video'
                    ? t.player.videoBackgroundNote
                    : t.player.backgroundHint}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  toggleFavorite(liveItem.id);
                }}
                style={styles.favBtn}
              >
                <Ionicons
                  name={liveItem.isFavorite ? 'heart' : 'heart-outline'}
                  size={27}
                  color={liveItem.isFavorite ? colors.accent : colors.textSecondary}
                />
              </TouchableOpacity>
            </View>

            {/* Slider */}
            <View style={styles.sliderWrap}>
              <Slider
                style={{ width: '100%', height: 34 }}
                minimumValue={0}
                maximumValue={maxDur}
                value={Math.min(displayPos, maxDur)}
                minimumTrackTintColor={colors.accent}
                maximumTrackTintColor={colors.surface3}
                thumbTintColor={colors.text}
                onSlidingStart={() => {
                  setScrubbing(true);
                  setScrubVal(position);
                }}
                onValueChange={(v) => setScrubVal(v)}
                onSlidingComplete={async (v) => {
                  setScrubbing(false);
                  await seekTo(v);
                }}
              />
              <View style={styles.timeRow}>
                <Text style={[styles.timeText, { color: colors.textMuted }]}>
                  {formatDuration(displayPos)}
                </Text>
                <Text style={[styles.timeText, { color: colors.textMuted }]}>
                  {formatDuration(duration)}
                </Text>
              </View>
            </View>

            {/* Primary Transport Controls */}
            <View style={styles.controlsRow}>
              <TouchableOpacity onPress={toggleShuffle} style={styles.sideCtrl}>
                <Ionicons
                  name="shuffle"
                  size={23}
                  color={shuffle ? colors.accent : colors.textSecondary}
                />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  skipPrevious();
                }}
                style={styles.skipBtn}
              >
                <Ionicons name="play-skip-back" size={34} color={colors.text} />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                  togglePlayPause();
                }}
                style={[styles.playCircle, { backgroundColor: colors.accent }]}
              >
                <Ionicons
                  name={isPlaying ? 'pause' : 'play'}
                  size={36}
                  color="#fff"
                  style={isPlaying ? undefined : { marginLeft: 3 }}
                />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  skipNext();
                }}
                style={styles.skipBtn}
              >
                <Ionicons name="play-skip-forward" size={34} color={colors.text} />
              </TouchableOpacity>

              <TouchableOpacity onPress={cycleRepeat} style={styles.sideCtrl}>
                <View style={{ alignItems: 'center' }}>
                  <Ionicons
                    name="repeat"
                    size={23}
                    color={repeatMode !== 'off' ? colors.accent : colors.textSecondary}
                  />
                  {repeatMode === 'one' && (
                    <Text style={[styles.repeatOneBadge, { color: colors.accent }]}>1</Text>
                  )}
                </View>
              </TouchableOpacity>
            </View>

            {/* Secondary Action Pills */}
            <View style={styles.pillRow}>
              <TouchableOpacity
                onPress={() => {
                  setShowSpeedMenu((v) => !v);
                  setShowSleepMenu(false);
                }}
                style={[styles.pillBtn, { backgroundColor: colors.surface2 }]}
              >
                <Ionicons name="speedometer-outline" size={17} color={colors.text} />
                <Text style={[styles.pillText, { color: colors.text }]}>{playbackRate}x</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  setShowSleepMenu((v) => !v);
                  setShowSpeedMenu(false);
                }}
                style={[
                  styles.pillBtn,
                  {
                    backgroundColor: sleepTimerMinutes ? colors.accentSoft : colors.surface2,
                  },
                ]}
              >
                <Ionicons
                  name="moon-outline"
                  size={17}
                  color={sleepTimerMinutes ? colors.accent : colors.text}
                />
                <Text
                  style={[
                    styles.pillText,
                    { color: sleepTimerMinutes ? colors.accent : colors.text },
                  ]}
                >
                  {sleepRemainingSec !== null
                    ? formatDuration(sleepRemainingSec)
                    : t.player.sleepTimer}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => onAddToPlaylist(liveItem)}
                style={[styles.pillBtn, { backgroundColor: colors.surface2 }]}
              >
                <Ionicons name="add-circle-outline" size={17} color={colors.text} />
                <Text style={[styles.pillText, { color: colors.text }]}>
                  {t.tabs.playlists}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleShare}
                style={[styles.pillBtn, { backgroundColor: colors.surface2 }]}
              >
                <Ionicons name="share-outline" size={17} color={colors.text} />
              </TouchableOpacity>
            </View>

            {/* Speed Selector */}
            {showSpeedMenu && (
              <View style={[styles.optionBar, { backgroundColor: colors.surface2 }]}>
                {SPEEDS.map((spd) => {
                  const active = Math.abs(playbackRate - spd) < 0.01;
                  return (
                    <TouchableOpacity
                      key={spd}
                      onPress={() => {
                        setPlaybackRate(spd);
                        setShowSpeedMenu(false);
                      }}
                      style={[
                        styles.optionChip,
                        active && { backgroundColor: colors.accent },
                      ]}
                    >
                      <Text
                        style={{
                          color: active ? '#fff' : colors.text,
                          fontWeight: '600',
                          fontSize: 13,
                        }}
                      >
                        {spd}x
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* Sleep Timer Selector */}
            {showSleepMenu && (
              <View style={[styles.optionBar, { backgroundColor: colors.surface2 }]}>
                {SLEEP_OPTIONS.map((mins) => {
                  const active = sleepTimerMinutes === mins;
                  return (
                    <TouchableOpacity
                      key={mins ?? 'off'}
                      onPress={() => {
                        setSleepTimer(mins);
                        setShowSleepMenu(false);
                      }}
                      style={[
                        styles.optionChip,
                        active && { backgroundColor: colors.accent },
                      ]}
                    >
                      <Text
                        style={{
                          color: active ? '#fff' : colors.text,
                          fontWeight: '600',
                          fontSize: 12.5,
                        }}
                      >
                        {mins === null ? t.player.sleepOff : `${mins}${t.player.sleepMinutes[0]}`}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  headerCenter: {
    alignItems: 'center',
    gap: 2,
  },
  headerEyebrow: {
    fontSize: 13,
    fontWeight: '700',
  },
  headerSub: {
    fontSize: 11,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: 22,
    paddingTop: 12,
  },
  stageWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 20,
  },
  videoContainer: {
    width: '100%',
    aspectRatio: 16 / 10,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  videoView: {
    width: '100%',
    height: '100%',
  },
  titleRow: {
    alignItems: 'center',
    gap: 12,
    marginTop: 6,
  },
  trackTitle: {
    fontSize: 21,
    fontWeight: '800',
  },
  trackSub: {
    fontSize: 12.5,
    marginTop: 4,
  },
  favBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sliderWrap: {
    marginTop: 18,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  timeText: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 22,
    paddingHorizontal: 4,
  },
  sideCtrl: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipBtn: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playCircle: {
    width: 74,
    height: 74,
    borderRadius: 37,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FA2D48',
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  repeatOneBadge: {
    fontSize: 9,
    fontWeight: '800',
    marginTop: -4,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginTop: 28,
  },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
  },
  pillText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  optionBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
    padding: 6,
    borderRadius: 16,
    gap: 6,
  },
  optionChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    alignItems: 'center',
  },
  queueWrap: {
    flex: 1,
    paddingHorizontal: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginVertical: 12,
  },
  queueRow: {
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 14,
    marginBottom: 6,
  },
  queueTitle: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  queueMeta: {
    fontSize: 12,
    marginTop: 2,
  },
});
