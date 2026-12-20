import type { NovelDetailResponse, NovelListItem, RankingResponse } from '../types.ts';
import { resolveCoverUrl } from './storage.ts';

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 menit
const LIST_CACHE_KEY = 'starstory_cache_list_v1';
const RANKING_CACHE_KEY = 'starstory_cache_ranking_v1';
const VIEW_LOG_PREFIX = 'starstory_view_';

interface CacheEnvelope<T> {
  timestamp: number;
  baseUrl: string;
  data: T;
}

function normalizeBase(baseUrl: string): string {
  return (baseUrl || '').trim().replace(/\/+$/, '');
}

function readCache<T>(key: string, baseUrl: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    if (parsed.baseUrl !== normalizeBase(baseUrl)) return null;
    if (Date.now() - parsed.timestamp > CACHE_TTL_MS) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, baseUrl: string, data: T): void {
  try {
    const env: CacheEnvelope<T> = {
      timestamp: Date.now(),
      baseUrl: normalizeBase(baseUrl),
      data,
    };
    localStorage.setItem(key, JSON.stringify(env));
  } catch {
    // Ignore storage quota issues
  }
}

export function clearWeb1ApiCache(): void {
  try {
    localStorage.removeItem(LIST_CACHE_KEY);
    localStorage.removeItem(RANKING_CACHE_KEY);
  } catch {
    // Ignore
  }
}

export async function fetchNovelList(
  baseUrl: string,
  forceRefresh = false
): Promise<{ novels: NovelListItem[]; updatedAt: string; fromCache: boolean }> {
  if (!forceRefresh) {
    const cached = readCache<{ novels: NovelListItem[]; updatedAt: string }>(LIST_CACHE_KEY, baseUrl);
    if (cached) return { ...cached, fromCache: true };
  }
  const url = `${normalizeBase(baseUrl)}/api/list`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Gagal memuat daftar novel dari Web 2.');
  const raw = (await res.json()) as { novels: NovelListItem[]; updatedAt: string };
  const data = {
    ...raw,
    novels: raw.novels.map((n) => ({ ...n, cover: resolveCoverUrl(n.cover, baseUrl) })),
  };
  writeCache(LIST_CACHE_KEY, baseUrl, data);
  return { ...data, fromCache: false };
}

export async function fetchRanking(
  baseUrl: string,
  forceRefresh = false
): Promise<{ ranking: RankingResponse; fromCache: boolean }> {
  if (!forceRefresh) {
    const cached = readCache<RankingResponse>(RANKING_CACHE_KEY, baseUrl);
    if (cached) return { ranking: cached, fromCache: true };
  }
  const url = `${normalizeBase(baseUrl)}/api/ranking`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Gagal memuat ranking dari Web 2.');
  const raw = (await res.json()) as RankingResponse;
  const mapCovers = (items: RankingResponse['terpopuler']) =>
    items.map((item) => ({ ...item, cover: resolveCoverUrl(item.cover, baseUrl) }));
  const perGenre: RankingResponse['perGenre'] = {};
  for (const [k, list] of Object.entries(raw.perGenre || {})) {
    perGenre[k] = mapCovers(list);
  }
  const data: RankingResponse = {
    ...raw,
    terpopuler: mapCovers(raw.terpopuler || []),
    trendingMingguan: mapCovers(raw.trendingMingguan || []),
    terbaru: mapCovers(raw.terbaru || []),
    perGenre,
  };
  writeCache(RANKING_CACHE_KEY, baseUrl, data);
  return { ranking: data, fromCache: false };
}

export async function fetchNovelDetail(
  baseUrl: string,
  slug: string
): Promise<NovelDetailResponse> {
  const url = `${normalizeBase(baseUrl)}/database/${encodeURIComponent(slug)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Novel tidak ditemukan.');
  const raw = (await res.json()) as NovelDetailResponse;
  return { ...raw, cover: resolveCoverUrl(raw.cover, baseUrl) };
}

export async function fetchChapterText(
  baseUrl: string,
  slug: string,
  babId: string
): Promise<string> {
  const url = `${normalizeBase(baseUrl)}/database/${encodeURIComponent(slug)}/${encodeURIComponent(babId)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Isi bab gagal dimuat.');
  return await res.text();
}

export async function recordChapterView(
  baseUrl: string,
  slug: string,
  babId: string
): Promise<boolean> {
  const today = new Date().toISOString().slice(0, 10);
  const key = `${VIEW_LOG_PREFIX}${today}_${slug}_${babId}`;
  try {
    if (localStorage.getItem(key) === '1') return false;
  } catch {
    // continue
  }
  try {
    const res = await fetch(`${normalizeBase(baseUrl)}/api/view/${encodeURIComponent(slug)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bab: babId }),
    });
    if (res.ok) {
      try {
        localStorage.setItem(key, '1');
      } catch {
        // ignore
      }
      return true;
    }
  } catch {
    // Non-blocking
  }
  return false;
}

export async function sendNovelLike(
  baseUrl: string,
  slug: string,
  action: 'like' | 'unlike',
  userId?: string
): Promise<number | null> {
  try {
    const res = await fetch(`${normalizeBase(baseUrl)}/api/like/${encodeURIComponent(slug)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, userId }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { likes?: number };
    clearWeb1ApiCache();
    return typeof data.likes === 'number' ? data.likes : null;
  } catch {
    return null;
  }
}

export async function sendBookmarkDelta(
  baseUrl: string,
  slug: string,
  action: 'add' | 'remove'
): Promise<void> {
  try {
    await fetch(`${normalizeBase(baseUrl)}/api/bookmark/${encodeURIComponent(slug)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    clearWeb1ApiCache();
  } catch {
    // non-blocking
  }
}

export async function sendCommentCountDelta(
  baseUrl: string,
  slug: string,
  action: 'add' | 'remove'
): Promise<void> {
  try {
    await fetch(`${normalizeBase(baseUrl)}/api/comment-count/${encodeURIComponent(slug)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
  } catch {
    // non-blocking
  }
}
