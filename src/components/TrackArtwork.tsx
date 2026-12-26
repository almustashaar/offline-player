import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { MediaItem, MediaKind } from '../types';
import { pickGradient } from '../theme/colors';

interface TrackArtworkProps {
  item: Pick<MediaItem, 'id' | 'name' | 'kind' | 'uri'>;
  size: number;
  borderRadius?: number;
  showShadow?: boolean;
}

function getKindIcon(kind: MediaKind): keyof typeof Ionicons.glyphMap {
  switch (kind) {
    case 'audio':
      return 'musical-notes';
    case 'video':
      return 'videocam';
    case 'image':
      return 'image';
    case 'pdf':
      return 'document-text';
    case 'doc':
      return 'reader';
    default:
      return 'document';
  }
}

export function TrackArtwork({
  item,
  size,
  borderRadius = 12,
  showShadow = false,
}: TrackArtworkProps) {
  const colors = pickGradient(item.id || item.name);
  const iconSize = Math.round(size * 0.44);

  const shadowStyle = showShadow
    ? {
        shadowColor: colors[0],
        shadowOpacity: 0.35,
        shadowRadius: 20,
        shadowOffset: { width: 0, height: 10 },
        elevation: 12,
      }
    : undefined;

  if (item.kind === 'image' && item.uri) {
    return (
      <View
        style={[
          styles.wrapper,
          { width: size, height: size, borderRadius },
          shadowStyle,
        ]}
      >
        <Image
          source={{ uri: item.uri }}
          style={{ width: size, height: size, borderRadius }}
          resizeMode="cover"
        />
      </View>
    );
  }

  return (
    <LinearGradient
      colors={colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.wrapper,
        { width: size, height: size, borderRadius },
        shadowStyle,
      ]}
    >
      <Ionicons name={getKindIcon(item.kind)} size={iconSize} color="rgba(255,255,255,0.95)" />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
