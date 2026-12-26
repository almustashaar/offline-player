import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { usePlayer } from '../context/PlayerContext';
import { MediaItem, MediaKind, SortKey } from '../types';
import { TrackArtwork } from '../components/TrackArtwork';
import {
  formatBytes,
  formatDuration,
  importFromFiles,
  importFromPhotos,
} from '../services/fileService';

interface LibraryScreenProps {
  onOpenActions: (item: MediaItem) => void;
  onPreview: (item: MediaItem) => void;
}

type FilterKey = 'all' | 'audio' | 'video' | 'pdf' | 'image' | 'doc';
const FILTERS: FilterKey[] = ['all', 'audio', 'video', 'pdf', 'image', 'doc'];
const SORTS: SortKey[] = ['newest', 'name', 'size', 'type'];

export function LibraryScreen({ onOpenActions, onPreview }: LibraryScreenProps) {
  const {
    colors,
    t,
    rtl,
    items,
    folders,
    addMediaItems,
    createFolder,
    deleteFolder,
    toggleFavorite,
  } = useApp();
  const { currentTrack, isPlaying, playTrack, playQueue } = usePlayer();
  const insets = useSafeAreaInsets();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [sortKey, setSortKey] = useState<SortKey>('newest');
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [newFolderModal, setNewFolderModal] = useState(false);
  const [folderName, setFolderName] = useState('');

  const activeFolder = folders.find((f) => f.id === activeFolderId) || null;

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((it) => {
      if (activeFolderId !== null && it.folderId !== activeFolderId) return false;
      if (activeFolderId === null && !q && filter === 'all' && it.folderId !== null) return false;
      if (filter !== 'all' && it.kind !== (filter as MediaKind)) return false;
      if (q && !it.name.toLowerCase().includes(q) && !it.fileName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortKey === 'name') return a.name.localeCompare(b.name);
      if (sortKey === 'size') return b.size - a.size;
      if (sortKey === 'type') return a.kind.localeCompare(b.kind);
      return b.addedAt - a.addedAt;
    });
  }, [items, activeFolderId, filter, search, sortKey]);

  const playableItems = useMemo(
    () => filteredItems.filter((it) => it.kind === 'audio' || it.kind === 'video'),
    [filteredItems]
  );

  const handleImportFiles = async () => {
    try {
      const added = await importFromFiles(activeFolderId);
      if (added.length) {
        addMediaItems(added);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    } catch (err: any) {
      Alert.alert(t.common.error, err?.message || 'Import failed');
    }
  };

  const handleImportPhotos = async () => {
    try {
      const added = await importFromPhotos(activeFolderId);
      if (added.length) {
        addMediaItems(added);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    } catch (err: any) {
      Alert.alert(t.common.error, err?.message || 'Photos import failed');
    }
  };

  const handleCreateFolder = () => {
    const clean = folderName.trim();
    if (!clean) return;
    createFolder(clean);
    setFolderName('');
    setNewFolderModal(false);
  };

  const handleItemPress = (item: MediaItem) => {
    if (item.kind === 'audio' || item.kind === 'video') {
      playTrack(item, playableItems);
    } else {
      onPreview(item);
    }
  };

  const cycleSort = () => {
    const idx = SORTS.indexOf(sortKey);
    setSortKey(SORTS[(idx + 1) % SORTS.length]);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <FlatList
        data={filteredItems}
        keyExtractor={(it) => it.id}
        contentContainerStyle={{
          paddingTop: Math.max(insets.top, 14) + 8,
          paddingHorizontal: 16,
          paddingBottom: 140,
        }}
        ListHeaderComponent={
          <View>
            {/* Header */}
            <View style={[styles.topRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              <View style={{ flex: 1, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
                <Text style={[styles.title, { color: colors.text }]}>
                  {activeFolder ? activeFolder.name : t.library.title}
                </Text>
                <Text style={[styles.subtitle, { color: colors.textMuted }]}>
                  {items.length} {t.common.items} • {t.library.subtitle}
                </Text>
              </View>
              {activeFolder && (
                <TouchableOpacity
                  onPress={() => setActiveFolderId(null)}
                  style={[styles.backBtn, { backgroundColor: colors.surface2 }]}
                >
                  <Ionicons
                    name={rtl ? 'chevron-forward' : 'chevron-back'}
                    size={20}
                    color={colors.text}
                  />
                  <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600' }}>
                    {t.library.rootFolder}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Search */}
            <View
              style={[
                styles.searchWrap,
                {
                  backgroundColor: colors.surface2,
                  borderColor: colors.border,
                  flexDirection: rtl ? 'row-reverse' : 'row',
                },
              ]}
            >
              <Ionicons name="search" size={18} color={colors.textMuted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder={t.library.searchPlaceholder}
                placeholderTextColor={colors.textMuted}
                style={[styles.searchInput, { color: colors.text, textAlign: rtl ? 'right' : 'left' }]}
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            {/* Quick Import Cards */}
            <View style={[styles.quickRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              <TouchableOpacity
                onPress={handleImportFiles}
                style={[styles.quickCard, { backgroundColor: colors.accentSoft }]}
              >
                <Ionicons name="document-attach" size={20} color={colors.accent} />
                <Text style={[styles.quickText, { color: colors.accent }]} numberOfLines={1}>
                  {t.library.quickImport}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleImportPhotos}
                style={[styles.quickCard, { backgroundColor: colors.surface2 }]}
              >
                <Ionicons name="images" size={20} color="#0A84FF" />
                <Text style={[styles.quickText, { color: colors.text }]} numberOfLines={1}>
                  {t.library.quickPhotos}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setNewFolderModal(true)}
                style={[styles.quickCard, { backgroundColor: colors.surface2 }]}
              >
                <Ionicons name="folder-open" size={20} color="#FF9F0A" />
                <Text style={[styles.quickText, { color: colors.text }]} numberOfLines={1}>
                  {t.library.newFolder}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Filters + Sort */}
            <View style={[styles.filterBar, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={[styles.chipRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
              >
                {FILTERS.map((key) => {
                  const active = filter === key;
                  return (
                    <TouchableOpacity
                      key={key}
                      onPress={() => setFilter(key)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? colors.accent : colors.surface2,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: active ? '#fff' : colors.textSecondary,
                          fontSize: 12.5,
                          fontWeight: '600',
                        }}
                      >
                        {t.library.filters[key]}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
              <TouchableOpacity
                onPress={cycleSort}
                style={[styles.sortBtn, { backgroundColor: colors.surface2 }]}
              >
                <Ionicons name="swap-vertical" size={16} color={colors.textSecondary} />
                <Text style={{ color: colors.textSecondary, fontSize: 11.5, fontWeight: '600' }}>
                  {t.library.sortOptions[sortKey]}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Folders Row */}
            {activeFolderId === null && !search && filter === 'all' && folders.length > 0 && (
              <View style={styles.sectionBlock}>
                <Text
                  style={[
                    styles.sectionLabel,
                    { color: colors.textSecondary, textAlign: rtl ? 'right' : 'left' },
                  ]}
                >
                  {t.library.folders}
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 10 }}
                >
                  {folders.map((folder) => {
                    const count = items.filter((it) => it.folderId === folder.id).length;
                    return (
                      <TouchableOpacity
                        key={folder.id}
                        onPress={() => setActiveFolderId(folder.id)}
                        onLongPress={() => {
                          Alert.alert(folder.name, t.library.deleteFolderMsg, [
                            { text: t.common.cancel, style: 'cancel' },
                            {
                              text: t.common.delete,
                              style: 'destructive',
                              onPress: () => deleteFolder(folder.id),
                            },
                          ]);
                        }}
                        style={[
                          styles.folderCard,
                          { backgroundColor: colors.surface, borderColor: colors.border },
                        ]}
                      >
                        <Ionicons name="folder" size={28} color={folder.color} />
                        <Text
                          style={[styles.folderName, { color: colors.text }]}
                          numberOfLines={1}
                        >
                          {folder.name}
                        </Text>
                        <Text style={[styles.folderCount, { color: colors.textMuted }]}>
                          {count} {t.common.items}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {/* Play All / Shuffle bar */}
            {playableItems.length > 0 && (
              <View style={[styles.playBar, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                <TouchableOpacity
                  onPress={() => playQueue(playableItems, 0, false)}
                  style={[styles.playAllBtn, { backgroundColor: colors.accent }]}
                >
                  <Ionicons name="play" size={16} color="#fff" />
                  <Text style={styles.playAllText}>{t.library.playAll}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => playQueue(playableItems, 0, true)}
                  style={[styles.shuffleBtn, { backgroundColor: colors.surface2 }]}
                >
                  <Ionicons name="shuffle" size={16} color={colors.text} />
                  <Text style={[styles.shuffleText, { color: colors.text }]}>
                    {t.library.shuffle}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            <Text
              style={[
                styles.sectionLabel,
                {
                  color: colors.textSecondary,
                  textAlign: rtl ? 'right' : 'left',
                  marginTop: 14,
                  marginBottom: 8,
                },
              ]}
            >
              {t.library.files} ({filteredItems.length})
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const isCurrent = currentTrack?.id === item.id;
          return (
            <TouchableOpacity
              onPress={() => handleItemPress(item)}
              onLongPress={() => onOpenActions(item)}
              activeOpacity={0.75}
              style={[
                styles.itemRow,
                {
                  backgroundColor: isCurrent ? colors.accentSoft : colors.surface,
                  borderColor: isCurrent ? colors.accent : colors.border,
                  flexDirection: rtl ? 'row-reverse' : 'row',
                },
              ]}
            >
              <TrackArtwork item={item} size={50} borderRadius={12} />

              <View style={{ flex: 1, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
                <Text
                  style={[
                    styles.itemTitle,
                    { color: isCurrent ? colors.accent : colors.text },
                  ]}
                  numberOfLines={1}
                >
                  {item.name}
                </Text>
                <Text style={[styles.itemMeta, { color: colors.textMuted }]} numberOfLines={1}>
                  {item.extension.toUpperCase() || item.kind.toUpperCase()} • {formatBytes(item.size)}
                  {item.duration ? ` • ${formatDuration(item.duration)}` : ''}
                </Text>
              </View>

              <View style={[styles.rowActions, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                {isCurrent && (
                  <Ionicons
                    name={isPlaying ? 'volume-high' : 'pause-circle'}
                    size={18}
                    color={colors.accent}
                  />
                )}
                <TouchableOpacity onPress={() => toggleFavorite(item.id)} hitSlop={8}>
                  <Ionicons
                    name={item.isFavorite ? 'heart' : 'heart-outline'}
                    size={19}
                    color={item.isFavorite ? colors.accent : colors.textMuted}
                  />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => onOpenActions(item)} hitSlop={8}>
                  <Ionicons name="ellipsis-horizontal" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={[styles.emptyIcon, { backgroundColor: colors.accentSoft }]}>
              <Ionicons name="musical-notes" size={34} color={colors.accent} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>{t.library.emptyTitle}</Text>
            <Text style={[styles.emptySub, { color: colors.textMuted }]}>
              {t.library.emptySubtitle}
            </Text>
            <TouchableOpacity
              onPress={handleImportFiles}
              style={[styles.emptyBtn, { backgroundColor: colors.accent }]}
            >
              <Ionicons name="add" size={18} color="#fff" />
              <Text style={styles.emptyBtnText}>{t.library.importNow}</Text>
            </TouchableOpacity>
          </View>
        }
      />

      {/* New Folder Modal */}
      <Modal visible={newFolderModal} transparent animationType="fade">
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setNewFolderModal(false)}
          style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[styles.modalBox, { backgroundColor: colors.surface }]}
          >
            <Text style={[styles.modalTitle, { color: colors.text, textAlign: rtl ? 'right' : 'left' }]}>
              {t.library.newFolder}
            </Text>
            <TextInput
              value={folderName}
              onChangeText={setFolderName}
              placeholder={t.library.folderNamePlaceholder}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.modalInput,
                { backgroundColor: colors.surface2, color: colors.text, textAlign: rtl ? 'right' : 'left' },
              ]}
              autoFocus
            />
            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                onPress={() => setNewFolderModal(false)}
                style={[styles.modalBtn, { backgroundColor: colors.surface2 }]}
              >
                <Text style={{ color: colors.text, fontWeight: '600' }}>{t.common.cancel}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleCreateFolder}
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
  topRow: { alignItems: 'center', gap: 10, marginBottom: 14 },
  title: { fontSize: 30, fontWeight: '800' },
  subtitle: { fontSize: 12.5, marginTop: 2 },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
  },
  searchWrap: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchInput: { flex: 1, fontSize: 14.5 },
  quickRow: { gap: 8, marginTop: 12 },
  quickCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 14,
  },
  quickText: { fontSize: 12, fontWeight: '700' },
  filterBar: { alignItems: 'center', gap: 8, marginTop: 14 },
  chipRow: { gap: 7 },
  chip: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 16 },
  sortBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
  },
  sectionBlock: { marginTop: 16 },
  sectionLabel: { fontSize: 13, fontWeight: '700', marginBottom: 8 },
  folderCard: {
    width: 118,
    padding: 12,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  folderName: { fontSize: 13.5, fontWeight: '700', marginTop: 4 },
  folderCount: { fontSize: 11.5 },
  playBar: { gap: 10, marginTop: 14 },
  playAllBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 13,
  },
  playAllText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  shuffleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 13,
  },
  shuffleText: { fontWeight: '700', fontSize: 14 },
  itemRow: {
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 8,
  },
  itemTitle: { fontSize: 14.5, fontWeight: '600' },
  itemMeta: { fontSize: 12, marginTop: 3 },
  rowActions: { alignItems: 'center', gap: 12, paddingHorizontal: 4 },
  emptyCard: {
    alignItems: 'center',
    padding: 28,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 16,
    gap: 10,
  },
  emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 17, fontWeight: '700' },
  emptySub: { fontSize: 13.5, textAlign: 'center', lineHeight: 20 },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 14,
    marginTop: 8,
  },
  emptyBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  modalOverlay: { flex: 1, justifyContent: 'center', padding: 24 },
  modalBox: { borderRadius: 20, padding: 20, gap: 14 },
  modalTitle: { fontSize: 17, fontWeight: '800' },
  modalInput: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  modalBtnRow: { flexDirection: 'row', gap: 10 },
  modalBtn: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 12 },
});
