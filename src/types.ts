export type NovelGenre = 'Fantasy' | 'Romance' | 'CEO' | 'Reinkarnasi' | 'Misteri' | 'Drama';
export type NovelStatus = 'ongoing' | 'tamat';
export type ChapterStatus = 'draft' | 'published';

export interface ChapterMeta {
  nomor: number;
  file: string; // e.g. "bab-1.txt"
  id: string;   // e.g. "bab-1"
  judul: string;
  status: ChapterStatus;
  createdAt: string;
  updatedAt: string;
  sizeBytes: number;
}

export interface NovelInfo {
  judul: string;
  slug: string;
  cover: string;
  sinopsis: string;
  author: string;
  genre: NovelGenre | string;
  status: NovelStatus;
  rating: number;
  pinned?: boolean;
  lastUpload: string | null;
  nextUpload: string | null;
  lastChapterUpdatedAt: string | null;
  chapters: ChapterMeta[];
}

export interface NovelStats {
  views: number;
  likes: number;
  bookmark: number;
  totalKomen: number;
  viewsMingguan: number;
  viewsHistory: Record<string, number>;
  rankingSebelumnya: number;
  rankingSebelumnyaMingguan: number;
}

export interface NovelListItem extends NovelInfo {
  stats: NovelStats;
  totalBabPublished: number;
  totalBabAll: number;
  lastBabJudul: string | null;
  lastBabNomor: number;
  skorPopuler: number;
  skorMingguan: number;
}

export interface RankedNovelItem {
  rank: number;
  rankSebelumnya: number;
  delta: number; // positive = naik, negative = turun, 0 = tetap
  slug: string;
  judul: string;
  cover: string;
  author: string;
  genre: string;
  status: NovelStatus;
  rating: number;
  pinned: boolean;
  views: number;
  viewsMingguan: number;
  likes: number;
  bookmark: number;
  totalKomen: number;
  skor: number;
  totalBabPublished: number;
  lastChapterUpdatedAt: string | null;
}

export interface RankingResponse {
  terpopuler: RankedNovelItem[];
  trendingMingguan: RankedNovelItem[];
  terbaru: RankedNovelItem[];
  perGenre: Record<string, RankedNovelItem[]>;
  pinnedSlug: string | null;
  updatedAt: string;
  nextRecomputeAt: string;
}

export interface NovelDetailResponse extends NovelInfo {
  stats: NovelStats;
  listBab: ChapterMeta[]; // published only for public Web 1
}

export interface UploadQueueJob {
  id: string;
  slug: string;
  judulBab: string;
  status: 'queued' | 'processing' | 'done' | 'error';
  mode: ChapterStatus;
  forceUpload: boolean;
  createdAt: string;
  finishedAt?: string;
  message?: string;
}

export interface ScheduleItem {
  slug: string;
  judul: string;
  author: string;
  genre: string;
  lastUpload: string | null;
  nextUpload: string | null;
  canUpload: boolean;
  remainingMs: number;
  remainingLabel: string;
}

export interface DatabaseTreeEntry {
  slug: string;
  files: Array<{
    name: string;
    sizeBytes: number;
    updatedAt: string;
  }>;
}

export interface AdminStatusResponse {
  authenticated: boolean;
  setupRequired: boolean;
  envConfigured: boolean;
  totalNovels: number;
  totalChapters: number;
  totalPublishedChapters: number;
  totalViews: number;
  totalLikes: number;
  pinnedSlug: string | null;
  rankingUpdatedAt: string;
  cacheSummary: {
    infoEntries: number;
    statsEntries: number;
    chapterEntries: number;
    dirtyStatsCount: number;
  };
  queue: UploadQueueJob[];
  schedule: ScheduleItem[];
}

export interface ReadingProgress {
  slug: string;
  babNomor: number;
  babId: string;
  babJudul: string;
  scrollPercent: number;
  updatedAt: string;
}

export interface ReaderSettings {
  darkMode: boolean;
  fontSize: number; // px, 15..24
  fontFamily: 'serif' | 'sans';
  apiBaseUrl: string; // "" for same-origin
}
