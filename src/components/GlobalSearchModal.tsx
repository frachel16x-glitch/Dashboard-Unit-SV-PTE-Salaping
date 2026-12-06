import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Search, X } from 'lucide-react';
import { PREMIUM_EASE } from './MotionPrimitives';
import { formatRM } from '../config/modules';
import type {
  GuruRecord,
  KewanganRecord,
  ModuleId,
  MuridRecord,
  ProgramRecord,
} from '../types/panitia';

interface GlobalSearchModalProps {
  open: boolean;
  murid: MuridRecord[];
  guru: GuruRecord[];
  program: ProgramRecord[];
  kewangan: KewanganRecord[];
  onClose: () => void;
  onSelectModule: (mod: ModuleId) => void;
}

interface SearchHit {
  id: string;
  modulId: ModuleId;
  modulLabel: string;
  title: string;
  subtitle: string;
}

export function GlobalSearchModal({
  open,
  murid,
  guru,
  program,
  kewangan,
  onClose,
  onSelectModule,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const results = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    const hits: SearchHit[] = [];

    for (const m of murid) {
      if (
        m.nama.toLowerCase().includes(q) ||
        m.kelas.toLowerCase().includes(q) ||
        m.gredSTPM.toLowerCase().includes(q) ||
        m.statusPBS.toLowerCase().includes(q) ||
        `penggal ${m.penggal}`.includes(q)
      ) {
        const gradeText =
          m.gredSTPM === 'TH'
            ? 'Gred TH'
            : `Gred ${m.gredSTPM} (${m.ngmp.toFixed(2)})`;
        hits.push({
          id: `m-${m.id}`,
          modulId: 'murid',
          modulLabel: 'Pelajar',
          title: m.nama,
          subtitle: `Penggal ${m.penggal} · ${m.kelas} · ${gradeText} · PBS ${m.statusPBS}`,
        });
      }
    }

    for (const g of guru) {
      if (
        g.nama.toLowerCase().includes(q) ||
        g.jawatan.toLowerCase().includes(q) ||
        g.opsyen.toLowerCase().includes(q)
      ) {
        hits.push({
          id: `g-${g.id}`,
          modulId: 'guru',
          modulLabel: 'Guru',
          title: g.nama,
          subtitle: `${g.jawatan} · ${g.kelasDiajar}`,
        });
      }
    }

    for (const p of program) {
      if (
        p.nama.toLowerCase().includes(q) ||
        p.tempat.toLowerCase().includes(q) ||
        p.penggal.toLowerCase().includes(q) ||
        p.guruBertanggungjawab.toLowerCase().includes(q)
      ) {
        hits.push({
          id: `p-${p.id}`,
          modulId: 'program',
          modulLabel: 'Program',
          title: p.nama,
          subtitle: `${p.penggal} · ${p.tarikhMula} · ${p.tempat} · ${p.status}`,
        });
      }
    }

    for (const k of kewangan) {
      if (
        k.butiran.toLowerCase().includes(q) ||
        k.noResit.toLowerCase().includes(q) ||
        k.penggal.toLowerCase().includes(q) ||
        k.kategori.toLowerCase().includes(q)
      ) {
        hits.push({
          id: `k-${k.id}`,
          modulId: 'kewangan',
          modulLabel: 'Kewangan',
          title: k.butiran,
          subtitle: `${k.penggal} · ${k.jenis} · ${formatRM(k.amaun)} · ${k.tarikh}`,
        });
      }
    }

    return hits.slice(0, 25);
  }, [query, murid, guru, program, kewangan]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 bg-slate-950/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="global-search-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={{ duration: 0.2, ease: PREMIUM_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="glass-modal w-full max-w-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <Search className="w-5 h-5 text-slate-400 shrink-0" aria-hidden="true" />
              <label htmlFor="global-search-input" id="global-search-title" className="sr-only">
                Carian global merentas semua modul
              </label>
              <input
                id="global-search-input"
                type="search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari pelajar STPM, gred, penggal, guru, program atau kewangan..."
                className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none min-h-[36px]"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup carian global"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto p-2">
              {query.trim() === '' ? (
                <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  Taip kata kunci untuk mencari rekod merentas semua modul Unit Seni Visual (970).
                </div>
              ) : results.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  Tiada padanan ditemui bagi &ldquo;{query}&rdquo;.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {results.map((hit) => (
                    <li key={hit.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectModule(hit.modulId);
                          onClose();
                        }}
                        className="w-full text-left px-3.5 py-2.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 flex items-center justify-between gap-3 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                              {hit.modulLabel}
                            </span>
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                              ·
                            </span>
                            <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                              {hit.title}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                            {hit.subtitle}
                          </p>
                        </div>
                        <ArrowRight
                          className="w-4 h-4 text-slate-400 shrink-0"
                          aria-hidden="true"
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
