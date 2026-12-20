export function RankDelta({ delta }: { delta: number }) {
  if (delta > 0) {
    return (
      <span
        className="inline-flex items-center gap-0.5 font-mono text-[11px] font-medium text-emerald-600 dark:text-emerald-400 tabular-nums"
        title={`Naik ${delta} peringkat dari minggu lalu`}
      >
        <span aria-hidden="true">▲</span>
        <span>{delta}</span>
      </span>
    );
  }
  if (delta < 0) {
    return (
      <span
        className="inline-flex items-center gap-0.5 font-mono text-[11px] font-medium text-rose-600 dark:text-rose-400 tabular-nums"
        title={`Turun ${Math.abs(delta)} peringkat dari minggu lalu`}
      >
        <span aria-hidden="true">▼</span>
        <span>{Math.abs(delta)}</span>
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center font-mono text-[11px] font-medium text-slate-400 dark:text-slate-500"
      title="Peringkat tetap"
    >
      –
    </span>
  );
}
