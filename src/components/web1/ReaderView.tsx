import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  List,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { loadNovelProgress, saveNovelProgress } from '../../lib/storage.ts';
import { fetchChapterText, fetchNovelDetail, recordChapterView } from '../../lib/web1Api.ts';
import type { NovelDetailResponse, ReaderSettings } from '../../types.ts';
import { ReaderSkeleton } from '../Skeletons.tsx';

interface ReaderViewProps {
  slug: string;
  babId: string;
  settings: ReaderSettings;
  onUpdateSettings: (patch: Partial<ReaderSettings>) => void;
  onChangeChapter: (slug: string, babId: string) => void;
  onExit: (slug: string) => void;
}

export function ReaderView({
  slug,
  babId,
  settings,
  onUpdateSettings,
  onChangeChapter,
  onExit,
}: ReaderViewProps) {
  const [novel, setNovel] = useState<NovelDetailResponse | null>(null);
  const [content, setContent] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [scrollPercent, setScrollPercent] = useState(0);
  const [showChapters, setShowChapters] = useState(false);
  const restoredRef = useRef(false);

  useEffect(() => {
    let active = true;
    restoredRef.current = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [detail, text] = await Promise.all([
          novel && novel.slug === slug ? Promise.resolve(novel) : fetchNovelDetail(settings.apiBaseUrl, slug),
          fetchChapterText(settings.apiBaseUrl, slug, babId),
        ]);
        if (!active) return;
        setNovel(detail);
        setContent(text);
        void recordChapterView(settings.apiBaseUrl, slug, babId);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Gagal memuat bab.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, babId, settings.apiBaseUrl]);

  const currentIndex = novel ? novel.listBab.findIndex((b) => b.id === babId) : -1;
  const currentBab = novel && currentIndex >= 0 ? novel.listBab[currentIndex] : null;
  const prevBab = novel && currentIndex > 0 ? novel.listBab[currentIndex - 1] : null;
  const nextBab =
    novel && currentIndex >= 0 && currentIndex < novel.listBab.length - 1
      ? novel.listBab[currentIndex + 1]
      : null;

  // Restore scroll position once content finishes loading
  useEffect(() => {
    if (loading || restoredRef.current || !currentBab) return;
    restoredRef.current = true;
    const saved = loadNovelProgress(slug);
    if (saved && saved.babId === babId && saved.scrollPercent > 2 && saved.scrollPercent < 98) {
      requestAnimationFrame(() => {
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        if (maxScroll > 0) {
          window.scrollTo({ top: (saved.scrollPercent / 100) * maxScroll, behavior: 'auto' });
        }
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [loading, slug, babId, currentBab]);

  // Track scroll progress & auto-save reading position
  useEffect(() => {
    if (!currentBab) return;
    let timer: number | null = null;
    const onScroll = () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const pct = maxScroll > 0 ? Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100)) : 100;
      setScrollPercent(pct);
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        saveNovelProgress({
          slug,
          babNomor: currentBab.nomor,
          babId: currentBab.id,
          babJudul: currentBab.judul,
          scrollPercent: pct,
          updatedAt: new Date().toISOString(),
        });
      }, 400);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (timer) window.clearTimeout(timer);
    };
  }, [slug, currentBab]);

  const paragraphs = content
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#171923] dark:bg-[#111318] dark:text-[#E6E8EE] transition-colors">
      {/* Top progress bar */}
      <div className="fixed top-0 left-0 right-0 h-1 z-50 bg-slate-200/70 dark:bg-slate-800">
        <div
          className="h-full bg-amber-500 transition-[width] duration-150"
          style={{ width: `${scrollPercent}%` }}
        />
      </div>

      {/* Compact reader header */}
      <header className="sticky top-1 z-40 h-14 px-4 md:px-6 flex items-center justify-between gap-4 bg-[#FAF9F6]/92 dark:bg-[#111318]/92 backdrop-blur-md border-b border-slate-200/70 dark:border-slate-800/80">
        <button
          type="button"
          onClick={() => onExit(slug)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white min-h-[44px] min-w-[44px] shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="hidden sm:inline">Detail</span>
        </button>

        <div className="min-w-0 text-center flex-1">
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {novel?.judul || slug}
          </p>
          <p className="text-sm font-semibold truncate">
            {currentBab ? `Bab ${currentBab.nomor}: ${currentBab.judul}` : babId}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowChapters(true)}
          aria-label="Daftar Bab"
          className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white shrink-0"
        >
          <List className="w-5 h-5" />
        </button>
      </header>

      {/* Main reading canvas */}
      <main className="pb-28 pt-8 md:pt-12">
        {loading ? (
          <ReaderSkeleton />
        ) : error ? (
          <div className="max-w-md mx-auto py-20 px-6 text-center space-y-4">
            <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
            <button
              type="button"
              onClick={() => onExit(slug)}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700"
            >
              Kembali ke Detail Novel
            </button>
          </div>
        ) : (
          <article className="max-w-[68ch] mx-auto px-5 md:px-8">
            <div className="mb-10 space-y-2 pb-6 border-b border-slate-200 dark:border-slate-800">
              <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                Bab {currentBab?.nomor}
              </p>
              <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight leading-snug">
                {currentBab?.judul}
              </h1>
            </div>

            <div
              className={`space-y-6 ${
                settings.fontFamily === 'serif' ? 'font-reading-serif' : 'font-reading-sans'
              }`}
              style={{
                fontSize: `${settings.fontSize}px`,
                lineHeight: 1.85,
              }}
            >
              {paragraphs.map((para, idx) => (
                <p key={idx} className="whitespace-pre-line">
                  {para}
                </p>
              ))}
            </div>

            {/* End of chapter Prev / Next */}
            <div className="mt-14 pt-8 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              {prevBab ? (
                <button
                  type="button"
                  onClick={() => onChangeChapter(slug, prevBab.id)}
                  className="inline-flex items-center gap-2 px-4 py-3 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Bab Sebelumnya</span>
                </button>
              ) : (
                <div />
              )}

              {nextBab ? (
                <button
                  type="button"
                  onClick={() => onChangeChapter(slug, nextBab.id)}
                  className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 text-sm font-semibold hover:opacity-90 transition-opacity"
                >
                  <span>Bab Berikutnya</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Bab terbaru sudah selesai dibaca
                </span>
              )}
            </div>
          </article>
        )}
      </main>

      {/* Reader bottom control bar (replaces main bottom nav) */}
      <footer className="fixed bottom-0 left-0 right-0 z-40 h-14 pb-safe px-3 md:px-6 bg-[#FAF9F6]/94 dark:bg-[#111318]/94 backdrop-blur-md border-t border-slate-200 dark:border-slate-800">
        <div className="max-w-[68ch] mx-auto h-full flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ fontSize: Math.max(14, settings.fontSize - 1) })
              }
              className="px-3 min-h-[40px] rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Perkecil huruf"
            >
              A-
            </button>
            <span className="font-mono text-xs w-8 text-center text-slate-500 dark:text-slate-400 tabular-nums">
              {settings.fontSize}
            </span>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ fontSize: Math.min(24, settings.fontSize + 1) })
              }
              className="px-3 min-h-[40px] rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Perbesar huruf"
            >
              A+
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              onUpdateSettings({
                fontFamily: settings.fontFamily === 'serif' ? 'sans' : 'serif',
              })
            }
            className="px-3.5 min-h-[40px] rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            {settings.fontFamily === 'serif' ? 'Serif' : 'Sans'}
          </button>

          <button
            type="button"
            onClick={() => onUpdateSettings({ darkMode: !settings.darkMode })}
            aria-label="Ganti tema baca"
            className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {settings.darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </footer>

      {/* Chapter list drawer */}
      {showChapters && novel && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs">
          <div className="w-full max-w-sm h-full bg-[#FAF9F6] dark:bg-[#161920] border-l border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-display font-bold text-base">Daftar Bab</h2>
              <button
                type="button"
                onClick={() => setShowChapters(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-200/70 dark:divide-slate-800">
              {novel.listBab.map((bab) => (
                <button
                  key={bab.id}
                  type="button"
                  onClick={() => {
                    setShowChapters(false);
                    onChangeChapter(slug, bab.id);
                  }}
                  className={`w-full px-5 py-3.5 text-left text-sm transition-colors ${
                    bab.id === babId
                      ? 'bg-amber-50 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300 font-semibold'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-900'
                  }`}
                >
                  Bab {bab.nomor}: {bab.judul}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
