import {
  Bookmark,
  BookOpen,
  Compass,
  Flame,
  Home,
  LogOut,
  Moon,
  RefreshCw,
  Search,
  Star,
  Sun,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  formatCompactNumber,
  formatRelativeDate,
  loadAllProgress,
} from '../../lib/storage.ts';
import {
  clearWeb1ApiCache,
  fetchNovelList,
  fetchRanking,
} from '../../lib/web1Api.ts';
import type { NovelListItem, RankingResponse, ReaderSettings } from '../../types.ts';
import { CoverImage } from '../CoverImage.tsx';
import { NovelGridSkeleton, PodiumSkeleton } from '../Skeletons.tsx';
import { DetailNovelView } from './DetailNovelView.tsx';
import { RankingView, TopThreePodium } from './RankingView.tsx';
import { ReaderView } from './ReaderView.tsx';

type Web1Route =
  | { view: 'home' }
  | { view: 'ranking' }
  | { view: 'search' }
  | { view: 'saved' }
  | { view: 'account' }
  | { view: 'detail'; slug: string }
  | { view: 'reader'; slug: string; babId: string };

interface Web1AppProps {
  settings: ReaderSettings;
  onUpdateSettings: (patch: Partial<ReaderSettings>) => void;
}

const GENRE_FILTERS = ['Semua', 'Fantasy', 'Romance', 'CEO', 'Reinkarnasi', 'Misteri', 'Drama'];

export function Web1App({ settings, onUpdateSettings }: Web1AppProps) {
  const {
    user,
    authError,
    bookmarks,
    likedSlugs,
    signInWithGoogle,
    logout,
    toggleBookmark,
    clearAuthError,
  } = useAuth();

  const [route, setRoute] = useState<Web1Route>(() => {
    const hash = window.location.hash.replace(/^#/, '');
    if (hash.startsWith('/baca/')) {
      const parts = hash.split('/').filter(Boolean);
      if (parts.length >= 3) return { view: 'reader', slug: parts[1], babId: parts[2] };
    }
    if (hash.startsWith('/novel/')) {
      const slug = hash.split('/').filter(Boolean)[1];
      if (slug) return { view: 'detail', slug };
    }
    if (hash === '/ranking') return { view: 'ranking' };
    if (hash === '/search') return { view: 'search' };
    if (hash === '/favorit') return { view: 'saved' };
    if (hash === '/akun') return { view: 'account' };
    return { view: 'home' };
  });

  const [novels, setNovels] = useState<NovelListItem[]>([]);
  const [ranking, setRanking] = useState<RankingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('Semua');
  const [sortBy, setSortBy] = useState<'terbaru' | 'terpopuler' | 'rating'>('terbaru');
  const [apiInput, setApiInput] = useState(settings.apiBaseUrl);

  const navigate = (next: Web1Route) => {
    setRoute(next);
    let hashPath = '#/';
    if (next.view === 'ranking') hashPath = '#/ranking';
    else if (next.view === 'search') hashPath = '#/search';
    else if (next.view === 'saved') hashPath = '#/favorit';
    else if (next.view === 'account') hashPath = '#/akun';
    else if (next.view === 'detail') hashPath = `#/novel/${next.slug}`;
    else if (next.view === 'reader') hashPath = `#/baca/${next.slug}/${next.babId}`;
    window.history.pushState({}, '', hashPath);
    if (next.view !== 'reader') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash.replace(/^#/, '');
      if (hash.startsWith('/baca/')) {
        const parts = hash.split('/').filter(Boolean);
        if (parts.length >= 3) return setRoute({ view: 'reader', slug: parts[1], babId: parts[2] });
      }
      if (hash.startsWith('/novel/')) {
        const slug = hash.split('/').filter(Boolean)[1];
        if (slug) return setRoute({ view: 'detail', slug });
      }
      if (hash === '/ranking') return setRoute({ view: 'ranking' });
      if (hash === '/search') return setRoute({ view: 'search' });
      if (hash === '/favorit') return setRoute({ view: 'saved' });
      if (hash === '/akun') return setRoute({ view: 'account' });
      setRoute({ view: 'home' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const loadData = async (force = false) => {
    setLoading(true);
    setLoadError(null);
    if (!settings.apiBaseUrl) {
      setLoading(false);
      setLoadError('URL API Web 2 belum diatur. Buka tab Akun → Base URL API Web 2 atau atur VITE_WEB2_API_URL.');
      return;
    }
    try {
      const [listRes, rankRes] = await Promise.all([
        fetchNovelList(settings.apiBaseUrl, force),
        fetchRanking(settings.apiBaseUrl, force),
      ]);
      setNovels(listRes.novels);
      setRanking(rankRes.ranking);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Gagal terhubung ke API Web 2.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.apiBaseUrl]);

  const filteredNovels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = novels.filter((n) => {
      const genreOk = selectedGenre === 'Semua' || n.genre.toLowerCase() === selectedGenre.toLowerCase();
      const searchOk =
        !q ||
        n.judul.toLowerCase().includes(q) ||
        n.author.toLowerCase().includes(q) ||
        n.genre.toLowerCase().includes(q);
      return genreOk && searchOk;
    });

    if (sortBy === 'terpopuler') return [...list].sort((a, b) => b.skorPopuler - a.skorPopuler);
    if (sortBy === 'rating') return [...list].sort((a, b) => b.rating - a.rating);
    return [...list].sort((a, b) => {
      const ta = a.lastChapterUpdatedAt ? new Date(a.lastChapterUpdatedAt).getTime() : 0;
      const tb = b.lastChapterUpdatedAt ? new Date(b.lastChapterUpdatedAt).getTime() : 0;
      return tb - ta;
    });
  }, [novels, searchQuery, selectedGenre, sortBy]);

  const readingHistory = useMemo(() => {
    const progressMap = loadAllProgress();
    return Object.values(progressMap)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .map((p) => ({ progress: p, novel: novels.find((n) => n.slug === p.slug) }))
      .filter((x) => Boolean(x.novel));
  }, [novels, route.view]);

  const likedNovels = useMemo(() => novels.filter((n) => likedSlugs.includes(n.slug)), [novels, likedSlugs]);

  if (route.view === 'reader') {
    return (
      <ReaderView
        slug={route.slug}
        babId={route.babId}
        settings={settings}
        onUpdateSettings={onUpdateSettings}
        onChangeChapter={(slug, babId) => navigate({ view: 'reader', slug, babId })}
        onExit={(slug) => navigate({ view: 'detail', slug })}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#171923] dark:bg-[#111318] dark:text-[#F1F3F5] flex flex-col transition-colors">
      <header className="sticky top-0 z-30 h-16 px-4 md:px-8 border-b border-slate-200/80 dark:border-slate-800/80 bg-[#FAF9F6]/90 dark:bg-[#111318]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => navigate({ view: 'home' })}
            className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            StarStory
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {(
              [
                ['home', 'Beranda'],
                ['ranking', 'Ranking'],
                ['search', 'Cari'],
                ['saved', 'Simpan'],
              ] as Array<[Web1Route['view'], string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => navigate({ view: id } as Web1Route)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  route.view === id
                    ? 'border-amber-500 text-slate-900 dark:text-slate-100'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate({ view: 'account' })}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              {user ? user.displayName?.split(' ')[0] || 'Akun' : 'Akun'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-8 pt-6 md:pt-8 pb-24 md:pb-12">
        {loadError && (
          <div className="mb-6 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-rose-700 dark:text-rose-300">{loadError}</p>
            <button
              type="button"
              onClick={() => (settings.apiBaseUrl ? void loadData(true) : navigate({ view: 'account' }))}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-800 dark:text-rose-200 underline whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{settings.apiBaseUrl ? 'Coba lagi' : 'Atur URL API'}</span>
            </button>
          </div>
        )}

        {route.view === 'home' && (
          <div className="space-y-12">
            <section className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="space-y-1">
                  <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                    Podium Novel Terpopuler
                  </h1>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Peringkat pilihan pembaca minggu ini langsung dari server StarStory.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate({ view: 'ranking' })}
                  className="text-sm font-medium text-amber-700 dark:text-amber-400 hover:underline self-start sm:self-auto whitespace-nowrap shrink-0"
                >
                  Lihat Top 10
                </button>
              </div>

              {loading ? (
                <PodiumSkeleton />
              ) : ranking && ranking.terpopuler.length > 0 ? (
                <div className="max-w-3xl mx-auto">
                  <TopThreePodium
                    items={ranking.terpopuler.slice(0, 3)}
                    onSelectNovel={(slug) => navigate({ view: 'detail', slug })}
                  />
                </div>
              ) : (
                <p className="py-10 text-center text-sm text-slate-500">Belum ada novel di ranking.</p>
              )}
            </section>

            {ranking && ranking.trendingMingguan.length > 0 && (
              <button
                type="button"
                onClick={() => navigate({ view: 'ranking' })}
                className="w-full rounded-2xl border border-amber-200/80 dark:border-amber-500/30 bg-gradient-to-r from-amber-50 via-white to-amber-50/40 dark:from-amber-950/30 dark:via-slate-900/60 dark:to-slate-900 px-5 py-4 flex items-center justify-between gap-4 text-left hover:border-amber-400/70 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <Flame className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      Trending Minggu Ini: {ranking.trendingMingguan[0].judul}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                      {formatCompactNumber(ranking.trendingMingguan[0].viewsMingguan)} pembaca 7 hari terakhir
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap shrink-0">
                  Buka
                </span>
              </button>
            )}

            <section className="space-y-6">
              <div className="flex items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-3">
                <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
                  Novel Terbaru & Rekomendasi
                </h2>
                <button
                  type="button"
                  onClick={() => navigate({ view: 'search' })}
                  className="text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap shrink-0"
                >
                  Jelajahi Semua
                </button>
              </div>

              {loading ? (
                <NovelGridSkeleton count={6} />
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-x-4 gap-y-8 md:gap-x-6">
                  {novels.map((novel) => (
                    <NovelCard
                      key={novel.slug}
                      novel={novel}
                      onSelect={() => navigate({ view: 'detail', slug: novel.slug })}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {route.view === 'ranking' && (
          <RankingView
            ranking={ranking}
            loading={loading}
            onSelectNovel={(slug) => navigate({ view: 'detail', slug })}
          />
        )}

        {route.view === 'search' && (
          <div className="space-y-7">
            <div className="space-y-1.5">
              <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-slate-100">Cari Novel</h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Temukan cerita berdasarkan judul, penulis, genre, atau tingkat popularitas.
              </p>
            </div>
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari judul novel atau nama penulis..."
                  className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                />
              </div>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'terbaru' | 'terpopuler' | 'rating')}
                aria-label="Urutkan novel"
                className="h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value="terbaru">Urutkan: Terbaru</option>
                <option value="terpopuler">Urutkan: Terpopuler</option>
                <option value="rating">Urutkan: Rating</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              {GENRE_FILTERS.map((genre) => (
                <button
                  key={genre}
                  type="button"
                  onClick={() => setSelectedGenre(genre)}
                  className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    selectedGenre === genre
                      ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950'
                      : 'bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {genre}
                </button>
              ))}
            </div>
            {loading ? (
              <NovelGridSkeleton count={6} />
            ) : filteredNovels.length === 0 ? (
              <div className="py-16 text-center space-y-2">
                <Compass className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
                <p className="text-sm text-slate-500">Tidak ada novel yang cocok.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-x-4 gap-y-8 md:gap-x-6">
                {filteredNovels.map((novel) => (
                  <NovelCard
                    key={novel.slug}
                    novel={novel}
                    onSelect={() => navigate({ view: 'detail', slug: novel.slug })}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {route.view === 'saved' && (
          <div className="space-y-6">
            <div className="space-y-1">
              <h1 className="font-display text-3xl font-bold">Simpan & Favorit</h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Daftar novel yang kamu simpan agar mudah dilanjutkan kapan saja.
              </p>
            </div>
            {!user ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center max-w-lg mx-auto space-y-4">
                <Bookmark className="w-9 h-9 mx-auto text-amber-500" />
                <h2 className="font-display text-xl font-bold">Login untuk sinkronisasi bookmark</h2>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="px-5 py-2.5 text-sm font-semibold rounded-xl bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950"
                >
                  Login Google
                </button>
              </div>
            ) : bookmarks.length === 0 ? (
              <div className="py-16 text-center space-y-3">
                <BookOpen className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
                <p className="text-sm text-slate-500">Belum ada novel yang disimpan.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
                {bookmarks.map((bm) => (
                  <div key={bm.slug} className="py-4 flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => navigate({ view: 'detail', slug: bm.slug })}
                      className="flex items-center gap-4 flex-1 min-w-0 text-left"
                    >
                      <div className="w-14 h-20 rounded-lg overflow-hidden shrink-0 bg-slate-200 dark:bg-slate-800">
                        <CoverImage src={bm.cover} alt={bm.judul} className="w-full h-full" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <p className="font-semibold text-sm truncate">{bm.judul}</p>
                        <p className="text-xs text-slate-500 truncate">{bm.author} · {bm.genre}</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void toggleBookmark(
                          { slug: bm.slug, judul: bm.judul, cover: bm.cover, author: bm.author, genre: bm.genre },
                          settings.apiBaseUrl
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {route.view === 'account' && (
          <div className="max-w-3xl space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-4 min-w-0">
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Profil'}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center shrink-0">
                    <UserIcon className="w-7 h-7 text-slate-500" />
                  </div>
                )}
                <div className="min-w-0">
                  <h1 className="font-display text-2xl font-bold truncate">
                    {user ? user.displayName || 'Pembaca StarStory' : 'Belum Login'}
                  </h1>
                  <p className="text-xs text-slate-500 truncate">
                    {user ? user.email : 'Masuk dengan Google untuk sinkronisasi komentar, like, dan bookmark'}
                  </p>
                </div>
              </div>
              {user ? (
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl border border-slate-300 dark:border-slate-700"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Logout</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="px-5 py-2.5 text-sm font-semibold rounded-xl bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950"
                >
                  Login Google
                </button>
              )}
            </div>

            {authError && (
              <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-3 flex items-center justify-between text-sm text-rose-700 dark:text-rose-300">
                <span>{authError}</span>
                <button type="button" onClick={clearAuthError} className="text-xs underline">Tutup</button>
              </div>
            )}

            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold">Riwayat Baca Terakhir</h2>
              {readingHistory.length === 0 ? (
                <p className="text-sm text-slate-500">Belum ada riwayat baca.</p>
              ) : (
                <div className="divide-y divide-slate-200/70 dark:divide-slate-800 border-y border-slate-200/70 dark:border-slate-800">
                  {readingHistory.slice(0, 6).map(({ progress, novel }) => (
                    <button
                      key={progress.slug}
                      type="button"
                      onClick={() => navigate({ view: 'reader', slug: progress.slug, babId: progress.babId })}
                      className="w-full py-3 flex items-center justify-between gap-4 text-left"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{novel?.judul}</p>
                        <p className="text-xs text-slate-500 truncate">
                          Bab {progress.babNomor}: {progress.babJudul}
                        </p>
                      </div>
                      <span className="text-xs font-medium text-amber-700 dark:text-amber-400">Lanjut</span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold">Novel yang Disukai</h2>
              {likedNovels.length === 0 ? (
                <p className="text-sm text-slate-500">Belum ada novel yang disukai.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {likedNovels.map((n) => (
                    <button
                      key={n.slug}
                      type="button"
                      onClick={() => navigate({ view: 'detail', slug: n.slug })}
                      className="text-left space-y-1.5"
                    >
                      <div className="aspect-[3/4] rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800">
                        <CoverImage src={n.cover} alt={n.judul} className="w-full h-full" />
                      </div>
                      <p className="text-xs font-medium line-clamp-2">{n.judul}</p>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-5 pt-4 border-t border-slate-200 dark:border-slate-800">
              <h2 className="font-display text-lg font-bold">Pengaturan Baca & API Web 2</h2>
              <div className="flex items-center justify-between gap-4 py-2">
                <div>
                  <p className="text-sm font-medium">Mode Gelap</p>
                  <p className="text-xs text-slate-500">Lebih nyaman saat membaca malam hari</p>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ darkMode: !settings.darkMode })}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700"
                >
                  {settings.darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
                  <span>{settings.darkMode ? 'Gelap' : 'Terang'}</span>
                </button>
              </div>
              <div className="flex items-center justify-between gap-4 py-2">
                <div>
                  <p className="text-sm font-medium">Ukuran Font Default</p>
                  <p className="text-xs text-slate-500">{settings.fontSize}px · {settings.fontFamily}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ fontSize: Math.max(14, settings.fontSize - 1) })}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700"
                  >
                    A-
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ fontSize: Math.min(24, settings.fontSize + 1) })}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700"
                  >
                    A+
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ fontFamily: settings.fontFamily === 'serif' ? 'sans' : 'serif' })}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700"
                  >
                    {settings.fontFamily === 'serif' ? 'Serif' : 'Sans'}
                  </button>
                </div>
              </div>
              <div className="space-y-2 py-2">
                <label className="text-sm font-medium block">Base URL API Web 2 (Panel)</label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={apiInput}
                    onChange={(e) => setApiInput(e.target.value)}
                    placeholder="https://panel-kamu.domain.com"
                    className="flex-1 h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      clearWeb1ApiCache();
                      onUpdateSettings({ apiBaseUrl: apiInput.trim().replace(/\/+$/, '') });
                    }}
                    className="px-4 h-10 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950"
                  >
                    Simpan & Refresh
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {route.view === 'detail' && (
          <DetailNovelView
            slug={route.slug}
            apiBaseUrl={settings.apiBaseUrl}
            onBack={() => navigate({ view: 'home' })}
            onStartRead={(slug, babId) => navigate({ view: 'reader', slug, babId })}
          />
        )}
      </main>

      <footer className="hidden md:block border-t border-slate-200/80 dark:border-slate-800/80 py-6 px-8">
        <div className="max-w-7xl mx-auto text-xs text-slate-500 dark:text-slate-400">
          StarStory · Platform baca novel online
        </div>
      </footer>

      <nav
        aria-label="Navigasi utama"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-[#FAF9F6]/92 dark:bg-[#111318]/92 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-4"
      >
        {(
          [
            ['home', 'Beranda', Home],
            ['search', 'Cari', Search],
            ['saved', 'Simpan', Bookmark],
            ['account', 'Akun', UserIcon],
          ] as Array<[Web1Route['view'], string, typeof Home]>
        ).map(([id, label, Icon]) => {
          const active = route.view === id || (id === 'home' && route.view === 'ranking');
          return (
            <button
              key={id}
              type="button"
              onClick={() => navigate({ view: id } as Web1Route)}
              className={`flex flex-col items-center justify-center min-h-[44px] ${
                active ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.8} />
              <span className="text-[10px] font-medium mt-1 leading-none">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

function NovelCard({ novel, onSelect }: { novel: NovelListItem; onSelect: () => void }) {
  return (
    <button type="button" onClick={onSelect} className="group text-left flex flex-col rounded-xl">
      <div className="w-full aspect-[3/4] rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800 transition-transform duration-200 group-hover:-translate-y-1">
        <CoverImage src={novel.cover} alt={novel.judul} className="w-full h-full" />
      </div>
      <div className="pt-3 space-y-1 min-w-0">
        <h3 className="font-display font-bold text-sm md:text-[15px] leading-snug line-clamp-2">
          {novel.judul}
        </h3>
        <div className="flex items-center gap-1.5 text-xs text-slate-500 min-w-0">
          <span className="truncate">{novel.genre}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-0.5 tabular-nums shrink-0">
            <Star className="w-3 h-3 text-amber-500 fill-amber-400" />
            {novel.rating.toFixed(1)}
          </span>
        </div>
        <p className="text-[11px] text-slate-500 truncate">
          {novel.lastBabNomor > 0
            ? `Bab ${novel.lastBabNomor} · ${formatRelativeDate(novel.lastChapterUpdatedAt)}`
            : 'Segera rilis'}
        </p>
      </div>
    </button>
  );
}
