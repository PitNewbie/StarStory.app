import { BookOpen } from 'lucide-react';
import { useState } from 'react';

interface CoverImageProps {
  src?: string;
  alt: string;
  className?: string;
  priority?: boolean;
}

export function CoverImage({ src, alt, className = '', priority = false }: CoverImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-200 via-slate-100 to-amber-100/60 dark:from-slate-800 dark:via-slate-900 dark:to-amber-950/40 text-slate-500 dark:text-slate-400 p-3 text-center select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <BookOpen className="w-7 h-7 mb-2 opacity-60" strokeWidth={1.5} />
        <span className="text-[11px] font-medium leading-tight line-clamp-3">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
