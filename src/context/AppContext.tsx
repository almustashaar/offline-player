import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AppSettings,
  Bookmark,
  DownloadTask,
  FolderItem,
  HistoryEntry,
  MediaItem,
  Playlist,
} from '../types';
import { DEFAULT_BOOKMARKS } from '../services/sampleLibrary';
import {
  createId,
  deleteOfflineFile,
  downloadUrlToOffline,
  ensureOfflineDir,
  resolveMediaUri,
} from '../services/fileService';
import { FOLDER_COLORS, ARTWORK_GRADIENTS, getTheme, ThemeColors } from '../theme/colors';
import { getStrings, isRTL, Translation } from '../i18n/strings';

const STORAGE_KEYS = {
  items: '@offline_player/items_v1',
  folders: '@offline_player/folders_v1',
  playlists: '@offline_player/playlists_v1',
  bookmarks: '@offline_player/bookmarks_v1',
  history: '@offline_player/history_v1',
  settings: '@offline_player/settings_v1',
};

const DEFAULT_SETTINGS: AppSettings = {
  language: 'ar',
  theme: 'dark',
  autoPlayNext: true,
  defaultPlaybackRate: 1.0,
  wifiServerUrl: 'http://192.168.1.10:8080',
};

interface AppContextValue {
  ready: boolean;
  items: MediaItem[];
  folders: FolderItem[];
  playlists: Playlist[];
  bookmarks: Bookmark[];
  history: HistoryEntry[];
  downloads: DownloadTask[];
  settings: AppSettings;
  colors: ThemeColors;
  t: Translation;
  rtl: boolean;
  addMediaItems: (newItems: MediaItem[]) => void;
  deleteMediaItem: (id: string) => Promise<void>;
  renameMediaItem: (id: string, newName: string) => void;
  toggleFavorite: (id: string) => void;
  moveItemToFolder: (itemId: string, folderId: string | null) => void;
  updateItemDuration: (itemId: string, duration: number) => void;
  createFolder: (name: string) => FolderItem;
  deleteFolder: (id: string) => void;
  createPlaylist: (name: string) => Playlist;
  deletePlaylist: (id: string) => void;
  renamePlaylist: (id: string, name: string) => void;
  addTrackToPlaylist: (playlistId: string, trackId: string) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  toggleBookmark: (title: string, url: string) => boolean;
  addHistoryEntry: (title: string, url: string) => void;
  clearHistory: () => void;
  startDownload: (
    url: string,
    opts?: { fileName?: string; source?: 'browser' | 'url' | 'wifi'; folderId?: string | null }
  ) => Promise<MediaItem | null>;
  clearCompletedDownloads: () => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [items, setItems] = useState<MediaItem[]>([]);
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(DEFAULT_BOOKMARKS);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [downloads, setDownloads] = useState<DownloadTask[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    (async () => {
      try {
        await ensureOfflineDir();
        const [rawItems, rawFolders, rawPlaylists, rawBookmarks, rawHistory, rawSettings] =
          await Promise.all([
            AsyncStorage.getItem(STORAGE_KEYS.items),
            AsyncStorage.getItem(STORAGE_KEYS.folders),
            AsyncStorage.getItem(STORAGE_KEYS.playlists),
            AsyncStorage.getItem(STORAGE_KEYS.bookmarks),
            AsyncStorage.getItem(STORAGE_KEYS.history),
            AsyncStorage.getItem(STORAGE_KEYS.settings),
          ]);

        if (rawItems) setItems((JSON.parse(rawItems) as MediaItem[]).map((it) => ({ ...it, uri: resolveMediaUri(it.uri) })));
        if (rawFolders) setFolders(JSON.parse(rawFolders));
        if (rawPlaylists) setPlaylists(JSON.parse(rawPlaylists));
        if (rawBookmarks) {
          const parsed = JSON.parse(rawBookmarks);
          if (Array.isArray(parsed) && parsed.length > 0) setBookmarks(parsed);
        }
        if (rawHistory) setHistory(JSON.parse(rawHistory));
        if (rawSettings) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(rawSettings) });
      } catch {
        // start with defaults
      } finally {
        setReady(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (!ready) return;
    AsyncStorage.setItem(STORAGE_KEYS.items, JSON.stringify(items)).catch(() => {});
  }, [items, ready]);

  useEffect(() => {
    if (!ready) return;
    AsyncStorage.setItem(STORAGE_KEYS.folders, JSON.stringify(folders)).catch(() => {});
  }, [folders, ready]);

  useEffect(() => {
    if (!ready) return;
    AsyncStorage.setItem(STORAGE_KEYS.playlists, JSON.stringify(playlists)).catch(() => {});
  }, [playlists, ready]);

  useEffect(() => {
    if (!ready) return;
    AsyncStorage.setItem(STORAGE_KEYS.bookmarks, JSON.stringify(bookmarks)).catch(() => {});
  }, [bookmarks, ready]);

  useEffect(() => {
    if (!ready) return;
    AsyncStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history)).catch(() => {});
  }, [history, ready]);

  useEffect(() => {
    if (!ready) return;
    AsyncStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings)).catch(() => {});
  }, [settings, ready]);

  const addMediaItems = useCallback((newItems: MediaItem[]) => {
    if (!newItems.length) return;
    setItems((prev) => [...newItems, ...prev]);
  }, []);

  const deleteMediaItem = useCallback(async (id: string) => {
    let uriToDelete = '';
    setItems((prev) => {
      const target = prev.find((it) => it.id === id);
      if (target) uriToDelete = target.uri;
      return prev.filter((it) => it.id !== id);
    });
    setPlaylists((prev) =>
      prev.map((pl) => ({ ...pl, trackIds: pl.trackIds.filter((tid) => tid !== id) }))
    );
    if (uriToDelete) {
      await deleteOfflineFile(uriToDelete);
    }
  }, []);

  const renameMediaItem = useCallback((id: string, newName: string) => {
    const clean = newName.trim();
    if (!clean) return;
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, name: clean } : it)));
  }, []);

  const toggleFavorite = useCallback((id: string) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, isFavorite: !it.isFavorite } : it))
    );
  }, []);

  const moveItemToFolder = useCallback((itemId: string, folderId: string | null) => {
    setItems((prev) => prev.map((it) => (it.id === itemId ? { ...it, folderId } : it)));
  }, []);

  const updateItemDuration = useCallback((itemId: string, duration: number) => {
    if (!duration || duration <= 0) return;
    setItems((prev) =>
      prev.map((it) =>
        it.id === itemId && (!it.duration || Math.abs(it.duration - duration) > 1)
          ? { ...it, duration }
          : it
      )
    );
  }, []);

  const createFolder = useCallback(
    (name: string): FolderItem => {
      const folder: FolderItem = {
        id: createId('fld'),
        name: name.trim(),
        createdAt: Date.now(),
        color: FOLDER_COLORS[folders.length % FOLDER_COLORS.length],
      };
      setFolders((prev) => [folder, ...prev]);
      return folder;
    },
    [folders.length]
  );

  const deleteFolder = useCallback((id: string) => {
    setFolders((prev) => prev.filter((f) => f.id !== id));
    setItems((prev) => prev.map((it) => (it.folderId === id ? { ...it, folderId: null } : it)));
  }, []);

  const createPlaylist = useCallback(
    (name: string): Playlist => {
      const pl: Playlist = {
        id: createId('pl'),
        name: name.trim(),
        trackIds: [],
        createdAt: Date.now(),
        accent: ARTWORK_GRADIENTS[playlists.length % ARTWORK_GRADIENTS.length][0],
      };
      setPlaylists((prev) => [pl, ...prev]);
      return pl;
    },
    [playlists.length]
  );

  const deletePlaylist = useCallback((id: string) => {
    setPlaylists((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const renamePlaylist = useCallback((id: string, name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setPlaylists((prev) => prev.map((p) => (p.id === id ? { ...p, name: clean } : p)));
  }, []);

  const addTrackToPlaylist = useCallback((playlistId: string, trackId: string) => {
    setPlaylists((prev) =>
      prev.map((p) =>
        p.id === playlistId && !p.trackIds.includes(trackId)
          ? { ...p, trackIds: [...p.trackIds, trackId] }
          : p
      )
    );
  }, []);

  const removeTrackFromPlaylist = useCallback((playlistId: string, trackId: string) => {
    setPlaylists((prev) =>
      prev.map((p) =>
        p.id === playlistId
          ? { ...p, trackIds: p.trackIds.filter((tid) => tid !== trackId) }
          : p
      )
    );
  }, []);

  const toggleBookmark = useCallback(
    (title: string, url: string): boolean => {
      const existing = bookmarks.find((b) => b.url === url);
      if (existing) {
        setBookmarks((prev) => prev.filter((b) => b.url !== url));
        return false;
      }
      const bm: Bookmark = {
        id: createId('bm'),
        title: title.trim() || url,
        url,
        icon: 'globe-outline',
        createdAt: Date.now(),
      };
      setBookmarks((prev) => [bm, ...prev]);
      return true;
    },
    [bookmarks]
  );

  const addHistoryEntry = useCallback((title: string, url: string) => {
    if (!url || url.startsWith('about:')) return;
    setHistory((prev) => {
      const filtered = prev.filter((h) => h.url !== url).slice(0, 49);
      return [{ id: createId('his'), title: title || url, url, visitedAt: Date.now() }, ...filtered];
    });
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
  }, []);

  const startDownload = useCallback(
    async (
      url: string,
      opts?: { fileName?: string; source?: 'browser' | 'url' | 'wifi'; folderId?: string | null }
    ): Promise<MediaItem | null> => {
      const taskId = createId('dl');
      const fallbackName = opts?.fileName || url.split('?')[0].split('/').pop() || 'file';
      const task: DownloadTask = {
        id: taskId,
        url,
        fileName: fallbackName,
        progress: 0,
        status: 'downloading',
        createdAt: Date.now(),
      };
      setDownloads((prev) => [task, ...prev]);

      try {
        const mediaItem = await downloadUrlToOffline(url, {
          fileName: opts?.fileName,
          source: opts?.source ?? 'url',
          folderId: opts?.folderId ?? null,
          onProgress: (progress, writtenBytes, totalBytes) => {
            setDownloads((prev) =>
              prev.map((d) =>
                d.id === taskId ? { ...d, progress, writtenBytes, totalBytes } : d
              )
            );
          },
        });

        setDownloads((prev) =>
          prev.map((d) =>
            d.id === taskId
              ? { ...d, status: 'done', progress: 1, fileName: mediaItem.fileName }
              : d
          )
        );
        setItems((prev) => [mediaItem, ...prev]);
        return mediaItem;
      } catch (err: any) {
        setDownloads((prev) =>
          prev.map((d) =>
            d.id === taskId
              ? { ...d, status: 'error', error: err?.message || 'Download failed' }
              : d
          )
        );
        return null;
      }
    },
    []
  );

  const clearCompletedDownloads = useCallback(() => {
    setDownloads((prev) => prev.filter((d) => d.status === 'downloading'));
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const colors = getTheme(settings.theme);
  const t = getStrings(settings.language);
  const rtl = isRTL(settings.language);

  return (
    <AppContext.Provider
      value={{
        ready,
        items,
        folders,
        playlists,
        bookmarks,
        history,
        downloads,
        settings,
        colors,
        t,
        rtl,
        addMediaItems,
        deleteMediaItem,
        renameMediaItem,
        toggleFavorite,
        moveItemToFolder,
        updateItemDuration,
        createFolder,
        deleteFolder,
        createPlaylist,
        deletePlaylist,
        renamePlaylist,
        addTrackToPlaylist,
        removeTrackFromPlaylist,
        toggleBookmark,
        addHistoryEntry,
        clearHistory,
        startDownload,
        clearCompletedDownloads,
        updateSettings,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
