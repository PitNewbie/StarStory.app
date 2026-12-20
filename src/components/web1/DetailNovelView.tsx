import { ArrowLeft, Bookmark, BookOpen, Heart, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { formatCompactNumber, formatRelativeDate, loadNovelProgress } from '../../lib/storage.ts';
import { fetchNovelDetail } from '../../lib/web1Api.ts';
import type { NovelDetailResponse } from '../../types.ts';
import { CoverImage } from '../CoverImage.tsx';
import { CommentsSection } from './CommentsSection.tsx';

interface DetailNovelViewProps {
  slug: string;
  apiBaseUrl: string;
  onBack: () => void;
  onStartRead: (slug: string, babId: string) => void;
}

export function DetailNovelView({
  slug,
  apiBaseUrl,
  onBack,
  onStartRead,
}: DetailNovelViewProps) {
  const { isBookmarked, isLiked, toggleBookmark, toggleLike } = useAuth();
  const [novel, setNovel] = useState<NovelDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [likeBusy, setLikeBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchNovelDetail(apiBaseUrl, slug);
        if (active) setNovel(data);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Gagal memuat detail novel.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [slug, apiBaseUrl]);

  const progress = loadNovelProgress(slug);
  const bookmarked = isBookmarked(slug);
  const liked = isLiked(slug);

  const handleLike = async () => {
    if (!novel || likeBusy) return;
    setLikeBusy(true);
    try {
      const res = await toggleLike(
        { slug: novel.slug, judul: novel.judul, cover: novel.cover, genre: novel.genre },
        apiBaseUrl
      );
      setNovel((prev) =>
        prev
          ? {
              ...prev,
              stats: {
                ...prev.stats,
                likes:
                  res.serverLikes !== null
                    ? res.serverLikes
                    : Math.max(0, prev.stats.likes + (res.liked ? 1 : -1)),
              },
            }
          : prev
      );
    } finally {
      setLikeBusy(false);
    }
  };

  const handleBookmark = async () => {
    if (!novel) return;
    const added = await toggleBookmark(
      {
        slug: novel.slug,
        judul: novel.judul,
        cover: novel.cover,
        author: novel.author,
        genre: novel.genre,
      },
      apiBaseUrl
    );
    setNovel((prev) =>
      prev
        ? {
            ...prev,
            stats: {
              ...prev.stats,
              bookmark: Math.max(0, prev.stats.bookmark + (added ? 1 : -1)),
            },
          }
        : prev
    );
  };

  if (loading) {
    return (
      <div className="space-y-8 py-4">
        <div className="h-5 w-24 rounded skeleton-box" />
        <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-8">
          <div className="aspect-[3/4] rounded-2xl skeleton-box max-w-[260px] mx-auto md:mx-0 w-full" />
          <div className="space-y-4">
            <div className="h-9 w-3/4 rounded skeleton-box" />
            <div className="h-4 w-1/2 rounded skeleton-box" />
            <div className="h-24 w-full rounded skeleton-box" />
            <div className="h-12 w-56 rounded-xl skeleton-box" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !novel) {
    return (
      <div className="py-16 text-center space-y-4">
        <p className="text-sm text-rose-600 dark:text-rose-400">{error || 'Novel tidak ditemukan.'}</p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700"
        >
          Kembali
        </button>
      </div>
    );
  }

  const firstBab = novel.listBab[0] || null;
  const continueBab =
    progress && novel.listBab.some((b) => b.id === progress.babId) ? progress.babId : null;

  return (
    <div className="space-y-10 pb-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 min-h-[40px] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali</span>
      </button>

      <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-8 items-start">
        <div className="w-full max-w-[240px] md:max-w-none mx-auto md:mx-0 aspect-[3/4] rounded-2xl overflow-hidden shadow-lg bg-slate-200 dark:bg-slate-800">
          <CoverImage src={novel.cover} alt={novel.judul} priority className="w-full h-full" />
        </div>

        <div className="space-y-6 min-w-0">
          <div className="space-y-2.5">
            <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
              {novel.genre} · {novel.status === 'tamat' ? 'Tamat' : 'Ongoing'}
            </p>
            <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight [text-wrap:balance]">
              {novel.judul}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Oleh <span className="font-medium text-slate-900 dark:text-slate-200">{novel.author}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm border-y border-slate-200 dark:border-slate-800 py-3.5 tabular-nums">
            <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
              <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
              <span>{novel.rating.toFixed(1)}</span>
            </div>
            <div className="text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {formatCompactNumber(novel.stats.views)}
              </span>{' '}
              dibaca
            </div>
            <div className="text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {formatCompactNumber(novel.stats.likes)}
              </span>{' '}
              suka
            </div>
            <div className="text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {formatCompactNumber(novel.stats.bookmark)}
              </span>{' '}
              disimpan
            </div>
            <div className="text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {novel.listBab.length}
              </span>{' '}
              bab
            </div>
          </div>

          <p className="text-sm md:text-base leading-relaxed text-slate-700 dark:text-slate-300 max-w-[68ch]">
            {novel.sinopsis}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {firstBab && (
              <button
                type="button"
                onClick={() => onStartRead(novel.slug, firstBab.id)}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold rounded-xl bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-4 h-4" />
                <span>Mulai Baca</span>
              </button>
            )}
            {continueBab && progress && (
              <button
                type="button"
                onClick={() => onStartRead(novel.slug, continueBab)}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold rounded-xl border border-amber-500/70 text-amber-800 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-500/10 hover:bg-amber-100/70 dark:hover:bg-amber-500/20 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Lanjut Bab {progress.babNomor}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleLike()}
              disabled={likeBusy}
              className={`inline-flex items-center gap-2 px-4 py-3 min-h-[44px] text-sm font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                liked
                  ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/50 dark:bg-rose-500/15 dark:text-rose-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400'
              }`}
            >
              <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
              <span>{liked ? 'Disukai' : 'Suka'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleBookmark()}
              className={`inline-flex items-center gap-2 px-4 py-3 min-h-[44px] text-sm font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                bookmarked
                  ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-500/50 dark:bg-amber-500/15 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${bookmarked ? 'fill-current' : ''}`} />
              <span>{bookmarked ? 'Tersimpan' : 'Simpan'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Chapter list */}
      <section className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            Daftar Bab
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {novel.listBab.length} bab rilis
          </span>
        </div>

        {novel.listBab.length === 0 ? (
          <p className="py-8 text-sm text-slate-500 dark:text-slate-400">
            Belum ada bab yang dipublish untuk novel ini.
          </p>
        ) : (
          <div className="divide-y divide-slate-200/70 dark:divide-slate-800 border-y border-slate-200/70 dark:border-slate-800">
            {novel.listBab.map((bab) => {
              const isCurrent = progress?.babId === bab.id;
              return (
                <button
                  key={bab.id}
                  type="button"
                  onClick={() => onStartRead(novel.slug, bab.id)}
                  className="w-full py-3.5 px-2 flex items-center justify-between gap-4 text-left hover:bg-slate-100/70 dark:hover:bg-slate-900/60 transition-colors min-h-[52px]"
                >
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-medium truncate ${
                        isCurrent
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      Bab {bab.nomor}: {bab.judul}
                    </p>
                    {isCurrent && (
                      <p className="text-[11px] text-amber-700/80 dark:text-amber-400/80">
                        Terakhir dibaca ({Math.round(progress.scrollPercent)}%)
                      </p>
                    )}
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                    {formatRelativeDate(bab.updatedAt)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <CommentsSection
        slug={novel.slug}
        apiBaseUrl={apiBaseUrl}
        onCountChange={(delta) =>
          setNovel((prev) =>
            prev
              ? {
                  ...prev,
                  stats: {
                    ...prev.stats,
                    totalKomen: Math.max(0, prev.stats.totalKomen + delta),
                  },
                }
              : prev
          )
        }
      />
    </div>
  );
}
