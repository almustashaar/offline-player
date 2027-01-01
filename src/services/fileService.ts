import * as FileSystem from 'expo-file-system/legacy';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { MediaItem, MediaKind } from '../types';

export const OFFLINE_DIR = `${FileSystem.documentDirectory ?? ''}offline_media/`;

const AUDIO_EXTS = new Set(['mp3', 'm4a', 'wav', 'flac', 'aac', 'ogg', 'wma', 'opus', 'aiff', 'caf']);
const VIDEO_EXTS = new Set(['mp4', 'mov', 'm4v', 'mkv', 'webm', 'avi', '3gp']);
const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'bmp', 'svg']);
const PDF_EXTS = new Set(['pdf']);
const DOC_EXTS = new Set(['doc', 'docx', 'txt', 'md', 'rtf', 'csv', 'json', 'xml', 'html', 'htm', 'ppt', 'pptx', 'xls', 'xlsx']);

const EXT_TO_MIME: Record<string, string> = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  wav: 'audio/wav',
  flac: 'audio/flac',
  aac: 'audio/aac',
  ogg: 'audio/ogg',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  m4v: 'video/x-m4v',
  webm: 'video/webm',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  pdf: 'application/pdf',
  txt: 'text/plain',
  md: 'text/markdown',
  json: 'application/json',
  csv: 'text/csv',
  html: 'text/html',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  zip: 'application/zip',
};

export function createId(prefix = 'id'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getExtension(fileNameOrUrl: string): string {
  const clean = fileNameOrUrl.split('?')[0].split('#')[0];
  const idx = clean.lastIndexOf('.');
  if (idx === -1) return '';
  return clean.slice(idx + 1).toLowerCase();
}

export function getMediaKind(extension: string, mimeType = ''): MediaKind {
  const ext = extension.toLowerCase();
  const mime = mimeType.toLowerCase();
  if (AUDIO_EXTS.has(ext) || mime.startsWith('audio/')) return 'audio';
  if (VIDEO_EXTS.has(ext) || mime.startsWith('video/')) return 'video';
  if (PDF_EXTS.has(ext) || mime === 'application/pdf') return 'pdf';
  if (IMAGE_EXTS.has(ext) || mime.startsWith('image/')) return 'image';
  if (DOC_EXTS.has(ext) || mime.startsWith('text/') || mime.includes('word') || mime.includes('document')) return 'doc';
  return 'other';
}

export function guessMimeType(ext: string, fallback = 'application/octet-stream'): string {
  return EXT_TO_MIME[ext.toLowerCase()] || fallback;
}

export function sanitizeFileName(rawName: string): string {
  const base = rawName.split('?')[0].split('#')[0].split('/').pop() || `file_${Date.now()}`;
  let decoded = base;
  try {
    decoded = decodeURIComponent(base);
  } catch {
    // keep raw
  }
  return decoded.replace(/[^\w.\-\u0600-\u06FF ]+/g, '_').trim() || `file_${Date.now()}`;
}

export function stripExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  if (idx <= 0) return fileName;
  return fileName.slice(0, idx);
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatDuration(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function resolveMediaUri(uri: string): string {
  if (!uri) return uri;
  const marker = 'offline_media/';
  const idx = uri.indexOf(marker);
  if (idx >= 0 && OFFLINE_DIR) {
    return OFFLINE_DIR + uri.slice(idx + marker.length);
  }
  return uri;
}

export async function ensureOfflineDir(): Promise<void> {
  if (!OFFLINE_DIR) return;
  const info = await FileSystem.getInfoAsync(OFFLINE_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(OFFLINE_DIR, { intermediates: true });
  }
}

function buildUniqueDest(fileName: string): string {
  const clean = sanitizeFileName(fileName);
  const ext = getExtension(clean);
  const stem = stripExtension(clean);
  const stamp = Date.now().toString(36).slice(-5);
  return `${OFFLINE_DIR}${stem}_${stamp}${ext ? `.${ext}` : ''}`;
}

export async function importFromFiles(folderId: string | null = null): Promise<MediaItem[]> {
  await ensureOfflineDir();
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    multiple: true,
    copyToCacheDirectory: true,
  });

  if (result.canceled || !result.assets?.length) {
    return [];
  }

  const imported: MediaItem[] = [];
  for (const asset of result.assets) {
    const safeName = sanitizeFileName(asset.name || `file_${Date.now()}`);
    const ext = getExtension(safeName);
    const mimeType = asset.mimeType || guessMimeType(ext);
    const destUri = buildUniqueDest(safeName);

    try {
      await FileSystem.copyAsync({ from: asset.uri, to: destUri });
    } catch {
      // Fallback: if copy fails, keep asset.uri
    }

    const finalUri = destUri;
    let size = asset.size || 0;
    try {
      const info = await FileSystem.getInfoAsync(finalUri);
      if (info.exists && typeof info.size === 'number') {
        size = info.size;
      }
    } catch {
      // ignore
    }

    imported.push({
      id: createId('media'),
      name: stripExtension(safeName),
      fileName: safeName,
      uri: finalUri,
      mimeType,
      extension: ext,
      kind: getMediaKind(ext, mimeType),
      size,
      addedAt: Date.now(),
      isFavorite: false,
      folderId,
      source: 'files',
    });
  }

  return imported;
}

export async function importFromPhotos(folderId: string | null = null): Promise<MediaItem[]> {
  await ensureOfflineDir();
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    throw new Error('Permission to access Photos was denied.');
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images', 'videos'],
    allowsMultipleSelection: true,
    quality: 1,
  });

  if (result.canceled || !result.assets?.length) {
    return [];
  }

  const imported: MediaItem[] = [];
  for (const asset of result.assets) {
    const isVideo = asset.type === 'video';
    const fallbackExt = isVideo ? 'mp4' : 'jpg';
    const rawName = asset.fileName || `media_${Date.now()}.${fallbackExt}`;
    const safeName = sanitizeFileName(rawName);
    const ext = getExtension(safeName) || fallbackExt;
    const mimeType = asset.mimeType || guessMimeType(ext, isVideo ? 'video/mp4' : 'image/jpeg');
    const destUri = buildUniqueDest(safeName);

    await FileSystem.copyAsync({ from: asset.uri, to: destUri });
    let size = asset.fileSize || 0;
    try {
      const info = await FileSystem.getInfoAsync(destUri);
      if (info.exists && typeof info.size === 'number') {
        size = info.size;
      }
    } catch {
      // ignore
    }

    imported.push({
      id: createId('media'),
      name: stripExtension(safeName),
      fileName: safeName,
      uri: destUri,
      mimeType,
      extension: ext,
      kind: getMediaKind(ext, mimeType),
      size,
      duration: asset.duration ? asset.duration / 1000 : undefined,
      addedAt: Date.now(),
      isFavorite: false,
      folderId,
      source: 'photos',
    });
  }

  return imported;
}

export async function downloadUrlToOffline(
  url: string,
  options: {
    fileName?: string;
    source?: 'browser' | 'url' | 'wifi';
    folderId?: string | null;
    onProgress?: (progress: number, writtenBytes: number, totalBytes: number) => void;
  } = {}
): Promise<MediaItem> {
  await ensureOfflineDir();
  const normalizedUrl = url.trim();
  const inferredName = sanitizeFileName(options.fileName || normalizedUrl);
  const ext = getExtension(inferredName);
  const safeName = ext ? inferredName : `${inferredName}.bin`;
  const finalExt = getExtension(safeName);
  const destUri = buildUniqueDest(safeName);

  const downloadResumable = FileSystem.createDownloadResumable(
    normalizedUrl,
    destUri,
    {},
    (dp) => {
      if (options.onProgress && dp.totalBytesExpectedToWrite > 0) {
        const progress = Math.min(1, dp.totalBytesWritten / dp.totalBytesExpectedToWrite);
        options.onProgress(progress, dp.totalBytesWritten, dp.totalBytesExpectedToWrite);
      }
    }
  );

  const result = await downloadResumable.downloadAsync();
  if (!result || result.status >= 400) {
    throw new Error(`HTTP ${result?.status ?? 'error'}`);
  }

  let size = 0;
  try {
    const info = await FileSystem.getInfoAsync(result.uri);
    if (info.exists && typeof info.size === 'number') {
      size = info.size;
    }
  } catch {
    // ignore
  }

  const contentTypeHeader =
    result.headers?.['Content-Type'] ||
    result.headers?.['content-type'] ||
    '';
  const cleanHeaderMime = contentTypeHeader.split(';')[0].trim();
  const mimeType = cleanHeaderMime || guessMimeType(finalExt);
  const kind = getMediaKind(finalExt, mimeType);

  return {
    id: createId('media'),
    name: stripExtension(safeName),
    fileName: safeName,
    uri: result.uri,
    mimeType,
    extension: finalExt,
    kind,
    size,
    addedAt: Date.now(),
    isFavorite: false,
    folderId: options.folderId ?? null,
    source: options.source ?? 'url',
    sourceUrl: normalizedUrl,
  };
}

export async function deleteOfflineFile(uri: string): Promise<void> {
  try {
    if (!uri) return;
    const info = await FileSystem.getInfoAsync(uri);
    if (info.exists) {
      await FileSystem.deleteAsync(uri, { idempotent: true });
    }
  } catch {
    // ignore cleanup failures
  }
}

export async function readTextFilePreview(uri: string, maxChars = 60000): Promise<string> {
  const content = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  return content.length > maxChars ? `${content.slice(0, maxChars)}\n\n... (truncated)` : content;
}

export function isDirectMediaUrl(url: string): boolean {
  const ext = getExtension(url);
  return (
    AUDIO_EXTS.has(ext) ||
    VIDEO_EXTS.has(ext) ||
    IMAGE_EXTS.has(ext) ||
    PDF_EXTS.has(ext) ||
    DOC_EXTS.has(ext) ||
    ext === 'zip'
  );
}
