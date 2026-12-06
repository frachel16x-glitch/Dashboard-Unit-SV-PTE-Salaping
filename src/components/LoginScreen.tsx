import { useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  KeyRound,
  Layers,
  LogIn,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { supabaseConfigIssue, type AuthErrorDetail } from '../lib/supabase';
import { DELIMA_DOMAIN, isAllowedPortalEmail, normalizeEmail } from '../types/panitia';
import { PREMIUM_EASE, SpotlightCard } from './MotionPrimitives';
import { SchoolBadge } from './SchoolBadge';
import { TechAiBackdrop } from './TechAiBackdrop';

interface LoginScreenProps {
  supabaseReady: boolean;
  loading: boolean;
  loadingMode: 'delima' | 'admin' | 'otp-send' | 'otp-verify' | null;
  errorDetail: AuthErrorDetail | null;
  darkMode: boolean;
  glassMode: boolean;
  onToggleDark: () => void;
  onToggleGlass: () => void;
  onGoogleSignIn: (mode: 'delima' | 'admin') => void;
  onSendEmailOtp: (email: string) => Promise<boolean>;
  onVerifyEmailOtp: (email: string, code: string) => Promise<void>;
  onClearError: () => void;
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
  supabaseReady,
  loading,
  loadingMode,
  errorDetail,
  darkMode,
  glassMode,
  onToggleDark,
  onToggleGlass,
  onGoogleSignIn,
  onSendEmailOtp,
  onVerifyEmailOtp,
  onClearError,
}: LoginScreenProps) {
  const [authTab, setAuthTab] = useState<'google' | 'otp'>('google');
  const [emailInput, setEmailInput] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSentTo, setOtpSentTo] = useState<string | null>(null);
  const [localHintError, setLocalHintError] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const isInIframe = (() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const currentHref = typeof window !== 'undefined' ? window.location.href : '';

  const handleCopyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Abaikan jika pelayar menyekat papan keratan
    }
  };

  const handleSendOtpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalHintError(null);
    onClearError();

    const cleaned = normalizeEmail(emailInput);
    if (!cleaned) {
      setLocalHintError(`Sila masukkan e-mel rasmi DELIMa (@${DELIMA_DOMAIN}) anda.`);
      return;
    }
    if (!isAllowedPortalEmail(cleaned)) {
      setLocalHintError(
        `E-mel "${cleaned}" tidak dibenarkan. Hanya e-mel rasmi DELIMa berakhir dengan @${DELIMA_DOMAIN} diterima.`
      );
      return;
    }

    const ok = await onSendEmailOtp(cleaned);
    if (ok) {
      setOtpSentTo(cleaned);
      setOtpCode('');
    }
  };

  const handleVerifyOtpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalHintError(null);
    onClearError();

    const targetEmail = otpSentTo ?? normalizeEmail(emailInput);
    const cleanedCode = otpCode.replace(/\s+/g, '').trim();
    if (cleanedCode.length < 6) {
      setLocalHintError('Sila masukkan kod pengesahan 6 digit daripada peti masuk DELIMa anda.');
      return;
    }
    await onVerifyEmailOtp(targetEmail, cleanedCode);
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

              {!supabaseReady && supabaseConfigIssue === 'secret_key' ? (
                <div
                  role="alert"
                  className="p-4 rounded-xl bg-rose-50/95 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800/80 text-xs text-rose-950 dark:text-rose-100 space-y-2.5"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 mt-0.5 shrink-0" aria-hidden="true" />
                    <div className="space-y-1.5 leading-relaxed">
                      <p className="font-semibold">Salah Jenis Kunci Supabase Dikesan</p>
                      <p>
                        Nilai dalam <span className="font-mono font-semibold">VITE_SUPABASE_ANON_KEY</span> ialah{' '}
                        <strong>Secret Key</strong> (<span className="font-mono">sb_secret_…</span> /{' '}
                        <span className="font-mono">service_role</span>) yang disekat untuk pelayar demi keselamatan.
                      </p>
                      <p>
                        Buka <strong>Supabase Dashboard → Project Settings → API Keys</strong>, salin{' '}
                        <strong>Publishable Key</strong> (<span className="font-mono">sb_publishable_…</span>) atau{' '}
                        <strong>anon public key</strong>, dan gantikan nilai tersebut di panel <strong>Secrets</strong>.
                      </p>
                      <p className="text-[11px] text-rose-800 dark:text-rose-200/90">
                        Tip keselamatan: Padam atau jana semula (<em>rotate</em>) Secret Key lama itu di Supabase selepas ditukar, kemudian muat semula halaman ini.
                      </p>
                    </div>
                  </div>
                </div>
              ) : !supabaseReady ? (
                <div
                  role="status"
                  className="p-4 rounded-xl bg-amber-50/90 dark:bg-amber-950/45 border border-amber-200 dark:border-amber-800/80 text-xs text-amber-950 dark:text-amber-100 space-y-2.5"
                >
                  <div className="flex items-start gap-2.5">
                    <Database className="w-4 h-4 text-amber-700 dark:text-amber-400 mt-0.5 shrink-0" aria-hidden="true" />
                    <div className="space-y-1.5 leading-relaxed">
                      <p className="font-semibold">Sambungan Supabase Menunggu Tetapan</p>
                      <p>
                        Tambah pemboleh ubah berikut melalui panel <strong>Secrets</strong> aplikasi anda:
                      </p>
                      <div className="font-mono text-[11px] bg-white/75 dark:bg-slate-900/65 border border-amber-200/80 dark:border-amber-800/70 rounded-lg px-3 py-2 space-y-0.5">
                        <p>VITE_SUPABASE_URL</p>
                        <p>VITE_SUPABASE_ANON_KEY</p>
                      </div>
                      <p className="text-[11px] text-amber-900/90 dark:text-amber-200/90">
                        Kemudian jalankan skrip <span className="font-mono">supabase/schema.sql</span> di <strong>SQL Editor</strong> Supabase anda dan aktifkan Google OAuth atau Email OTP.
                      </p>
                      {currentOrigin && (
                        <button
                          type="button"
                          onClick={() => handleCopyText(currentOrigin)}
                          className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/90 dark:bg-slate-900/70 border border-amber-300 dark:border-amber-700 text-[11px] font-mono text-amber-950 dark:text-amber-100 hover:bg-white transition-colors"
                        >
                          {copiedUrl ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                              Redirect URL disalin
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" aria-hidden="true" />
                              Salin Redirect URL
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="p-3.5 rounded-lg bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800/70 flex items-start gap-2.5">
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

                  {/* Interactive Method Switcher: Google DELIMa vs Kod E-mel OTP */}
                  <div
                    role="tablist"
                    aria-label="Kaedah log masuk DELIMa"
                    className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100/85 dark:bg-slate-900/65 border border-slate-200/80 dark:border-slate-700/70"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={authTab === 'google'}
                      onClick={() => {
                        setAuthTab('google');
                        setLocalHintError(null);
                        onClearError();
                      }}
                      className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        authTab === 'google'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      Google DELIMa
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={authTab === 'otp'}
                      onClick={() => {
                        setAuthTab('otp');
                        setLocalHintError(null);
                        onClearError();
                      }}
                      className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        authTab === 'otp'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      Kod E-mel (OTP)
                    </button>
                  </div>

                  {(errorDetail || localHintError) && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-lg bg-rose-50/95 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 space-y-1.5"
                    >
                      <div className="flex items-start gap-2">
                        <AlertCircle
                          className="w-4 h-4 text-rose-600 dark:text-rose-400 mt-0.5 shrink-0"
                          aria-hidden="true"
                        />
                        <div className="space-y-1 min-w-0 flex-1">
                          <p className="font-semibold text-rose-900 dark:text-rose-100">
                            {localHintError ? 'E-mel Tidak Dibenarkan' : errorDetail?.title}
                          </p>
                          <p className="leading-relaxed break-words">
                            {localHintError ?? errorDetail?.message}
                          </p>
                          {!localHintError && errorDetail?.hint && (
                            <p className="text-[11px] text-rose-700/95 dark:text-rose-300/95 leading-relaxed pt-0.5">
                              {errorDetail.hint}
                            </p>
                          )}
                          {!localHintError && errorDetail?.redirectOrigin && (
                            <button
                              type="button"
                              onClick={() => handleCopyText(errorDetail.redirectOrigin!)}
                              className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/90 dark:bg-rose-900/50 border border-rose-300 dark:border-rose-700 text-[11px] font-mono text-rose-900 dark:text-rose-100 hover:bg-white transition-colors"
                            >
                              {copiedUrl ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                                  URL disalin
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" aria-hidden="true" />
                                  Salin Redirect URL
                                </>
                              )}
                            </button>
                          )}
                          {!localHintError && errorDetail?.code && (
                            <p className="text-[10px] font-mono text-rose-600/80 dark:text-rose-400/80 pt-0.5">
                              Kod ralat: {errorDetail.code}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {authTab === 'google' ? (
                    <div className="space-y-3">
                      <motion.button
                        type="button"
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.99 }}
                        onClick={() => onGoogleSignIn('delima')}
                        disabled={loading}
                        className="w-full min-h-[48px] inline-flex items-center justify-center gap-3 px-5 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg shadow-sm shadow-blue-700/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                      >
                        <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>
                          {loading && loadingMode === 'delima'
                            ? 'Mengalihkan ke Google DELIMa...'
                            : 'Log Masuk Google (DELIMa)'}
                        </span>
                      </motion.button>

                      <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
                        Contoh ID DELIMa:{' '}
                        <span className="font-mono text-slate-700 dark:text-slate-300">
                          g-12345678@{DELIMA_DOMAIN}
                        </span>
                      </p>

                      {isInIframe && currentHref && (
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 text-center space-y-1 pt-1">
                          <p>
                            Jika Google menyekat log masuk di dalam pratonton, gunakan tab{' '}
                            <button
                              type="button"
                              onClick={() => setAuthTab('otp')}
                              className="font-semibold text-blue-700 dark:text-blue-400 underline underline-offset-2"
                            >
                              Kod E-mel (OTP)
                            </button>{' '}
                            atau{' '}
                            <a
                              href={currentHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 font-semibold text-blue-700 dark:text-blue-400 underline underline-offset-2"
                            >
                              buka tab baharu
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </a>
                            .
                          </p>
                        </div>
                      )}
                    </div>
                  ) : otpSentTo ? (
                    <form onSubmit={handleVerifyOtpSubmit} className="space-y-3">
                      <div className="p-3 rounded-lg bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" aria-hidden="true" />
                        <p className="leading-relaxed">
                          Kod pengesahan & pautan log masuk telah dihantar ke{' '}
                          <span className="font-mono font-semibold">{otpSentTo}</span>.
                        </p>
                      </div>

                      <div>
                        <label
                          htmlFor="delima-otp-input"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                        >
                          Kod Pengesahan (6 digit)
                        </label>
                        <input
                          id="delima-otp-input"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={8}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value)}
                          placeholder="Contoh: 123456"
                          className="glass-control w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono tracking-widest text-center rounded-lg bg-white/90 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg shadow-sm shadow-blue-700/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                      >
                        {loading && loadingMode === 'otp-verify'
                          ? 'Mengesahkan kod...'
                          : 'Sahkan & Masuk Dashboard'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setOtpSentTo(null);
                          setOtpCode('');
                          setLocalHintError(null);
                          onClearError();
                        }}
                        className="w-full text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 py-1"
                      >
                        Tukar e-mel atau hantar semula kod
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleSendOtpSubmit} className="space-y-3">
                      <div>
                        <label
                          htmlFor="delima-email-input"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                        >
                          E-mel Rasmi DELIMa
                        </label>
                        <input
                          id="delima-email-input"
                          type="email"
                          autoComplete="email"
                          required
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          placeholder={`g-12345678@${DELIMA_DOMAIN}`}
                          className="glass-control w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg bg-white/90 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg shadow-sm shadow-blue-700/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                      >
                        <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>
                          {loading && loadingMode === 'otp-send'
                            ? 'Menghantar kod...'
                            : 'Hantar Kod ke E-mel DELIMa'}
                        </span>
                      </button>
                      <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
                        Sesuai jika pop-up Google disekat pada pelayar atau telefon.
                      </p>
                    </form>
                  )}
                </>
              )}

              <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-2.5">
                <div className="space-y-0.5">
                  <p>Peranan akses disahkan secara automatik:</p>
                  <p>Admin (Ketua Panitia) · Guru PSV (Editor) · Lihat Sahaja (Pentadbir)</p>
                </div>

                {supabaseReady && (
                  <button
                    type="button"
                    onClick={() => onGoogleSignIn('admin')}
                    disabled={loading}
                    className="glass-control w-full py-2 px-3 inline-flex items-center justify-center gap-2 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white bg-slate-100/80 dark:bg-slate-800/60 hover:bg-slate-200/80 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/70 rounded-lg transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {loading && loadingMode === 'admin'
                        ? 'Mengalihkan Admin Utama...'
                        : 'Akses Admin Utama (Pemilik Aplikasi Sahaja)'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </SpotlightCard>
        </motion.div>
      </main>

      <footer className="relative z-10 w-full max-w-6xl mx-auto px-6 py-5 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-200/70 dark:border-slate-700/60 flex flex-col sm:flex-row items-center justify-between gap-2">
        <span>Pengurusan Unit Seni Visual · PTE SMK Salaping, Kota Marudu</span>
        <span>Hanya akaun DELIMa (@{DELIMA_DOMAIN}) dilindungi RLS Supabase</span>
      </footer>
    </div>
  );
}
