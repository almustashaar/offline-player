import React, { useState } from 'react';
import {
  Alert,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';
import { MediaItem } from '../types';
import { useApp } from '../context/AppContext';
import { TrackArtwork } from './TrackArtwork';
import { formatBytes } from '../services/fileService';

interface FileActionsSheetProps {
  item: MediaItem | null;
  onClose: () => void;
  onPlay: (item: MediaItem) => void;
  onPreview: (item: MediaItem) => void;
  onAddToPlaylist: (item: MediaItem) => void;
}

export function FileActionsSheet({
  item,
  onClose,
  onPlay,
  onPreview,
  onAddToPlaylist,
}: FileActionsSheetProps) {
  const {
    colors,
    t,
    rtl,
    folders,
    toggleFavorite,
    renameMediaItem,
    deleteMediaItem,
    moveItemToFolder,
  } = useApp();

  const [mode, setMode] = useState<'actions' | 'rename' | 'move' | 'info'>('actions');
  const [nameInput, setNameInput] = useState('');

  if (!item) return null;

  const closeAll = () => {
    setMode('actions');
    onClose();
  };

  const handleShare = async () => {
    try {
      const ok = await Sharing.isAvailableAsync();
      if (ok) await Sharing.shareAsync(item.uri);
    } catch {
      // ignore
    }
    closeAll();
  };

  const handleDelete = () => {
    Alert.alert(t.common.confirmDeleteTitle, t.common.confirmDeleteMsg, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.common.delete,
        style: 'destructive',
        onPress: async () => {
          await deleteMediaItem(item.id);
          closeAll();
        },
      },
    ]);
  };

  const ActionRow = ({
    icon,
    label,
    danger = false,
    onPress,
  }: {
    icon: keyof typeof Ionicons.glyphMap;
    label: string;
    danger?: boolean;
    onPress: () => void;
  }) => (
    <TouchableOpacity
      onPress={onPress}
      style={[
        styles.actionRow,
        { borderBottomColor: colors.border, flexDirection: rtl ? 'row-reverse' : 'row' },
      ]}
    >
      <Ionicons name={icon} size={21} color={danger ? colors.danger : colors.text} />
      <Text
        style={[
          styles.actionText,
          { color: danger ? colors.danger : colors.text, textAlign: rtl ? 'right' : 'left' },
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );

  return (
    <Modal visible={Boolean(item)} transparent animationType="fade" onRequestClose={closeAll}>
      <TouchableOpacity activeOpacity={1} onPress={closeAll} style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
        <TouchableOpacity
          activeOpacity={1}
          style={[styles.sheet, { backgroundColor: colors.surface }]}
        >
          <View style={[styles.head, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <TrackArtwork item={item} size={46} borderRadius={11} />
            <View style={{ flex: 1, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
              <Text style={[styles.headTitle, { color: colors.text }]} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={[styles.headMeta, { color: colors.textMuted }]}>
                {item.extension.toUpperCase()} • {formatBytes(item.size)}
              </Text>
            </View>
          </View>

          {mode === 'actions' && (
            <View>
              {(item.kind === 'audio' || item.kind === 'video') && (
                <ActionRow
                  icon="play-circle-outline"
                  label={t.player.nowPlaying}
                  onPress={() => {
                    onPlay(item);
                    closeAll();
                  }}
                />
              )}
              <ActionRow
                icon="eye-outline"
                label={t.library.preview}
                onPress={() => {
                  onPreview(item);
                  closeAll();
                }}
              />
              <ActionRow
                icon={item.isFavorite ? 'heart-dislike-outline' : 'heart-outline'}
                label={item.isFavorite ? t.library.removeFromFavorites : t.library.addToFavorites}
                onPress={() => {
                  toggleFavorite(item.id);
                  closeAll();
                }}
              />
              <ActionRow
                icon="list-outline"
                label={t.library.addToPlaylist}
                onPress={() => {
                  onAddToPlaylist(item);
                  closeAll();
                }}
              />
              <ActionRow
                icon="folder-outline"
                label={t.library.moveToFolder}
                onPress={() => setMode('move')}
              />
              <ActionRow
                icon="create-outline"
                label={t.common.rename}
                onPress={() => {
                  setNameInput(item.name);
                  setMode('rename');
                }}
              />
              <ActionRow
                icon="information-circle-outline"
                label={t.library.fileInfo}
                onPress={() => setMode('info')}
              />
              <ActionRow icon="share-outline" label={t.common.share} onPress={handleShare} />
              <ActionRow icon="trash-outline" label={t.common.delete} danger onPress={handleDelete} />
            </View>
          )}

          {mode === 'rename' && (
            <View style={styles.subBox}>
              <TextInput
                value={nameInput}
                onChangeText={setNameInput}
                placeholder={t.library.renamePlaceholder}
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surface2,
                    color: colors.text,
                    textAlign: rtl ? 'right' : 'left',
                  },
                ]}
                autoFocus
              />
              <View style={styles.btnRow}>
                <TouchableOpacity
                  onPress={() => setMode('actions')}
                  style={[styles.btn, { backgroundColor: colors.surface2 }]}
                >
                  <Text style={{ color: colors.text, fontWeight: '600' }}>{t.common.cancel}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    renameMediaItem(item.id, nameInput);
                    closeAll();
                  }}
                  style={[styles.btn, { backgroundColor: colors.accent }]}
                >
                  <Text style={{ color: '#fff', fontWeight: '700' }}>{t.common.save}</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {mode === 'move' && (
            <View style={styles.subBox}>
              <ActionRow
                icon="home-outline"
                label={`${t.library.rootFolder}${item.folderId === null ? ' ✓' : ''}`}
                onPress={() => {
                  moveItemToFolder(item.id, null);
                  closeAll();
                }}
              />
              {folders.map((folder) => (
                <ActionRow
                  key={folder.id}
                  icon="folder-outline"
                  label={`${folder.name}${item.folderId === folder.id ? ' ✓' : ''}`}
                  onPress={() => {
                    moveItemToFolder(item.id, folder.id);
                    closeAll();
                  }}
                />
              ))}
              <TouchableOpacity
                onPress={() => setMode('actions')}
                style={[styles.btn, { backgroundColor: colors.surface2, marginTop: 10 }]}
              >
                <Text style={{ color: colors.text, fontWeight: '600' }}>{t.common.back}</Text>
              </TouchableOpacity>
            </View>
          )}

          {mode === 'info' && (
            <View style={styles.subBox}>
              {[
                [t.library.infoFields.name, item.fileName],
                [t.library.infoFields.type, item.mimeType],
                [t.library.infoFields.size, formatBytes(item.size)],
                [t.library.infoFields.source, t.library.sourceLabels[item.source]],
                [t.library.infoFields.added, new Date(item.addedAt).toLocaleString()],
              ].map(([k, v]) => (
                <View
                  key={k}
                  style={[
                    styles.infoRow,
                    { borderBottomColor: colors.border, flexDirection: rtl ? 'row-reverse' : 'row' },
                  ]}
                >
                  <Text style={{ color: colors.textMuted, fontSize: 13 }}>{k}</Text>
                  <Text style={{ color: colors.text, fontSize: 13, flex: 1, textAlign: rtl ? 'left' : 'right' }} numberOfLines={2}>
                    {v}
                  </Text>
                </View>
              ))}
              <TouchableOpacity
                onPress={() => setMode('actions')}
                style={[styles.btn, { backgroundColor: colors.surface2, marginTop: 12 }]}
              >
                <Text style={{ color: colors.text, fontWeight: '600' }}>{t.common.back}</Text>
              </TouchableOpacity>
            </View>
          )}
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 34,
  },
  head: {
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  headTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  headMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  actionRow: {
    alignItems: 'center',
    gap: 14,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  actionText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
  },
  subBox: {
    gap: 10,
    paddingTop: 6,
  },
  input: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  btn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
  },
  infoRow: {
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
