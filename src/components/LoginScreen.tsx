import { useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Check,
  Copy,
  KeyRound,
  Layers,
  LogIn,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import type { AuthErrorDetail } from '../lib/firebase';
import { DELIMA_DOMAIN } from '../types/panitia';
import { PREMIUM_EASE, SpotlightCard } from './MotionPrimitives';
import { SchoolBadge } from './SchoolBadge';
import { TechAiBackdrop } from './TechAiBackdrop';

interface LoginScreenProps {
  loading: boolean;
  loadingMode: 'delima' | 'admin' | null;
  errorDetail: AuthErrorDetail | null;
  darkMode: boolean;
  glassMode: boolean;
  onToggleDark: () => void;
  onToggleGlass: () => void;
  onSignIn: (mode: 'delima' | 'admin') => void;
}

const STUDIO_MODULES = [
  {
    title: 'Murid & PBD',
    subtitle: 'Tingkatan 1 – 5',
    bar: 'bg-blue-700',
    tone: 'blue' as const,
  },
  {
    title: 'Direktori Guru',
    subtitle: 'Ahli Unit Seni Visual',
    bar: 'bg-fuchsia-600',
    tone: 'magenta' as const,
  },
  {
    title: 'Program',
    subtitle: 'Takwim & Bajet',
    bar: 'bg-amber-500',
    tone: 'amber' as const,
  },
  {
    title: 'Kewangan',
    subtitle: 'Terimaan & Belanja',
    bar: 'bg-emerald-600',
    tone: 'emerald' as const,
  },
];

export function LoginScreen({
  loading,
  loadingMode,
  errorDetail,
  darkMode,
  glassMode,
  onToggleDark,
  onToggleGlass,
  onSignIn,
}: LoginScreenProps) {
  const [copiedHost, setCopiedHost] = useState(false);

  const handleCopyHost = async (host: string) => {
    try {
      await navigator.clipboard.writeText(host);
      setCopiedHost(true);
      window.setTimeout(() => setCopiedHost(false), 2000);
    } catch {
      // Abaikan jika pelayar menyekat akses papan keratan
    }
  };

  return (
    <div className="relative min-h-screen text-slate-900 dark:text-slate-100 flex flex-col justify-between">
      <TechAiBackdrop variant="hero" />

      {/* Animated Studio Spectrum Top Accent Line */}
      <div className="relative z-10 h-1.5 w-full studio-spectrum-bar shrink-0" />

      <header className="relative z-10 w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-4">
        <motion.div
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3, ease: PREMIUM_EASE }}
          className="flex items-center gap-3 min-w-0"
        >
          <SchoolBadge className="w-11 h-11" />
          <span className="font-display font-bold text-base sm:text-lg tracking-tight truncate">
            Pengurusan Unit Seni Visual
          </span>
        </motion.div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleGlass}
            aria-pressed={glassMode}
            aria-label={glassMode ? 'Tukar ke mod klasik' : 'Tukar ke mod kaca (glassy)'}
            title={glassMode ? 'Mod Kaca aktif — klik untuk mod klasik' : 'Aktifkan Mod Kaca (Glassy)'}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap ${
              glassMode
                ? 'glass-control text-blue-700 dark:text-blue-300 border-white/80 dark:border-blue-400/35'
                : 'border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#111827]/90 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{glassMode ? 'Mod Kaca' : 'Klasik'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleDark}
            aria-label={darkMode ? 'Tukar ke tema cerah' : 'Tukar ke tema gelap'}
            className="glass-control p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#111827]/90 backdrop-blur-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="relative z-10 w-full max-w-5xl mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Editorial Left Hero */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, ease: PREMIUM_EASE }}
          className="lg:col-span-7 space-y-5"
        >
          <p className="text-sm font-medium text-blue-700 dark:text-blue-400">
            PTE SMK Salaping, Kota Marudu
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.08] text-balance">
            Pengurusan Unit Seni Visual
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
            Hab bersepadu bagi menyelaras data murid dan tahap PBD, direktori guru, perancangan program tahunan serta lejar kewangan PCG secara masa nyata dengan analitik interaktif.
          </p>

          {/* Interactive 4-Color Studio Swatch Strip */}
          <div className="pt-2 grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-xl">
            {STUDIO_MODULES.map((mod, idx) => (
              <SpotlightCard
                key={mod.title}
                tone={mod.tone}
                delay={0.08 + idx * 0.05}
                className="p-3.5"
              >
                <div className={`w-7 h-1.5 rounded-sm ${mod.bar} mb-2.5`} />
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {mod.title}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {mod.subtitle}
                </p>
              </SpotlightCard>
            ))}
          </div>
        </motion.div>

        {/* Sign-In Card */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, delay: 0.1, ease: PREMIUM_EASE }}
          className="lg:col-span-5"
        >
          <SpotlightCard tone="blue" className="p-7 shadow-lg shadow-slate-900/5 dark:shadow-black/30">
            <div className="space-y-5">
              <div className="flex items-center gap-4">
                <SchoolBadge className="w-16 h-16" />
                <div className="space-y-1 min-w-0">
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 leading-snug">
                    Log Masuk Portal Unit Seni Visual
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    PTE SMK Salaping, Kota Marudu
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-blue-50/85 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800/70 flex items-start gap-2.5">
                <ShieldCheck
                  className="w-4 h-4 text-blue-700 dark:text-blue-400 mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <div className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 space-y-0.5">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    Akses Terus Akaun DELIMa Sahaja
                  </p>
                  <p>
                    Hanya e-mel rasmi DELIMa KPM berakhir dengan{' '}
                    <span className="font-mono font-semibold text-blue-800 dark:text-blue-300">
                      @{DELIMA_DOMAIN}
                    </span>{' '}
                    dibenarkan log masuk secara terus.
                  </p>
                </div>
              </div>

              {errorDetail && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-rose-50/95 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 space-y-1.5"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 mt-0.5 shrink-0" aria-hidden="true" />
                    <div className="space-y-1 min-w-0 flex-1">
                      <p className="font-semibold text-rose-900 dark:text-rose-100">
                        {errorDetail.title}
                      </p>
                      <p className="leading-relaxed break-words">
                        {errorDetail.message}
                      </p>
                      {errorDetail.hint && (
                        <p className="text-[11px] text-rose-700/95 dark:text-rose-300/95 leading-relaxed pt-0.5">
                          {errorDetail.hint}
                        </p>
                      )}
                      {errorDetail.unauthorizedHost && (
                        <button
                          type="button"
                          onClick={() => handleCopyHost(errorDetail.unauthorizedHost!)}
                          className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/90 dark:bg-rose-900/50 border border-rose-300 dark:border-rose-700 text-[11px] font-mono text-rose-900 dark:text-rose-100 hover:bg-white transition-colors"
                        >
                          {copiedHost ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                              Domain disalin
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" aria-hidden="true" />
                              Salin {errorDetail.unauthorizedHost}
                            </>
                          )}
                        </button>
                      )}
                      {errorDetail.code && (
                        <p className="text-[10px] font-mono text-rose-600/80 dark:text-rose-400/80 pt-0.5">
                          Kod ralat: {errorDetail.code}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.99 }}
                  onClick={() => onSignIn('delima')}
                  disabled={loading}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-3 px-5 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg shadow-sm shadow-blue-700/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                >
                  <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {loading && loadingMode === 'delima'
                      ? 'Menyambung ke DELIMa...'
                      : 'Log Masuk dengan Akaun DELIMa'}
                  </span>
                </motion.button>

                <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
                  Contoh ID DELIMa:{' '}
                  <span className="font-mono text-slate-700 dark:text-slate-300">
                    g-12345678@{DELIMA_DOMAIN}
                  </span>
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-2.5">
                <div className="space-y-0.5">
                  <p>Peranan akses disahkan secara automatik:</p>
                  <p>Admin (Ketua Panitia) · Guru PSV (Editor) · Lihat Sahaja (Pentadbir)</p>
                </div>

                <button
                  type="button"
                  onClick={() => onSignIn('admin')}
                  disabled={loading}
                  className="glass-control w-full py-2 px-3 inline-flex items-center justify-center gap-2 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white bg-slate-100/80 dark:bg-slate-800/60 hover:bg-slate-200/80 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/70 rounded-lg transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {loading && loadingMode === 'admin'
                      ? 'Mengesahkan Admin Utama...'
                      : 'Akses Admin Utama (Pemilik Aplikasi Sahaja)'}
                  </span>
                </button>
              </div>
            </div>
          </SpotlightCard>
        </motion.div>
      </main>

      <footer className="relative z-10 w-full max-w-6xl mx-auto px-6 py-5 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-200/70 dark:border-slate-700/60 flex flex-col sm:flex-row items-center justify-between gap-2">
        <span>Pengurusan Unit Seni Visual · PTE SMK Salaping, Kota Marudu</span>
        <span>Hanya akaun DELIMa (@{DELIMA_DOMAIN}) disahkan Cloud Firestore</span>
      </footer>
    </div>
  );
}
