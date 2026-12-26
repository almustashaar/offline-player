import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider, useApp } from './src/context/AppContext';
import { PlayerProvider, usePlayer } from './src/context/PlayerContext';
import { MediaItem, TabName } from './src/types';
import { TabBar } from './src/components/TabBar';
import { MiniPlayer } from './src/components/MiniPlayer';
import { NowPlayingModal } from './src/components/NowPlayingModal';
import { FilePreviewModal } from './src/components/FilePreviewModal';
import { FileActionsSheet } from './src/components/FileActionsSheet';
import { PlaylistPickerModal } from './src/components/PlaylistPickerModal';
import { LibraryScreen } from './src/screens/LibraryScreen';
import { PlaylistsScreen } from './src/screens/PlaylistsScreen';
import { BrowserScreen } from './src/screens/BrowserScreen';
import { TransferScreen } from './src/screens/TransferScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';

function AppShell() {
  const { ready, colors, items } = useApp();
  const { playTrack } = usePlayer();
  const [activeTab, setActiveTab] = useState<TabName>('library');
  const [actionItem, setActionItem] = useState<MediaItem | null>(null);
  const [previewItem, setPreviewItem] = useState<MediaItem | null>(null);
  const [playlistItem, setPlaylistItem] = useState<MediaItem | null>(null);

  if (!ready) {
    return (
      <View style={[styles.loader, { backgroundColor: colors.bg }]}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <StatusBar style={colors.isDark ? 'light' : 'dark'} />

      <View style={styles.screenArea}>
        {activeTab === 'library' && (
          <LibraryScreen
            onOpenActions={setActionItem}
            onPreview={setPreviewItem}
          />
        )}
        {activeTab === 'playlists' && (
          <PlaylistsScreen
            onOpenActions={setActionItem}
            onPreview={setPreviewItem}
          />
        )}
        {activeTab === 'browser' && <BrowserScreen />}
        {activeTab === 'transfer' && <TransferScreen />}
        {activeTab === 'settings' && <SettingsScreen />}
      </View>

      <View style={styles.bottomDock}>
        <MiniPlayer />
        <TabBar activeTab={activeTab} onSelect={setActiveTab} />
      </View>

      <NowPlayingModal onAddToPlaylist={(it) => setPlaylistItem(it)} />
      <FilePreviewModal item={previewItem} onClose={() => setPreviewItem(null)} />
      <FileActionsSheet
        item={actionItem}
        onClose={() => setActionItem(null)}
        onPlay={(it) => playTrack(it, items)}
        onPreview={setPreviewItem}
        onAddToPlaylist={setPlaylistItem}
      />
      <PlaylistPickerModal item={playlistItem} onClose={() => setPlaylistItem(null)} />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <PlayerProvider>
          <AppShell />
        </PlayerProvider>
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  screenArea: {
    flex: 1,
  },
  bottomDock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
});
