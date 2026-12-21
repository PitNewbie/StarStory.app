import type { ReaderSettings, ReadingProgress } from '../types.ts';

const SETTINGS_KEY = 'starstory_settings_v1';
const PROGRESS_KEY = 'starstory_progress_v1';
const LOCAL_BOOKMARKS_KEY = 'starstory_bookmarks_v1';
const LOCAL_LIKES_KEY = 'starstory_likes_v1';

export interface StoredBookmarkItem {
  slug: string;
  judul: string;
  cover: string;
  author: string;
  genre: string;
  createdAt: string;
}

const DEFAULT_API_BASE = (import.meta.env.VITE_WEB2_API_URL || 'https://create-starstory.starpit.my.id').trim().replace(/\/+$/, '');

export const DEFAULT_SETTINGS: ReaderSettings = {
  darkMode: false,
  fontSize: 17,
  fontFamily: 'serif',
  apiBaseUrl: DEFAULT_API_BASE,
};

export function resolveCoverUrl(cover: string | undefined, apiBaseUrl: string): string {
  if (!cover) return '';
  const trimmed = cover.trim();
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  const base = (apiBaseUrl || DEFAULT_API_BASE).trim().replace(/\/+$/, '');
  if (trimmed.startsWith('/')) {
    return base ? `${base}${trimmed}` : trimmed;
  }
  return base ? `${base}/${trimmed}` : trimmed;
}

export function loadSettings(): ReaderSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ReaderSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      apiBaseUrl: (parsed.apiBaseUrl ?? DEFAULT_API_BASE).trim(),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: ReaderSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadAllProgress(): Record<string, ReadingProgress> {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, ReadingProgress>;
  } catch {
    return {};
  }
}

export function loadNovelProgress(slug: string): ReadingProgress | null {
  const all = loadAllProgress();
  return all[slug] || null;
}

export function saveNovelProgress(progress: ReadingProgress): void {
  try {
    const all = loadAllProgress();
    all[progress.slug] = progress;
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}

export function loadLocalBookmarks(): StoredBookmarkItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_BOOKMARKS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as StoredBookmarkItem[];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function saveLocalBookmarks(items: StoredBookmarkItem[]): void {
  try {
    localStorage.setItem(LOCAL_BOOKMARKS_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export function loadLocalLikes(): string[] {
  try {
    const raw = localStorage.getItem(LOCAL_LIKES_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as string[];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function saveLocalLikes(slugs: string[]): void {
  try {
    localStorage.setItem(LOCAL_LIKES_KEY, JSON.stringify(Array.from(new Set(slugs))));
  } catch {
    // ignore
  }
}

export function formatCompactNumber(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}jt`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}rb`;
  return num.toLocaleString('id-ID');
}

export function formatRelativeDate(iso: string | null): string {
  if (!iso) return 'Baru saja';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${Math.max(1, mins)} mnt lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} hari lalu`;
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
