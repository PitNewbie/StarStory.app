import { Award, Crown, Medal } from 'lucide-react';
import { useState } from 'react';
import { formatCompactNumber } from '../../lib/storage.ts';
import type { RankedNovelItem, RankingResponse } from '../../types.ts';
import { CoverImage } from '../CoverImage.tsx';
import { PodiumSkeleton } from '../Skeletons.tsx';
import { RankDelta } from './RankDelta.tsx';

type RankTab = 'terpopuler' | 'trending' | 'terbaru' | 'genre';

interface RankingViewProps {
  ranking: RankingResponse | null;
  loading: boolean;
  onSelectNovel: (slug: string) => void;
  initialTab?: RankTab;
}

export function RankingView({
  ranking,
  loading,
  onSelectNovel,
  initialTab = 'terpopuler',
}: RankingViewProps) {
  const [tab, setTab] = useState<RankTab>(initialTab);
  const genres = ranking ? Object.keys(ranking.perGenre) : [];
  const [selectedGenre, setSelectedGenre] = useState<string>('');

  const activeGenre = selectedGenre && genres.includes(selectedGenre) ? selectedGenre : genres[0] || '';

  const activeList: RankedNovelItem[] = ranking
    ? tab === 'terpopuler'
      ? ranking.terpopuler
      : tab === 'trending'
        ? ranking.trendingMingguan
        : tab === 'terbaru'
          ? ranking.terbaru
          : ranking.perGenre[activeGenre] || []
    : [];

  const top3 = activeList.slice(0, 3);
  const rest = activeList.slice(3, 10);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Peringkat Top 10
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Data peringkat dihitung otomatis di server setiap 10 menit dan dibandingkan dengan minggu lalu.
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80">
          {(
            [
              ['terpopuler', 'Terpopuler'],
              ['trending', 'Trending Mingguan'],
              ['terbaru', 'Terbaru'],
              ['genre', 'Per Genre'],
            ] as Array<[RankTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                tab === id
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'genre' && genres.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {genres.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setSelectedGenre(g)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                activeGenre === g
                  ? 'border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/60'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-400 dark:hover:border-slate-600'
              }`}
            >
              Top {g}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <PodiumSkeleton />
      ) : activeList.length === 0 ? (
        <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
          Belum ada data peringkat tersedia.
        </div>
      ) : (
        <>
          <TopThreePodium items={top3} onSelectNovel={onSelectNovel} tab={tab} />

          {rest.length > 0 && (
            <div className="border-t border-slate-200 dark:border-slate-800 divide-y divide-slate-200/80 dark:divide-slate-800">
              {rest.map((item) => (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() => onSelectNovel(item.slug)}
                  className="w-full py-3.5 px-2 flex items-center gap-4 text-left hover:bg-slate-100/70 dark:hover:bg-slate-900/60 transition-colors rounded-lg"
                >
                  <div className="w-10 shrink-0 text-center">
                    <span className="font-mono text-base font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                      {item.rank}
                    </span>
                    <div className="flex justify-center mt-0.5">
                      <RankDelta delta={item.delta} />
                    </div>
                  </div>
                  <div className="w-12 h-16 rounded-lg overflow-hidden shrink-0 bg-slate-200 dark:bg-slate-800">
                    <CoverImage src={item.cover} alt={item.judul} className="w-full h-full" />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="font-semibold text-sm md:text-base text-slate-900 dark:text-slate-100 truncate">
                      {item.judul}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {item.author} · {item.genre} · {item.totalBabPublished} bab
                    </p>
                  </div>
                  <div className="text-right shrink-0 space-y-0.5">
                    <p className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {tab === 'trending'
                        ? formatCompactNumber(item.viewsMingguan)
                        : formatCompactNumber(item.views)}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {tab === 'trending' ? 'views 7h' : 'views'}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function TopThreePodium({
  items,
  onSelectNovel,
  tab = 'terpopuler',
}: {
  items: RankedNovelItem[];
  onSelectNovel: (slug: string) => void;
  tab?: RankTab;
}) {
  if (items.length === 0) return null;
  const first = items[0];
  const second = items[1];
  const third = items[2];

  const ordered = [
    second ? { item: second, slot: 2 } : null,
    first ? { item: first, slot: 1 } : null,
    third ? { item: third, slot: 3 } : null,
  ].filter(Boolean) as Array<{ item: RankedNovelItem; slot: 1 | 2 | 3 }>;

  return (
    <div className="grid grid-cols-3 gap-3 sm:gap-5 md:gap-8 items-end pt-6 pb-2">
      {ordered.map(({ item, slot }) => {
        const isFirst = slot === 1;
        const isSecond = slot === 2;
        return (
          <button
            key={item.slug}
            type="button"
            onClick={() => onSelectNovel(item.slug)}
            className={`group text-left flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-xl ${
              isFirst ? '-mt-4 sm:-mt-6' : ''
            }`}
          >
            <div className="flex items-center justify-center gap-1.5 mb-2">
              {isFirst ? (
                <Crown className="w-5 h-5 sm:w-6 sm:h-6 text-amber-500 fill-amber-400/80" />
              ) : isSecond ? (
                <Medal className="w-4 h-4 sm:w-5 sm:h-5 text-slate-400" />
              ) : (
                <Award className="w-4 h-4 sm:w-5 sm:h-5 text-amber-700 dark:text-amber-600" />
              )}
              <span
                className={`font-mono text-xs sm:text-sm font-semibold tabular-nums ${
                  isFirst
                    ? 'text-amber-700 dark:text-amber-400'
                    : isSecond
                      ? 'text-slate-600 dark:text-slate-300'
                      : 'text-amber-800 dark:text-amber-500'
                }`}
              >
                #{slot}
              </span>
              <RankDelta delta={item.delta} />
            </div>

            <div
              className={`w-full aspect-[3/4] rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800 transition-transform duration-200 group-hover:-translate-y-1 ${
                isFirst ? 'crown-glow' : 'ring-1 ring-slate-200 dark:ring-slate-800'
              }`}
            >
              <CoverImage
                src={item.cover}
                alt={item.judul}
                priority={isFirst}
                className="w-full h-full"
              />
            </div>

            <div className="pt-3 space-y-0.5 text-center w-full">
              <p
                className={`font-display font-bold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2 ${
                  isFirst ? 'text-sm sm:text-lg' : 'text-xs sm:text-sm'
                }`}
              >
                {item.judul}
              </p>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                {item.genre} ·{' '}
                {tab === 'trending'
                  ? `${formatCompactNumber(item.viewsMingguan)} views`
                  : formatCompactNumber(item.views)}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
