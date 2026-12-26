import { getExtension, sanitizeFileName, stripExtension } from './fileService';

export interface ArchiveCollection {
  identifier: string;
  title: string;
  creator: string;
  downloads: number;
  coverUrl: string;
}

export interface ArchiveTrack {
  id: string;
  identifier: string;
  fileName: string;
  title: string;
  artist: string;
  url: string;
  extension: string;
  size: number;
  duration?: number;
}

const PLAYABLE_AUDIO_EXTS = new Set(['mp3', 'm4a', 'ogg', 'flac', 'wav', 'aac']);

function normalizeText(val: unknown, fallback = ''): string {
  if (typeof val === 'string') return val.trim() || fallback;
  if (Array.isArray(val) && typeof val[0] === 'string') return val[0].trim() || fallback;
  return fallback;
}

export async function searchArchiveAudio(
  rawQuery: string,
  rows = 24
): Promise<ArchiveCollection[]> {
  const cleaned = rawQuery.trim();
  const qClause = cleaned
    ? `mediatype:audio AND (format:"VBR MP3" OR format:"MP3" OR format:"MPEG Audio") AND (${cleaned})`
    : `mediatype:audio AND (format:"VBR MP3" OR format:"MP3") AND (music OR song)`;

  const url =
    `https://archive.org/advancedsearch.php?q=${encodeURIComponent(qClause)}` +
    `&fl[]=identifier,title,creator,downloads` +
    `&sort[]=downloads+desc` +
    `&rows=${rows}&output=json`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Search failed (HTTP ${res.status})`);
  }
  const data = await res.json();
  const docs: any[] = data?.response?.docs || [];

  return docs
    .filter((d) => typeof d?.identifier === 'string' && d.identifier.length > 0)
    .map((d) => ({
      identifier: d.identifier,
      title: normalizeText(d.title, d.identifier),
      creator: normalizeText(d.creator, 'Internet Archive'),
      downloads: Number(d.downloads) || 0,
      coverUrl: `https://archive.org/services/img/${encodeURIComponent(d.identifier)}`,
    }));
}

export async function fetchArchiveTracks(
  identifier: string,
  fallbackArtist = 'Internet Archive'
): Promise<ArchiveTrack[]> {
  const metaUrl = `https://archive.org/metadata/${encodeURIComponent(identifier)}`;
  const res = await fetch(metaUrl);
  if (!res.ok) {
    throw new Error(`Metadata failed (HTTP ${res.status})`);
  }
  const data = await res.json();
  const files: any[] = Array.isArray(data?.files) ? data.files : [];

  const tracks: ArchiveTrack[] = [];
  for (const f of files) {
    const rawName = typeof f?.name === 'string' ? f.name : '';
    if (!rawName) continue;
    const ext = getExtension(rawName);
    if (!PLAYABLE_AUDIO_EXTS.has(ext)) continue;
    // Skip tiny sample/meta files
    const size = Number(f?.size) || 0;
    if (size > 0 && size < 20000) continue;

    // Parse length which can be "130.18" or "03:45"
    let duration: number | undefined;
    if (typeof f?.length === 'string') {
      if (f.length.includes(':')) {
        const parts = f.length.split(':').map((p: string) => Number(p));
        if (parts.every((n: number) => Number.isFinite(n))) {
          if (parts.length === 2) duration = parts[0] * 60 + parts[1];
          else if (parts.length === 3) duration = parts[0] * 3600 + parts[1] * 60 + parts[2];
        }
      } else {
        const num = Number(f.length);
        if (Number.isFinite(num) && num > 0) duration = num;
      }
    }

    const baseName = sanitizeFileName(rawName);
    const encodedPath = rawName
      .split('/')
      .map((seg: string) => encodeURIComponent(seg))
      .join('/');

    tracks.push({
      id: `${identifier}::${rawName}`,
      identifier,
      fileName: baseName,
      title: normalizeText(f?.title, stripExtension(baseName)),
      artist: normalizeText(f?.artist || f?.creator, fallbackArtist),
      url: `https://archive.org/download/${encodeURIComponent(identifier)}/${encodedPath}`,
      extension: ext,
      size,
      duration,
    });
  }

  return tracks
    .sort((a, b) => a.title.localeCompare(b.title))
    .slice(0, 80);
}

export function formatDownloadCount(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return String(n);
}
