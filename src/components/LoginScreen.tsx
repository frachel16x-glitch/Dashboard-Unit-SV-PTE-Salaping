import { motion } from 'motion/react';
import { LogIn, Moon, Sun } from 'lucide-react';
import { PREMIUM_EASE, SpotlightCard } from './MotionPrimitives';
import { SchoolBadge } from './SchoolBadge';
import { TechAiBackdrop } from './TechAiBackdrop';

interface LoginScreenProps {
  loading: boolean;
  errorMsg: string | null;
  darkMode: boolean;
  onToggleDark: () => void;
  onSignIn: () => void;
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
  errorMsg,
  darkMode,
  onToggleDark,
  onSignIn,
}: LoginScreenProps) {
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

        <button
          type="button"
          onClick={onToggleDark}
          aria-label={darkMode ? 'Tukar ke tema cerah' : 'Tukar ke tema gelap'}
          className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#111827]/90 backdrop-blur-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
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
            <div className="space-y-6">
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

              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Gunakan akaun Google sekolah atau peribadi yang didaftarkan untuk mengakses papan pemuka.
              </p>

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300"
                >
                  {errorMsg}
                </div>
              )}

              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.99 }}
                onClick={onSignIn}
                disabled={loading}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-3 px-5 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg shadow-sm shadow-blue-700/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                {loading ? 'Sedang menyambung...' : 'Log Masuk dengan Google'}
              </motion.button>

              <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-1">
                <p>Peranan akses disahkan secara automatik:</p>
                <p>Admin (Ketua Panitia) · Guru PSV (Editor) · Lihat Sahaja (Pentadbir)</p>
              </div>
            </div>
          </SpotlightCard>
        </motion.div>
      </main>

      <footer className="relative z-10 w-full max-w-6xl mx-auto px-6 py-5 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-200/70 dark:border-slate-700/60 flex flex-col sm:flex-row items-center justify-between gap-2">
        <span>Pengurusan Unit Seni Visual · PTE SMK Salaping, Kota Marudu</span>
        <span>Data disimpan selamat dalam Cloud Firestore</span>
      </footer>
    </div>
  );
}
