import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useApp } from '../context/AppContext';
import { usePlayer } from '../context/PlayerContext';
import { TrackArtwork } from './TrackArtwork';

export function MiniPlayer() {
  const { colors, rtl } = useApp();
  const {
    currentTrack,
    isPlaying,
    position,
    duration,
    togglePlayPause,
    skipNext,
    setNowPlayingOpen,
  } = usePlayer();

  if (!currentTrack) return null;

  const progress = duration > 0 ? Math.min(1, Math.max(0, position / duration)) : 0;

  return (
    <TouchableOpacity
      activeOpacity={0.92}
      onPress={() => setNowPlayingOpen(true)}
      style={[
        styles.container,
        {
          backgroundColor: colors.surface2,
          borderColor: colors.border,
          flexDirection: rtl ? 'row-reverse' : 'row',
        },
      ]}
    >
      <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
        <View
          style={[
            styles.progressFill,
            { backgroundColor: colors.accent, width: `${progress * 100}%` },
          ]}
        />
      </View>

      <TrackArtwork item={currentTrack} size={42} borderRadius={9} />

      <View style={[styles.meta, { alignItems: rtl ? 'flex-end' : 'flex-start' }]}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
          {currentTrack.name}
        </Text>
        <Text style={[styles.sub, { color: colors.textSecondary }]} numberOfLines={1}>
          {currentTrack.extension.toUpperCase() || currentTrack.kind.toUpperCase()}
        </Text>
      </View>

      <View style={[styles.controls, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity
          hitSlop={10}
          onPress={(e) => {
            e.stopPropagation();
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            togglePlayPause();
          }}
          style={styles.ctrlBtn}
        >
          <Ionicons name={isPlaying ? 'pause' : 'play'} size={24} color={colors.text} />
        </TouchableOpacity>
        <TouchableOpacity
          hitSlop={10}
          onPress={(e) => {
            e.stopPropagation();
            Haptics.selectionAsync().catch(() => {});
            skipNext();
          }}
          style={styles.ctrlBtn}
        >
          <Ionicons
            name={rtl ? 'play-skip-back' : 'play-skip-forward'}
            size={21}
            color={colors.text}
          />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 10,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    gap: 11,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  progressTrack: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 2.5,
  },
  progressFill: {
    height: 2.5,
  },
  meta: {
    flex: 1,
    justifyContent: 'center',
    gap: 2,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
  },
  sub: {
    fontSize: 11.5,
  },
  controls: {
    alignItems: 'center',
    gap: 8,
  },
  ctrlBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
