import { useState } from 'react';
import { Check, CloudUpload, Copy, Database, RefreshCw } from 'lucide-react';
import { REKOD_PENGURUSAN_SQL } from '../data/stpmTemplates';
import type { UnitStorageMode, UserRole } from '../types/panitia';

interface UnitSyncNoticeProps {
  storageMode: UnitStorageMode;
  hasPendingLocalRows: boolean;
  localRowCount: number;
  userRole: UserRole;
  onSyncLocal: () => Promise<void>;
  onRefresh: () => Promise<void>;
}

export function UnitSyncNotice({
  storageMode,
  hasPendingLocalRows,
  localRowCount,
  userRole,
  onSyncLocal,
  onRefresh,
}: UnitSyncNoticeProps) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  if (storageMode === 'supabase' && !hasPendingLocalRows) {
    return null;
  }

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(REKOD_PENGURUSAN_SQL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2600);
    } catch {
      // Abaikan jika pelayar menyekat papan keratan
    }
  };

  const handleSync = async () => {
    setBusy(true);
    try {
      await onSyncLocal();
    } finally {
      setBusy(false);
    }
  };

  const handleCheck = async () => {
    setBusy(true);
    try {
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  if (storageMode === 'supabase' && hasPendingLocalRows && (userRole === 'admin' || userRole === 'guru')) {
    return (
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3 rounded-xl border border-blue-200/80 dark:border-blue-800/60 bg-blue-50/70 dark:bg-blue-950/35 text-xs text-blue-900 dark:text-blue-200">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <CloudUpload className="w-4 h-4 shrink-0 text-blue-700 dark:text-blue-400 mt-0.5 sm:mt-0" aria-hidden="true" />
          <p className="leading-relaxed">
            Jadual Supabase sudah aktif. Terdapat{' '}
            <span className="font-mono-tabular font-semibold">{localRowCount}</span> rekod simpanan
            pelayar yang boleh disegerakkan ke pangkalan data bersama.
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleSync()}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
          {busy ? 'Menyegerak...' : 'Segerak ke Supabase'}
        </button>
      </div>
    );
  }

  return (
    <div className="no-print flex flex-col md:flex-row md:items-center md:justify-between gap-3 px-4 py-3 rounded-xl border border-amber-200/85 dark:border-amber-800/60 bg-amber-50/75 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200">
      <div className="flex items-start md:items-center gap-2.5 min-w-0">
        <Database className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-400 mt-0.5 md:mt-0" aria-hidden="true" />
        <p className="leading-relaxed">
          Rekod modul ini disimpan pada pelayar buat sementara. Jalankan skrip SQL{' '}
          <span className="font-mono-tabular font-semibold">rekod_pengurusan</span> di Supabase SQL
          Editor untuk berkongsi data secara masa nyata dengan semua guru.
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => void handleCopySql()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-950 dark:text-amber-100 bg-white/90 dark:bg-slate-900/80 border border-amber-300/80 dark:border-amber-700/70 hover:bg-amber-100/70 dark:hover:bg-amber-900/40 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
              SQL Disalin
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              Salin Skrip SQL
            </>
          )}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleCheck()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-950 dark:text-amber-100 bg-white/90 dark:bg-slate-900/80 border border-amber-300/80 dark:border-amber-700/70 hover:bg-amber-100/70 dark:hover:bg-amber-900/40 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} aria-hidden="true" />
          Semak Semula
        </button>
      </div>
    </div>
  );
}
