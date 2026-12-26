import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { usePlayer } from '../context/PlayerContext';
import { MediaItem } from '../types';
import { TrackArtwork } from '../components/TrackArtwork';
import { formatDuration } from '../services/fileService';

interface PlaylistsScreenProps {
  onOpenActions: (item: MediaItem) => void;
  onPreview: (item: MediaItem) => void;
}

export function PlaylistsScreen({ onOpenActions, onPreview }: PlaylistsScreenProps) {
  const {
    colors,
    t,
    rtl,
    items,
    playlists,
    createPlaylist,
    deletePlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
  } = useApp();
  const { playTrack, playQueue } = usePlayer();
  const insets = useSafeAreaInsets();

  const [selectedId, setSelectedId] = useState<'favorites' | string | null>(null);
  const [createModal, setCreateModal] = useState(false);
  const [addTracksModal, setAddTracksModal] = useState(false);
  const [plName, setPlName] = useState('');

  const favorites = useMemo(() => items.filter((it) => it.isFavorite), [items]);
  const selectedPlaylist =
    selectedId && selectedId !== 'favorites'
      ? playlists.find((p) => p.id === selectedId) || null
      : null;

  const selectedTracks = useMemo(() => {
    if (selectedId === 'favorites') return favorites;
    if (!selectedPlaylist) return [];
    return selectedPlaylist.trackIds
      .map((id) => items.find((it) => it.id === id))
      .filter((it): it is MediaItem => Boolean(it));
  }, [selectedId, favorites, selectedPlaylist, items]);

  const handleCreate = () => {
    const clean = plName.trim();
    if (!clean) return;
    createPlaylist(clean);
    setPlName('');
    setCreateModal(false);
  };

  if (selectedId) {
    const title =
      selectedId === 'favorites' ? t.playlists.favoritesTitle : selectedPlaylist?.name || '';
    const playable = selectedTracks.filter((it) => it.kind === 'audio' || it.kind === 'video');

    return (
      <View style={[styles.root, { backgroundColor: colors.bg }]}>
        <ScrollView
          contentContainerStyle={{
            paddingTop: Math.max(insets.top, 14) + 8,
            paddingHorizontal: 16,
            paddingBottom: 140,
          }}
        >
          <View style={[styles.detailHeader, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <TouchableOpacity
              onPress={() => setSelectedId(null)}
              style={[styles.iconBtn, { backgroundColor: colors.surface2 }]}
            >
              <Ionicons
                name={rtl ? 'chevron-forward' : 'chevron-back'}
                size={22}
                color={colors.text}
              />
            </TouchableOpacity>
            <Text style={[styles.detailTitle, { color: colors.text }]} numberOfLines={1}>
              {title}
            </Text>
            {selectedId !== 'favorites' && selectedPlaylist ? (
              <TouchableOpacity
                onPress={() => {
                  Alert.alert(selectedPlaylist.name, t.playlists.deletePlaylistMsg, [
                    { text: t.common.cancel, style: 'cancel' },
                    {
                      text: t.common.delete,
                      style: 'destructive',
                      onPress: () => {
                        deletePlaylist(selectedPlaylist.id);
                        setSelectedId(null);
                      },
                    },
                  ]);
                }}
                style={[styles.iconBtn, { backgroundColor: colors.dangerSoft }]}
              >
                <Ionicons name="trash-outline" size={20} color={colors.danger} />
              </TouchableOpacity>
            ) : (
              <View style={{ width: 40 }} />
            )}
          </View>

          <View style={[styles.actionRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <TouchableOpacity
              onPress={() => playQueue(playable, 0, false)}
              disabled={!playable.length}
              style={[
                styles.bigBtn,
                { backgroundColor: colors.accent, opacity: playable.length ? 1 : 0.45 },
              ]}
            >
              <Ionicons name="play" size={18} color="#fff" />
              <Text style={styles.bigBtnText}>{t.library.playAll}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => playQueue(playable, 0, true)}
              disabled={!playable.length}
              style={[
                styles.bigBtn,
                { backgroundColor: colors.surface2, opacity: playable.length ? 1 : 0.45 },
              ]}
            >
              <Ionicons name="shuffle" size={18} color={colors.text} />
              <Text style={[styles.bigBtnText, { color: colors.text }]}>{t.library.shuffle}</Text>
            </TouchableOpacity>
            {selectedId !== 'favorites' && (
              <TouchableOpacity
                onPress={() => setAddTracksModal(true)}
                style={[styles.addTrackBtn, { backgroundColor: colors.surface2 }]}
              >
                <Ionicons name="add" size={22} color={colors.accent} />
              </TouchableOpacity>
            )}
          </View>

          {selectedTracks.length === 0 ? (
            <View style={[styles.emptyBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={{ color: colors.textMuted, textAlign: 'center', lineHeight: 20 }}>
                {t.playlists.noTracks}
              </Text>
              {selectedId !== 'favorites' && (
                <TouchableOpacity
                  onPress={() => setAddTracksModal(true)}
                  style={[styles.emptyBtn, { backgroundColor: colors.accent }]}
                >
                  <Text style={{ color: '#fff', fontWeight: '700' }}>{t.playlists.addTracks}</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            selectedTracks.map((item) => (
              <TouchableOpacity
                key={item.id}
                onPress={() =>
                  item.kind === 'audio' || item.kind === 'video'
                    ? playTrack(item, playable)
                    : onPreview(item)
                }
                style={[
                  styles.trackRow,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    flexDirection: rtl ? 'row-reverse' : 'row',
                  },
                ]}
              >
                <TrackArtwork item={item} size={46} borderRadius={10} />
                <View style={{ flex: 1, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
                  <Text style={[styles.trackName, { color: colors.text }]} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                    {item.extension.toUpperCase()}
                    {item.duration ? ` • ${formatDuration(item.duration)}` : ''}
                  </Text>
                </View>
                {selectedId !== 'favorites' && selectedPlaylist ? (
                  <TouchableOpacity
                    onPress={() => removeTrackFromPlaylist(selectedPlaylist.id, item.id)}
                    hitSlop={10}
                  >
                    <Ionicons name="remove-circle-outline" size={22} color={colors.danger} />
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity onPress={() => onOpenActions(item)} hitSlop={10}>
                    <Ionicons name="ellipsis-horizontal" size={20} color={colors.textSecondary} />
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
            ))
          )}
        </ScrollView>

        {/* Add Tracks Modal */}
        <Modal visible={addTracksModal} transparent animationType="slide">
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => setAddTracksModal(false)}
            style={[styles.overlay, { backgroundColor: colors.overlay }]}
          >
            <TouchableOpacity
              activeOpacity={1}
              style={[styles.sheet, { backgroundColor: colors.surface }]}
            >
              <Text style={[styles.sheetTitle, { color: colors.text, textAlign: rtl ? 'right' : 'left' }]}>
                {t.playlists.addTracks}
              </Text>
              <ScrollView style={{ maxHeight: 340 }}>
                {items.map((it) => {
                  const included = selectedPlaylist?.trackIds.includes(it.id);
                  return (
                    <TouchableOpacity
                      key={it.id}
                      onPress={() => {
                        if (!selectedPlaylist) return;
                        if (included) removeTrackFromPlaylist(selectedPlaylist.id, it.id);
                        else addTrackToPlaylist(selectedPlaylist.id, it.id);
                      }}
                      style={[
                        styles.pickRow,
                        { borderBottomColor: colors.border, flexDirection: rtl ? 'row-reverse' : 'row' },
                      ]}
                    >
                      <TrackArtwork item={it} size={40} borderRadius={9} />
                      <Text
                        style={{
                          flex: 1,
                          color: colors.text,
                          fontSize: 14.5,
                          textAlign: rtl ? 'right' : 'left',
                        }}
                        numberOfLines={1}
                      >
                        {it.name}
                      </Text>
                      <Ionicons
                        name={included ? 'checkmark-circle' : 'add-circle-outline'}
                        size={23}
                        color={included ? colors.success : colors.textSecondary}
                      />
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
              <TouchableOpacity
                onPress={() => setAddTracksModal(false)}
                style={[styles.doneBtn, { backgroundColor: colors.accent }]}
              >
                <Text style={{ color: '#fff', fontWeight: '700' }}>{t.common.done}</Text>
              </TouchableOpacity>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: Math.max(insets.top, 14) + 8,
          paddingHorizontal: 16,
          paddingBottom: 140,
        }}
      >
        <View style={[styles.topRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <Text style={[styles.title, { color: colors.text }]}>{t.playlists.title}</Text>
          <TouchableOpacity
            onPress={() => setCreateModal(true)}
            style={[styles.newBtn, { backgroundColor: colors.accent }]}
          >
            <Ionicons name="add" size={18} color="#fff" />
            <Text style={styles.newBtnText}>{t.playlists.newPlaylist}</Text>
          </TouchableOpacity>
        </View>

        {/* Favorites Smart Playlist */}
        <TouchableOpacity
          onPress={() => setSelectedId('favorites')}
          activeOpacity={0.85}
          style={{ marginTop: 12 }}
        >
          <LinearGradient
            colors={['#FA2D48', '#BF5AF2']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.favBanner, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
          >
            <View style={styles.favIconWrap}>
              <Ionicons name="heart" size={28} color="#fff" />
            </View>
            <View style={{ flex: 1, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
              <Text style={styles.favTitle}>{t.playlists.favoritesTitle}</Text>
              <Text style={styles.favSub}>
                {favorites.length} {t.common.tracks} • {t.playlists.favoritesSub}
              </Text>
            </View>
            <Ionicons
              name={rtl ? 'chevron-back' : 'chevron-forward'}
              size={22}
              color="rgba(255,255,255,0.8)"
            />
          </LinearGradient>
        </TouchableOpacity>

        {/* Custom Playlists */}
        {playlists.length === 0 ? (
          <View style={[styles.emptyBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="albums-outline" size={44} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {t.playlists.emptyTitle}
            </Text>
            <Text style={{ color: colors.textMuted, textAlign: 'center', fontSize: 13.5 }}>
              {t.playlists.emptySubtitle}
            </Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {playlists.map((pl) => (
              <TouchableOpacity
                key={pl.id}
                onPress={() => setSelectedId(pl.id)}
                style={[
                  styles.plCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <LinearGradient
                  colors={[pl.accent, `${pl.accent}99`]}
                  style={styles.plArt}
                >
                  <Ionicons name="musical-notes" size={32} color="#fff" />
                </LinearGradient>
                <Text style={[styles.plName, { color: colors.text }]} numberOfLines={1}>
                  {pl.name}
                </Text>
                <Text style={[styles.plCount, { color: colors.textMuted }]}>
                  {pl.trackIds.length} {t.common.tracks}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Create Playlist Modal */}
      <Modal visible={createModal} transparent animationType="fade">
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setCreateModal(false)}
          style={[styles.centerOverlay, { backgroundColor: colors.overlay }]}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[styles.modalBox, { backgroundColor: colors.surface }]}
          >
            <Text style={[styles.modalTitle, { color: colors.text, textAlign: rtl ? 'right' : 'left' }]}>
              {t.playlists.newPlaylist}
            </Text>
            <TextInput
              value={plName}
              onChangeText={setPlName}
              placeholder={t.playlists.playlistNamePlaceholder}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.modalInput,
                { backgroundColor: colors.surface2, color: colors.text, textAlign: rtl ? 'right' : 'left' },
              ]}
              autoFocus
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                onPress={() => setCreateModal(false)}
                style={[styles.modalBtn, { backgroundColor: colors.surface2 }]}
              >
                <Text style={{ color: colors.text, fontWeight: '600' }}>{t.common.cancel}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleCreate}
                style={[styles.modalBtn, { backgroundColor: colors.accent }]}
              >
                <Text style={{ color: '#fff', fontWeight: '700' }}>{t.common.create}</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topRow: { alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  title: { fontSize: 30, fontWeight: '800' },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 16,
  },
  newBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  favBanner: {
    borderRadius: 20,
    padding: 18,
    alignItems: 'center',
    gap: 14,
  },
  favIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  favTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  favSub: { color: 'rgba(255,255,255,0.85)', fontSize: 12.5, marginTop: 3 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 18,
    rowGap: 14,
  },
  plCard: {
    width: '48%',
    padding: 12,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
  },
  plArt: {
    width: '100%',
    aspectRatio: 1.15,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  plName: { fontSize: 15, fontWeight: '700' },
  plCount: { fontSize: 12, marginTop: 2 },
  emptyBox: {
    marginTop: 22,
    padding: 28,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: { fontSize: 16.5, fontWeight: '700' },
  emptyBtn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12, marginTop: 6 },
  detailHeader: { alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 16 },
  detailTitle: { flex: 1, fontSize: 22, fontWeight: '800', textAlign: 'center' },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  actionRow: { gap: 10, marginBottom: 18 },
  bigBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
  },
  bigBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  addTrackBtn: { width: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  trackRow: {
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 8,
  },
  trackName: { fontSize: 14.5, fontWeight: '600' },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 34,
    gap: 12,
  },
  sheetTitle: { fontSize: 17, fontWeight: '800' },
  pickRow: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  doneBtn: { alignItems: 'center', paddingVertical: 12, borderRadius: 12 },
  centerOverlay: { flex: 1, justifyContent: 'center', padding: 24 },
  modalBox: { borderRadius: 20, padding: 20, gap: 14 },
  modalTitle: { fontSize: 17, fontWeight: '800' },
  modalInput: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  modalBtn: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 12 },
});
