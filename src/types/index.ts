export type MediaKind = 'audio' | 'video' | 'image' | 'pdf' | 'doc' | 'other';

export type RepeatMode = 'off' | 'all' | 'one';

export type TabName = 'library' | 'playlists' | 'browser' | 'transfer' | 'settings';

export type Language = 'ar' | 'en';

export type ThemeMode = 'dark' | 'light';

export type SortKey = 'newest' | 'name' | 'size' | 'type';

export interface MediaItem {
  id: string;
  name: string;
  fileName: string;
  uri: string;
  mimeType: string;
  extension: string;
  kind: MediaKind;
  size: number;
  duration?: number; // seconds
  addedAt: number;
  isFavorite: boolean;
  folderId: string | null;
  source: 'files' | 'photos' | 'browser' | 'url' | 'wifi';
  sourceUrl?: string;
}

export interface FolderItem {
  id: string;
  name: string;
  createdAt: number;
  color: string;
}

export interface Playlist {
  id: string;
  name: string;
  trackIds: string[];
  createdAt: number;
  accent: string;
}

export interface Bookmark {
  id: string;
  title: string;
  url: string;
  icon?: string;
  createdAt: number;
}

export interface HistoryEntry {
  id: string;
  title: string;
  url: string;
  visitedAt: number;
}

export interface DetectedMedia {
  url: string;
  label: string;
  kind: MediaKind;
  extension: string;
}

export interface DownloadTask {
  id: string;
  url: string;
  fileName: string;
  progress: number; // 0..1
  status: 'downloading' | 'done' | 'error';
  error?: string;
  totalBytes?: number;
  writtenBytes?: number;
  createdAt: number;
}

export interface AppSettings {
  language: Language;
  theme: ThemeMode;
  autoPlayNext: boolean;
  defaultPlaybackRate: number;
  wifiServerUrl: string;
}
