import { useState } from 'react';
import { EntityKind } from '../types/market';

interface AvatarPortraitProps {
  name: string;
  monogram: string;
  photoUrl?: string;
  kind: EntityKind;
  size?: 'sm' | 'md' | 'lg';
}

export function AvatarPortrait({
  name,
  monogram,
  photoUrl,
  kind,
  size = 'md',
}: AvatarPortraitProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const sizeClasses =
    size === 'sm'
      ? 'w-9 h-9 text-xs rounded-lg'
      : size === 'lg'
        ? 'w-14 h-14 text-base rounded-xl'
        : 'w-11 h-11 text-sm rounded-xl';

  const fallbackBg =
    kind === 'mutual_fund'
      ? 'bg-slate-800 text-slate-100 border-slate-700'
      : kind === 'politician'
        ? 'bg-slate-800/90 text-slate-200 border-slate-700'
        : 'bg-slate-800 text-slate-100 border-slate-700';

  if (photoUrl && !imgFailed) {
    return (
      <div
        className={`${sizeClasses} overflow-hidden border border-slate-700/80 bg-slate-900 shrink-0`}
      >
        <img
          src={photoUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-top"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClasses} ${fallbackBg} border font-mono font-semibold flex items-center justify-center shrink-0 select-none`}
      aria-label={name}
    >
      {monogram}
    </div>
  );
}
