import { useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  Layers,
  Lock,
  LogIn,
  Mail,
  Moon,
  Sun,
  User as UserIcon,
  UserPlus,
} from 'lucide-react';
import {
  supabaseConfigIssue,
  supabaseConfigStatus,
  type AuthErrorDetail,
} from '../lib/supabase';
import { isValidEmail, normalizeEmail } from '../types/panitia';
import { PREMIUM_EASE, SpotlightCard } from './MotionPrimitives';
import { SchoolBadge } from './SchoolBadge';
import { TechAiBackdrop } from './TechAiBackdrop';

export type AuthLoadingMode =
  | 'signin'
  | 'signup'
  | 'reset'
  | 'recovery'
  | 'google'
  | null;

interface LoginScreenProps {
  supabaseReady: boolean;
  loading: boolean;
  loadingMode: AuthLoadingMode;
  passwordRecoveryMode: boolean;
  errorDetail: AuthErrorDetail | null;
  darkMode: boolean;
  glassMode: boolean;
  onToggleDark: () => void;
  onToggleGlass: () => void;
  onPasswordSignIn: (email: string, password: string) => Promise<boolean>;
  onPasswordSignUp: (
    displayName: string,
    email: string,
    password: string
  ) => Promise<'signed-in' | 'confirm-email' | 'error'>;
  onPasswordResetRequest: (email: string) => Promise<boolean>;
  onUpdateRecoveryPassword: (newPassword: string) => Promise<boolean>;
  onCancelRecovery: () => void;
  onGoogleSignIn: () => void;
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
  passwordRecoveryMode,
  errorDetail,
  darkMode,
  glassMode,
  onToggleDark,
  onToggleGlass,
  onPasswordSignIn,
  onPasswordSignUp,
  onPasswordResetRequest,
  onUpdateRecoveryPassword,
  onCancelRecovery,
  onGoogleSignIn,
  onClearError,
}: LoginScreenProps) {
  const [authView, setAuthView] = useState<'signin' | 'signup' | 'forgot'>('signin');
  const [fullName, setFullName] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';

  const resetMessages = () => {
    setLocalError(null);
    setSuccessNotice(null);
    onClearError();
  };

  const switchView = (next: 'signin' | 'signup' | 'forgot') => {
    setAuthView(next);
    setPasswordInput('');
    setConfirmPasswordInput('');
    setShowPassword(false);
    resetMessages();
  };

  const handleCopyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Abaikan jika pelayar menyekat papan keratan
    }
  };

  const handleSignInSubmit = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();

    const cleanedEmail = normalizeEmail(emailInput);
    if (!isValidEmail(cleanedEmail)) {
      setLocalError('Sila masukkan alamat e-mel yang sah.');
      return;
    }
    if (!passwordInput) {
      setLocalError('Sila masukkan kata laluan anda.');
      return;
    }

    const ok = await onPasswordSignIn(cleanedEmail, passwordInput);
    if (ok) {
      setPasswordInput('');
    }
  };

  const handleSignUpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();

    const cleanedName = fullName.trim();
    const cleanedEmail = normalizeEmail(emailInput);

    if (cleanedName.length < 2) {
      setLocalError('Sila masukkan nama penuh anda (sekurang-kurangnya 2 aksara).');
      return;
    }
    if (!isValidEmail(cleanedEmail)) {
      setLocalError('Sila masukkan alamat e-mel yang sah (Gmail, Yahoo, Outlook, dll.).');
      return;
    }
    if (passwordInput.length < 8) {
      setLocalError('Kata laluan mestilah sekurang-kurangnya 8 aksara.');
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setLocalError('Pengesahan kata laluan tidak sepadan.');
      return;
    }

    const result = await onPasswordSignUp(cleanedName, cleanedEmail, passwordInput);
    if (result === 'signed-in') {
      setPasswordInput('');
      setConfirmPasswordInput('');
    } else if (result === 'confirm-email') {
      setPasswordInput('');
      setConfirmPasswordInput('');
      setAuthView('signin');
      setSuccessNotice(
        `Akaun berjaya didaftarkan! Sila buka peti masuk (atau folder Spam) bagi ${cleanedEmail} dan klik pautan pengesahan sebelum log masuk.`
      );
    }
  };

  const handleForgotSubmit = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();

    const cleanedEmail = normalizeEmail(emailInput);
    if (!isValidEmail(cleanedEmail)) {
      setLocalError('Sila masukkan alamat e-mel akaun anda yang sah.');
      return;
    }

    const ok = await onPasswordResetRequest(cleanedEmail);
    if (ok) {
      setSuccessNotice(
        `Jika e-mel ${cleanedEmail} berdaftar, pautan tetapan semula kata laluan telah dihantar ke peti masuk anda.`
      );
    }
  };

  const handleRecoverySubmit = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (passwordInput.length < 8) {
      setLocalError('Kata laluan baharu mestilah sekurang-kurangnya 8 aksara.');
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setLocalError('Pengesahan kata laluan tidak sepadan.');
      return;
    }

    const ok = await onUpdateRecoveryPassword(passwordInput);
    if (ok) {
      setPasswordInput('');
      setConfirmPasswordInput('');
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
                    {passwordRecoveryMode
                      ? 'Tetapkan Kata Laluan Baharu'
                      : authView === 'signup'
                        ? 'Daftar Akaun Baharu'
                        : authView === 'forgot'
                          ? 'Tetap Semula Kata Laluan'
                          : 'Log Masuk Portal'}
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
                        <strong>anon public key</strong>, dan gantikan nilai tersebut di panel <strong>Secrets / Environment Variables</strong>.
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
                        Tambah pemboleh ubah berikut melalui panel <strong>Secrets / Environment Variables</strong> (AI Studio, Vercel, atau Netlify):
                      </p>
                      <div className="font-mono text-[11px] bg-white/75 dark:bg-slate-900/65 border border-amber-200/80 dark:border-amber-800/70 rounded-lg px-3 py-2 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span>VITE_SUPABASE_URL</span>
                          <span
                            className={`font-sans text-[10px] font-semibold ${
                              supabaseConfigStatus.hasValidUrl
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {supabaseConfigStatus.hasValidUrl ? '✓ Dikesan' : 'Belum diisi'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span>VITE_SUPABASE_ANON_KEY</span>
                          <span
                            className={`font-sans text-[10px] font-semibold ${
                              supabaseConfigStatus.hasValidKey
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {supabaseConfigStatus.hasValidKey ? '✓ Dikesan' : 'Belum diisi'}
                          </span>
                        </div>
                      </div>
                      <p className="text-[11px] text-amber-900/90 dark:text-amber-200/90">
                        Turut mengesan automatik <span className="font-mono">VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY</span>, <span className="font-mono">NEXT_PUBLIC_SUPABASE_*</span> (Vercel), dan <span className="font-mono">SUPABASE_URL</span> / <span className="font-mono">SUPABASE_ANON_KEY</span> (Netlify). Selepas simpan, buat <strong>Redeploy (tanpa cache)</strong>.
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
                  {/* Mode switcher (Sign In / Sign Up) when not in recovery or forgot-password */}
                  {!passwordRecoveryMode && authView !== 'forgot' && (
                    <div
                      role="tablist"
                      aria-label="Mod log masuk"
                      className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100/85 dark:bg-slate-900/65 border border-slate-200/80 dark:border-slate-700/70"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={authView === 'signin'}
                        onClick={() => switchView('signin')}
                        className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          authView === 'signin'
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        Log Masuk
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={authView === 'signup'}
                        onClick={() => switchView('signup')}
                        className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          authView === 'signup'
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        Daftar Akaun
                      </button>
                    </div>
                  )}

                  {successNotice && (
                    <div
                      role="status"
                      className="p-3.5 rounded-lg bg-emerald-50/95 dark:bg-emerald-950/45 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2"
                    >
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0"
                        aria-hidden="true"
                      />
                      <p className="leading-relaxed">{successNotice}</p>
                    </div>
                  )}

                  {(errorDetail || localError) && (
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
                            {localError ? 'Semak Maklumat Anda' : errorDetail?.title}
                          </p>
                          <p className="leading-relaxed break-words">
                            {localError ?? errorDetail?.message}
                          </p>
                          {!localError && errorDetail?.hint && (
                            <p className="text-[11px] text-rose-700/95 dark:text-rose-300/95 leading-relaxed pt-0.5">
                              {errorDetail.hint}
                            </p>
                          )}
                          {!localError && errorDetail?.redirectOrigin && (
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
                        </div>
                      </div>
                    </div>
                  )}

                  {passwordRecoveryMode ? (
                    <form onSubmit={handleRecoverySubmit} className="space-y-3.5">
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        Masukkan kata laluan baharu untuk akaun anda (minimum 8 aksara).
                      </p>

                      <div>
                        <label
                          htmlFor="recovery-password"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                        >
                          Kata Laluan Baharu
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                          <input
                            id="recovery-password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            required
                            minLength={8}
                            value={passwordInput}
                            onChange={(e) => setPasswordInput(e.target.value)}
                            placeholder="Sekurang-kurangnya 8 aksara"
                            className="glass-control w-full min-h-[44px] pl-9 pr-10 py-2.5 text-sm rounded-lg bg-white/90 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((s) => !s)}
                            aria-label={showPassword ? 'Sembunyikan kata laluan' : 'Tunjuk kata laluan'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="recovery-password-confirm"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                        >
                          Sahkan Kata Laluan Baharu
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                          <input
                            id="recovery-password-confirm"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            required
                            minLength={8}
                            value={confirmPasswordInput}
                            onChange={(e) => setConfirmPasswordInput(e.target.value)}
                            placeholder="Ulang kata laluan baharu"
                            className="glass-control w-full min-h-[44px] pl-9 pr-3.5 py-2.5 text-sm rounded-lg bg-white/90 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                      </div>

                      <motion.button
                        type="submit"
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.99 }}
                        disabled={loading}
                        className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg shadow-sm shadow-blue-700/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                      >
                        <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>
                          {loading && loadingMode === 'recovery'
                            ? 'Menyimpan kata laluan...'
                            : 'Simpan & Masuk Dashboard'}
                        </span>
                      </motion.button>

                      <button
                        type="button"
                        onClick={onCancelRecovery}
                        className="w-full text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 py-1"
                      >
                        Batal
                      </button>
                    </form>
                  ) : authView === 'forgot' ? (
                    <form onSubmit={handleForgotSubmit} className="space-y-3.5">
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        Masukkan alamat e-mel yang anda gunakan untuk mendaftar. Kami akan menghantar pautan tetapan semula kata laluan.
                      </p>

                      <div>
                        <label
                          htmlFor="forgot-email"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                        >
                          Alamat E-mel
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                          <input
                            id="forgot-email"
                            type="email"
                            autoComplete="email"
                            required
                            value={emailInput}
                            onChange={(e) => setEmailInput(e.target.value)}
                            placeholder="nama@gmail.com"
                            className="glass-control w-full min-h-[44px] pl-9 pr-3.5 py-2.5 text-sm rounded-lg bg-white/90 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                      </div>

                      <motion.button
                        type="submit"
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.99 }}
                        disabled={loading}
                        className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg shadow-sm shadow-blue-700/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                      >
                        <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>
                          {loading && loadingMode === 'reset'
                            ? 'Menghantar pautan...'
                            : 'Hantar Pautan Tetap Semula'}
                        </span>
                      </motion.button>

                      <button
                        type="button"
                        onClick={() => switchView('signin')}
                        className="w-full inline-flex items-center justify-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 py-1"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Kembali ke Log Masuk</span>
                      </button>
                    </form>
                  ) : authView === 'signup' ? (
                    <form onSubmit={handleSignUpSubmit} className="space-y-3">
                      <div>
                        <label
                          htmlFor="signup-name"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                        >
                          Nama Penuh
                        </label>
                        <div className="relative">
                          <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                          <input
                            id="signup-name"
                            type="text"
                            autoComplete="name"
                            required
                            maxLength={120}
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Contoh: Cikgu Norazlina"
                            className="glass-control w-full min-h-[44px] pl-9 pr-3.5 py-2.5 text-sm rounded-lg bg-white/90 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="signup-email"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                        >
                          Alamat E-mel (Sebarang e-mel)
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                          <input
                            id="signup-email"
                            type="email"
                            autoComplete="email"
                            required
                            value={emailInput}
                            onChange={(e) => setEmailInput(e.target.value)}
                            placeholder="nama@gmail.com"
                            className="glass-control w-full min-h-[44px] pl-9 pr-3.5 py-2.5 text-sm rounded-lg bg-white/90 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="signup-password"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                        >
                          Kata Laluan
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                          <input
                            id="signup-password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            required
                            minLength={8}
                            value={passwordInput}
                            onChange={(e) => setPasswordInput(e.target.value)}
                            placeholder="Minimum 8 aksara"
                            className="glass-control w-full min-h-[44px] pl-9 pr-10 py-2.5 text-sm rounded-lg bg-white/90 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((s) => !s)}
                            aria-label={showPassword ? 'Sembunyikan kata laluan' : 'Tunjuk kata laluan'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="signup-password-confirm"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                        >
                          Sahkan Kata Laluan
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                          <input
                            id="signup-password-confirm"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            required
                            minLength={8}
                            value={confirmPasswordInput}
                            onChange={(e) => setConfirmPasswordInput(e.target.value)}
                            placeholder="Ulang kata laluan"
                            className="glass-control w-full min-h-[44px] pl-9 pr-3.5 py-2.5 text-sm rounded-lg bg-white/90 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                      </div>

                      <motion.button
                        type="submit"
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.99 }}
                        disabled={loading}
                        className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg shadow-sm shadow-blue-700/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                      >
                        <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>
                          {loading && loadingMode === 'signup'
                            ? 'Mendaftarkan akaun...'
                            : 'Daftar & Masuk'}
                        </span>
                      </motion.button>
                    </form>
                  ) : (
                    <form onSubmit={handleSignInSubmit} className="space-y-3.5">
                      <div>
                        <label
                          htmlFor="signin-email"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                        >
                          Alamat E-mel
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                          <input
                            id="signin-email"
                            type="email"
                            autoComplete="email"
                            required
                            value={emailInput}
                            onChange={(e) => setEmailInput(e.target.value)}
                            placeholder="nama@gmail.com"
                            className="glass-control w-full min-h-[44px] pl-9 pr-3.5 py-2.5 text-sm rounded-lg bg-white/90 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label
                            htmlFor="signin-password"
                            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                          >
                            Kata Laluan
                          </label>
                          <button
                            type="button"
                            onClick={() => switchView('forgot')}
                            className="text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:underline underline-offset-2"
                          >
                            Lupa kata laluan?
                          </button>
                        </div>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                          <input
                            id="signin-password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="current-password"
                            required
                            value={passwordInput}
                            onChange={(e) => setPasswordInput(e.target.value)}
                            placeholder="Masukkan kata laluan"
                            className="glass-control w-full min-h-[44px] pl-9 pr-10 py-2.5 text-sm rounded-lg bg-white/90 dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((s) => !s)}
                            aria-label={showPassword ? 'Sembunyikan kata laluan' : 'Tunjuk kata laluan'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <motion.button
                        type="submit"
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.99 }}
                        disabled={loading}
                        className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg shadow-sm shadow-blue-700/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                      >
                        <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>
                          {loading && loadingMode === 'signin'
                            ? 'Mengesahkan...'
                            : 'Log Masuk'}
                        </span>
                      </motion.button>
                    </form>
                  )}

                  {!passwordRecoveryMode && authView !== 'forgot' && (
                    <div className="space-y-2.5 pt-1">
                      <div className="relative flex items-center">
                        <div className="flex-1 border-t border-slate-200/80 dark:border-slate-700/70" />
                        <span className="px-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                          atau
                        </span>
                        <div className="flex-1 border-t border-slate-200/80 dark:border-slate-700/70" />
                      </div>

                      <button
                        type="button"
                        onClick={onGoogleSignIn}
                        disabled={loading}
                        className="glass-control w-full min-h-[42px] py-2 px-3 inline-flex items-center justify-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white bg-white/80 dark:bg-slate-800/60 hover:bg-slate-100/90 dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-700/70 rounded-lg transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                      >
                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="#4285F4"
                            d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.28 14.29A7.19 7.19 0 0 1 4.9 12c0-.79.14-1.57.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1Z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1C6.23 6.87 8.88 4.76 12 4.76Z"
                          />
                        </svg>
                        <span>
                          {loading && loadingMode === 'google'
                            ? 'Mengalihkan ke Google...'
                            : 'Teruskan dengan Google (Pilihan)'}
                        </span>
                      </button>
                    </div>
                  )}
                </>
              )}

              <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5">
                <p>Guna mana-mana alamat e-mel (Gmail, Yahoo, Outlook, dll.).</p>
                <p>Admin (Ketua Panitia) · Guru PSV (Editor) · Lihat Sahaja</p>
              </div>
            </div>
          </SpotlightCard>
        </motion.div>
      </main>

      <footer className="relative z-10 w-full max-w-6xl mx-auto px-6 py-5 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-200/70 dark:border-slate-700/60 flex flex-col sm:flex-row items-center justify-between gap-2">
        <span>Pengurusan Unit Seni Visual · PTE SMK Salaping, Kota Marudu</span>
        <span>Dilindungi pengesahan & polisi keselamatan Supabase</span>
      </footer>
    </div>
  );
}
