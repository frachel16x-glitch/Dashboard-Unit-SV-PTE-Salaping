import { useState } from 'react';
import { Shield } from 'lucide-react';

interface SchoolBadgeProps {
  className?: string;
  alt?: string;
}

const BADGE_SRC = '/assets/lencana-smk-salaping.png';

export function SchoolBadge({
  className = 'w-11 h-11',
  alt = 'Lencana rasmi SMK Salaping',
}: SchoolBadgeProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${className} rounded-lg border border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0`}
        aria-label={alt}
      >
        <Shield className="w-1/2 h-1/2" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={BADGE_SRC}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} object-contain shrink-0 select-none drop-shadow-[0_1px_2px_rgba(15,23,42,0.18)] dark:drop-shadow-none print:drop-shadow-none`}
    />
  );
}
