import React, { useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MediaItem } from '../types';
import { useApp } from '../context/AppContext';

interface PlaylistPickerModalProps {
  item: MediaItem | null;
  onClose: () => void;
}

export function PlaylistPickerModal({ item, onClose }: PlaylistPickerModalProps) {
  const { colors, t, rtl, playlists, createPlaylist, addTrackToPlaylist } = useApp();
  const [newName, setNewName] = useState('');

  if (!item) return null;

  const handleCreateAndAdd = () => {
    const clean = newName.trim();
    if (!clean) return;
    const pl = createPlaylist(clean);
    addTrackToPlaylist(pl.id, item.id);
    setNewName('');
    onClose();
  };

  return (
    <Modal visible={Boolean(item)} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity activeOpacity={1} onPress={onClose} style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
        <TouchableOpacity activeOpacity={1} style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <Text style={[styles.title, { color: colors.text, textAlign: rtl ? 'right' : 'left' }]}>
            {t.playlists.pickTitle}
          </Text>

          <View style={[styles.createRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder={t.playlists.playlistNamePlaceholder}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                {
                  backgroundColor: colors.surface2,
                  color: colors.text,
                  textAlign: rtl ? 'right' : 'left',
                },
              ]}
            />
            <TouchableOpacity
              onPress={handleCreateAndAdd}
              style={[styles.addBtn, { backgroundColor: colors.accent }]}
            >
              <Ionicons name="add" size={22} color="#fff" />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ maxHeight: 280 }}>
            {playlists.map((pl) => {
              const exists = pl.trackIds.includes(item.id);
              return (
                <TouchableOpacity
                  key={pl.id}
                  onPress={() => {
                    addTrackToPlaylist(pl.id, item.id);
                    onClose();
                  }}
                  style={[
                    styles.row,
                    { borderBottomColor: colors.border, flexDirection: rtl ? 'row-reverse' : 'row' },
                  ]}
                >
                  <View style={[styles.dot, { backgroundColor: pl.accent }]}>
                    <Ionicons name="musical-notes" size={16} color="#fff" />
                  </View>
                  <View style={{ flex: 1, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
                    <Text style={[styles.plName, { color: colors.text }]}>{pl.name}</Text>
                    <Text style={[styles.plCount, { color: colors.textMuted }]}>
                      {pl.trackIds.length} {t.common.tracks}
                    </Text>
                  </View>
                  <Ionicons
                    name={exists ? 'checkmark-circle' : 'add-circle-outline'}
                    size={22}
                    color={exists ? colors.success : colors.textSecondary}
                  />
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 36,
    gap: 14,
  },
  title: { fontSize: 17, fontWeight: '800' },
  createRow: { gap: 10, alignItems: 'center' },
  input: {
    flex: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14.5,
  },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  dot: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plName: { fontSize: 15, fontWeight: '600' },
  plCount: { fontSize: 12, marginTop: 2 },
});
