import { Bookmark } from '../types';

export const DEFAULT_BOOKMARKS: Bookmark[] = [
  {
    id: 'bm-archive-audio',
    title: 'Internet Archive Audio',
    url: 'https://archive.org/details/audio',
    icon: 'musical-notes',
    createdAt: 1,
  },
  {
    id: 'bm-wikimedia',
    title: 'Wikimedia Commons',
    url: 'https://commons.wikimedia.org',
    icon: 'images',
    createdAt: 2,
  },
  {
    id: 'bm-wikipedia',
    title: 'Wikipedia',
    url: 'https://www.wikipedia.org',
    icon: 'book',
    createdAt: 3,
  },
  {
    id: 'bm-gutenberg',
    title: 'Project Gutenberg',
    url: 'https://www.gutenberg.org',
    icon: 'document-text',
    createdAt: 4,
  },
  {
    id: 'bm-pexels',
    title: 'Pexels (Free Media)',
    url: 'https://www.pexels.com',
    icon: 'videocam',
    createdAt: 5,
  },
  {
    id: 'bm-google',
    title: 'Google',
    url: 'https://www.google.com',
    icon: 'search',
    createdAt: 6,
  },
];

export const HOME_URL = 'https://archive.org/details/audio';
