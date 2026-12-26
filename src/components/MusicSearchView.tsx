import React, { useEffect, useState, useCallback } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useApp } from '../context/AppContext';
import { usePlayer } from '../context/PlayerContext';
import {
  ArchiveCollection,
  ArchiveTrack,
  fetchArchiveTracks,
  formatDownloadCount,
  searchArchiveAudio,
} from '../services/musicSearchService';
import { formatBytes, formatDuration } from '../services/fileService';
import { MediaItem } from '../types';

type CategoryKey =
  | 'trending'
  | 'arabic'
  | 'chill'
  | 'piano'
  | 'classical'
  | 'acoustic'
  | 'podcast';

const CATEGORIES: { key: CategoryKey; query: string }[] = [
  { key: 'trending', query: 'music OR song' },
  { key: 'arabic', query: 'arabic OR عربي OR nasheed OR oud' },
  { key: 'chill', query: 'chill OR ambient OR lofi' },
  { key: 'piano', query: 'piano instrumental' },
  { key: 'classical', query: 'classical symphony mozart beethoven' },
  { key: 'acoustic', query: 'acoustic guitar vocal' },
  { key: 'podcast', query: 'podcast audiobook' },
];

export function MusicSearchView() {
  const { colors, t, rtl, items, downloads, startDownload } = useApp();
  const { playTrack } = usePlayer();

  const [query, setQuery] = useState('');
  const [activeCat, setActiveCat] = useState<CategoryKey>('trending');
  const [results, setResults] = useState<ArchiveCollection[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedCol, setSelectedCol] = useState<ArchiveCollection | null>(null);
  const [tracks, setTracks] = useState<ArchiveTrack[]>([]);
  const [tracksLoading, setTracksLoading] = useState(false);
  const [downloadingAll, setDownloadingAll] = useState(false);

  const runSearch = useCallback(async (searchText: string) => {
    setLoading(true);
    setError(null);
    try {
      const list = await searchArchiveAudio(searchText, 24);
      setResults(list);
    } catch (err: any) {
      setError(err?.message || 'Search failed');
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    runSearch(CATEGORIES[0].query);
  }, [runSearch]);

  const handleCategoryPress = (cat: { key: CategoryKey; query: string }) => {
    setActiveCat(cat.key);
    setQuery('');
    runSearch(cat.query);
  };

  const handleSubmitSearch = () => {
    const clean = query.trim();
    if (!clean) {
      runSearch(CATEGORIES[0].query);
      return;
    }
    runSearch(clean);
  };

  const openCollection = async (col: ArchiveCollection) => {
    setSelectedCol(col);
    setTracks([]);
    setTracksLoading(true);
    try {
      const list = await fetchArchiveTracks(col.identifier, col.creator);
      setTracks(list);
    } catch {
      setTracks([]);
    } finally {
      setTracksLoading(false);
    }
  };

  const isTrackSaved = (url: string) => items.some((it) => it.sourceUrl === url);

  const getTrackDownload = (url: string) =>
    downloads.find((d) => d.url === url && d.status === 'downloading');

  const handlePreviewTrack = (track: ArchiveTrack) => {
    const streamItem: MediaItem = {
      id: `stream_${track.id}`,
      name: track.title,
      fileName: track.fileName,
      uri: track.url,
      mimeType: `audio/${track.extension === 'mp3' ? 'mpeg' : track.extension}`,
      extension: track.extension,
      kind: 'audio',
      size: track.size,
      duration: track.duration,
      addedAt: Date.now(),
      isFavorite: false,
      folderId: null,
      source: 'url',
      sourceUrl: track.url,
    };
    playTrack(streamItem, [streamItem], false);
  };

  const handleDownloadTrack = async (track: ArchiveTrack) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const safeName = track.fileName.toLowerCase().endsWith(`.${track.extension}`)
      ? track.fileName
      : `${track.title}.${track.extension}`;
    const saved = await startDownload(track.url, {
      fileName: safeName,
      source: 'url',
    });
    if (saved) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } else {
      Alert.alert(t.common.error, t.browser.downloadError);
    }
  };

  const handleDownloadAll = async () => {
    const unsaved = tracks.filter((tr) => !isTrackSaved(tr.url)).slice(0, 10);
    if (!unsaved.length) return;
    setDownloadingAll(true);
    let ok = 0;
    for (const tr of unsaved) {
      const saved = await startDownload(tr.url, {
        fileName: tr.fileName,
        source: 'url',
      });
      if (saved) ok++;
    }
    setDownloadingAll(false);
    Alert.alert(t.common.success, `${t.transfer.importedCount} ${ok} ${t.transfer.filesAdded}`);
  };

  return (
    <View style={{ flex: 1 }}>
      {/* Search Bar */}
      <View style={[styles.searchRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.surface2, flexDirection: rtl ? 'row-reverse' : 'row' },
          ]}
        >
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={handleSubmitSearch}
            placeholder={t.music.searchPlaceholder}
            placeholderTextColor={colors.textMuted}
            returnKeyType="search"
            style={[
              styles.searchInput,
              { color: colors.text, textAlign: rtl ? 'right' : 'left' },
            ]}
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={17} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity
          onPress={handleSubmitSearch}
          style={[styles.searchBtn, { backgroundColor: colors.accent }]}
        >
          <Text style={styles.searchBtnText}>{t.music.searchBtn}</Text>
        </TouchableOpacity>
      </View>

      {/* Categories */}
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[
            styles.catRow,
            { flexDirection: rtl ? 'row-reverse' : 'row' },
          ]}
        >
          {CATEGORIES.map((cat) => {
            const active = activeCat === cat.key && !query.trim();
            return (
              <TouchableOpacity
                key={cat.key}
                onPress={() => handleCategoryPress(cat)}
                style={[
                  styles.catChip,
                  { backgroundColor: active ? colors.accent : colors.surface2 },
                ]}
              >
                <Text
                  style={{
                    color: active ? '#fff' : colors.textSecondary,
                    fontSize: 12.5,
                    fontWeight: '700',
                  }}
                >
                  {t.music.categories[cat.key]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Source Info */}
      <View style={[styles.noteWrap, { backgroundColor: colors.surface2 }]}>
        <Ionicons name="musical-notes" size={15} color={colors.accent} />
        <Text
          style={{
            flex: 1,
            color: colors.textSecondary,
            fontSize: 11.5,
            lineHeight: 16,
            textAlign: rtl ? 'right' : 'left',
          }}
        >
          {t.music.sourceNote}
        </Text>
      </View>

      {/* Results List */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Ionicons name="cloud-offline-outline" size={44} color={colors.textMuted} />
          <Text style={{ color: colors.textMuted, marginTop: 8 }}>{error}</Text>
          <TouchableOpacity
            onPress={handleSubmitSearch}
            style={[styles.retryBtn, { backgroundColor: colors.accent }]}
          >
            <Text style={{ color: '#fff', fontWeight: '700' }}>{t.music.searchBtn}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.identifier}
          contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 150, paddingTop: 6 }}
          ListEmptyComponent={
            <Text style={{ color: colors.textMuted, textAlign: 'center', marginTop: 40 }}>
              {t.music.noResults}
            </Text>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => openCollection(item)}
              activeOpacity={0.78}
              style={[
                styles.colRow,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  flexDirection: rtl ? 'row-reverse' : 'row',
                },
              ]}
            >
              <Image
                source={{ uri: item.coverUrl }}
                style={[styles.cover, { backgroundColor: colors.surface2 }]}
              />
              <View style={{ flex: 1, alignItems: rtl ? 'flex-end' : 'flex-start', gap: 3 }}>
                <Text style={[styles.colTitle, { color: colors.text }]} numberOfLines={2}>
                  {item.title}
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12 }} numberOfLines={1}>
                  {item.creator}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                  {formatDownloadCount(item.downloads)} {t.music.downloadsCount} • MP3
                </Text>
              </View>
              <View style={[styles.openPill, { backgroundColor: colors.accentSoft }]}>
                <Ionicons name="download-outline" size={18} color={colors.accent} />
              </View>
            </TouchableOpacity>
          )}
        />
      )}

      {/* Collection Tracks Modal */}
      <Modal
        visible={Boolean(selectedCol)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedCol(null)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setSelectedCol(null)}
          style={[styles.overlay, { backgroundColor: colors.overlay }]}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[styles.sheet, { backgroundColor: colors.surface }]}
          >
            <View style={[styles.sheetHead, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              <Image
                source={{ uri: selectedCol?.coverUrl }}
                style={[styles.sheetCover, { backgroundColor: colors.surface2 }]}
              />
              <View style={{ flex: 1, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
                <Text style={[styles.sheetTitle, { color: colors.text }]} numberOfLines={2}>
                  {selectedCol?.title}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                  {selectedCol?.creator}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedCol(null)}>
                <Ionicons name="close-circle" size={26} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            {tracks.length > 1 && (
              <TouchableOpacity
                onPress={handleDownloadAll}
                disabled={downloadingAll}
                style={[styles.dlAllBtn, { backgroundColor: colors.accentSoft }]}
              >
                {downloadingAll ? (
                  <ActivityIndicator size="small" color={colors.accent} />
                ) : (
                  <>
                    <Ionicons name="download" size={16} color={colors.accent} />
                    <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 13 }}>
                      {t.music.downloadAll} ({Math.min(tracks.length, 10)})
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            )}

            {tracksLoading ? (
              <View style={{ paddingVertical: 40, alignItems: 'center' }}>
                <ActivityIndicator size="large" color={colors.accent} />
              </View>
            ) : tracks.length === 0 ? (
              <Text style={{ color: colors.textMuted, textAlign: 'center', paddingVertical: 28 }}>
                {t.music.noTracks}
              </Text>
            ) : (
              <ScrollView style={{ maxHeight: 380 }}>
                {tracks.map((tr) => {
                  const saved = isTrackSaved(tr.url);
                  const activeDl = getTrackDownload(tr.url);
                  return (
                    <View
                      key={tr.id}
                      style={[
                        styles.trackRow,
                        {
                          borderBottomColor: colors.border,
                          flexDirection: rtl ? 'row-reverse' : 'row',
                        },
                      ]}
                    >
                      <TouchableOpacity
                        onPress={() => handlePreviewTrack(tr)}
                        style={[styles.playSmall, { backgroundColor: colors.surface2 }]}
                      >
                        <Ionicons name="play" size={16} color={colors.text} />
                      </TouchableOpacity>

                      <View style={{ flex: 1, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
                        <Text style={[styles.trackTitle, { color: colors.text }]} numberOfLines={1}>
                          {tr.title}
                        </Text>
                        <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>
                          {tr.extension.toUpperCase()}
                          {tr.size ? ` • ${formatBytes(tr.size)}` : ''}
                          {tr.duration ? ` • ${formatDuration(tr.duration)}` : ''}
                        </Text>
                        {activeDl && (
                          <View style={[styles.progBg, { backgroundColor: colors.surface3 }]}>
                            <View
                              style={[
                                styles.progFill,
                                {
                                  backgroundColor: colors.accent,
                                  width: `${Math.round(activeDl.progress * 100)}%`,
                                },
                              ]}
                            />
                          </View>
                        )}
                      </View>

                      {saved ? (
                        <View style={[styles.savedBadge, { backgroundColor: 'rgba(48,209,88,0.16)' }]}>
                          <Ionicons name="checkmark" size={15} color={colors.success} />
                          <Text style={{ color: colors.success, fontSize: 11, fontWeight: '700' }}>
                            {t.music.savedBadge}
                          </Text>
                        </View>
                      ) : activeDl ? (
                        <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '700', width: 42, textAlign: 'center' }}>
                          {Math.round(activeDl.progress * 100)}%
                        </Text>
                      ) : (
                        <TouchableOpacity
                          onPress={() => handleDownloadTrack(tr)}
                          style={[styles.dlBtn, { backgroundColor: colors.accent }]}
                        >
                          <Ionicons name="arrow-down" size={16} color="#fff" />
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  searchRow: {
    paddingHorizontal: 14,
    paddingTop: 10,
    gap: 8,
    alignItems: 'center',
  },
  searchBox: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 13,
  },
  searchInput: { flex: 1, fontSize: 14 },
  searchBtn: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 13,
  },
  searchBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  catRow: { paddingHorizontal: 14, paddingVertical: 10, gap: 7 },
  catChip: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 16 },
  noteWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 14,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 11,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  retryBtn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12 },
  colRow: {
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 9,
  },
  cover: { width: 58, height: 58, borderRadius: 12 },
  colTitle: { fontSize: 14.5, fontWeight: '700' },
  openPill: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    paddingBottom: 34,
    gap: 12,
  },
  sheetHead: { alignItems: 'center', gap: 12 },
  sheetCover: { width: 52, height: 52, borderRadius: 12 },
  sheetTitle: { fontSize: 15.5, fontWeight: '800' },
  dlAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  trackRow: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  playSmall: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackTitle: { fontSize: 13.5, fontWeight: '600' },
  dlBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 10,
  },
  progBg: { height: 4, borderRadius: 2, overflow: 'hidden', width: '100%', marginTop: 4 },
  progFill: { height: 4, borderRadius: 2 },
});
