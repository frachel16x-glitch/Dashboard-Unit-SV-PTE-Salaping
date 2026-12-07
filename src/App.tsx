import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import type { Session } from '@supabase/supabase-js';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  BookMarked,
  BookOpen,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  GraduationCap,
  Layers,
  LayoutDashboard,
  LogOut,
  Moon,
  Network,
  PauseCircle,
  RotateCcw,
  Search,
  Settings2,
  ShieldCheck,
  Sun,
  Target,
  Upload,
  Users,
  Wallet,
} from 'lucide-react';
import { AnalisisMarkahView } from './components/AnalisisMarkahView';
import { CartaOrganisasiView } from './components/CartaOrganisasiView';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal';
import { CsvImportModal } from './components/CsvImportModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GenericDataTable } from './components/GenericDataTable';
import { GenericFormModal } from './components/GenericFormModal';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { KewanganSummaryAndChart } from './components/KewanganSummaryAndChart';
import { LoginScreen, type AuthLoadingMode } from './components/LoginScreen';
import { PREMIUM_EASE } from './components/MotionPrimitives';
import { PelanStrategikView } from './components/PelanStrategikView';
import { PengurusanView } from './components/PengurusanView';
import { RingkasanView } from './components/RingkasanView';
import { RptView } from './components/RptView';
import { SchoolBadge } from './components/SchoolBadge';
import { SukatanPelajaranView } from './components/SukatanPelajaranView';
import { TakwimView } from './components/TakwimView';
import { TechAiBackdrop } from './components/TechAiBackdrop';
import {
  ACADEMIC_YEARS,
  CURRENT_ACADEMIC_YEAR,
  formatDateMY,
  formatRM,
  GURU_CONFIG,
  KEWANGAN_CONFIG,
  MURID_CONFIG,
  PROGRAM_CONFIG,
  type ModuleConfig,
} from './config/modules';
import {
  formatSupabaseAuthError,
  isSupabaseConfigured,
  mapSupabaseUser,
  supabase,
  type AuthErrorDetail,
} from './lib/supabase';
import {
  batchImportMurid,
  createRecord,
  deleteRecord,
  ensureUserProfile,
  fetchAktivitiLogList,
  fetchAllProfiles,
  fetchGuruList,
  fetchKewanganList,
  fetchMuridList,
  fetchProgramList,
  updateRecord,
} from './services/panitiaService';
import {
  batchCreateUnitRecords,
  createUnitRecord,
  deleteUnitRecord,
  fetchUnitManagementBundle,
  syncLocalUnitRecordsToSupabase,
  updateUnitRecord,
  type UnitManagementBundle,
} from './services/pengurusanUnitService';
import {
  isBootstrapAdminEmail,
  isCemerlangStpm,
  isLulusPenuhStpm,
  isValidEmail,
  normalizeEmail,
  sanitizeHttpUrl,
  SCHOOL_CODE,
  type AktivitiLogRecord,
  type DomainCollectionName,
  type GredSTPM,
  type GuruRecord,
  type KewanganRecord,
  type ModuleId,
  type MuridRecord,
  type PenggalSTPM,
  type PortalUser,
  type ProgramRecord,
  type UnitRecordKind,
  type UserProfile,
  type UserRole,
} from './types/panitia';

type NavGroup = 'Utama' | 'Kurikulum & Perancangan' | 'Organisasi & Operasi' | 'Sistem';

const NAV_GROUPS: NavGroup[] = [
  'Utama',
  'Kurikulum & Perancangan',
  'Organisasi & Operasi',
  'Sistem',
];

const NAV_ITEMS: { id: ModuleId; label: string; icon: typeof LayoutDashboard; group: NavGroup }[] = [
  { id: 'ringkasan', label: 'Ringkasan', icon: LayoutDashboard, group: 'Utama' },
  { id: 'murid', label: 'Pelajar', icon: GraduationCap, group: 'Utama' },
  { id: 'analisis', label: 'Analisis Markah', icon: BarChart3, group: 'Utama' },
  { id: 'takwim', label: 'Takwim', icon: CalendarDays, group: 'Kurikulum & Perancangan' },
  { id: 'rpt', label: 'RPT', icon: BookMarked, group: 'Kurikulum & Perancangan' },
  { id: 'sukatan', label: 'Sukatan Pelajaran', icon: BookOpen, group: 'Kurikulum & Perancangan' },
  { id: 'strategik', label: 'Pelan Strategik', icon: Target, group: 'Kurikulum & Perancangan' },
  { id: 'carta', label: 'Carta Organisasi', icon: Network, group: 'Organisasi & Operasi' },
  { id: 'guru', label: 'Guru', icon: Users, group: 'Organisasi & Operasi' },
  { id: 'program', label: 'Program', icon: CalendarClock, group: 'Organisasi & Operasi' },
  { id: 'kewangan', label: 'Kewangan', icon: Wallet, group: 'Organisasi & Operasi' },
  { id: 'pengguna', label: 'Tetapan & Data', icon: Settings2, group: 'Sistem' },
];

const EMPTY_UNIT_BUNDLE: UnitManagementBundle = {
  storageMode: 'supabase',
  hasPendingLocalRows: false,
  localRowCount: 0,
  takwim: [],
  rpt: [],
  sukatan: [],
  sukatanDokumen: [],
  carta: [],
  strategik: [],
  swot: [],
};

const ROLE_DISPLAY: Record<UserRole, string> = {
  admin: 'Admin (Ketua Unit)',
  guru: 'Guru Akademik T6',
  lihat: 'Lihat Sahaja',
};

function getStpmGradeToneClass(gred: GredSTPM): string {
  if (gred === 'A' || gred === 'A-') return 'text-fuchsia-700 dark:text-fuchsia-400';
  if (gred === 'B+' || gred === 'B' || gred === 'B-') return 'text-blue-700 dark:text-blue-400';
  if (gred === 'C+' || gred === 'C') return 'text-emerald-700 dark:text-emerald-400';
  if (gred === 'C-' || gred === 'D+' || gred === 'D') return 'text-amber-700 dark:text-amber-400';
  if (gred === 'F') return 'text-rose-700 dark:text-rose-400';
  return 'text-slate-400 dark:text-slate-500';
}

function DashboardApp() {
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<PortalUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authLoadingMode, setAuthLoadingMode] = useState<AuthLoadingMode>(null);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false);
  const [authError, setAuthError] = useState<AuthErrorDetail | null>(null);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  const [activeModule, setActiveModule] = useState<ModuleId>('ringkasan');
  const [selectedYear, setSelectedYear] = useState<number | 'all'>(CURRENT_ACADEMIC_YEAR);
  const [selectedPenggal, setSelectedPenggal] = useState<'all' | PenggalSTPM>('all');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('panitia-psv-theme') === 'dark';
  });
  const [glassMode, setGlassMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = localStorage.getItem('panitia-psv-glass');
    return saved === null ? true : saved === 'on';
  });

  // Firestore Live Collections
  const [muridList, setMuridList] = useState<MuridRecord[]>([]);
  const [guruList, setGuruList] = useState<GuruRecord[]>([]);
  const [programList, setProgramList] = useState<ProgramRecord[]>([]);
  const [kewanganList, setKewanganList] = useState<KewanganRecord[]>([]);
  const [logsList, setLogsList] = useState<AktivitiLogRecord[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [unitBundle, setUnitBundle] = useState<UnitManagementBundle>(EMPTY_UNIT_BUNDLE);
  const [dataLoading, setDataLoading] = useState(true);

  // Modals State
  const [formState, setFormState] = useState<{
    open: boolean;
    module: DomainCollectionName;
    editingItem: Record<string, unknown> | null;
  }>({ open: false, module: 'murid', editingItem: null });
  const [formSaving, setFormSaving] = useState(false);

  const [deleteState, setDeleteState] = useState<{
    open: boolean;
    module: DomainCollectionName;
    id: string;
    label: string;
  } | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMsg(message);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  // Throw async Firestore errors to ErrorBoundary
  if (asyncError) {
    throw asyncError;
  }

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('panitia-psv-theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('panitia-psv-theme', 'light');
    }
  }, [darkMode]);

  // Sync glassy (glassmorphism) mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (glassMode) {
      root.classList.add('glass-mode');
      localStorage.setItem('panitia-psv-glass', 'on');
    } else {
      root.classList.remove('glass-mode');
      localStorage.setItem('panitia-psv-glass', 'off');
    }
  }, [glassMode]);

  // Keyboard shortcut Ctrl+K / Cmd+K for Global Search
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (currentUser) setSearchModalOpen(true);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [currentUser]);

  // Supabase Auth & User Profile Sync
  useEffect(() => {
    if (!supabase || !isSupabaseConfigured) {
      setCurrentUser(null);
      setUserProfile(null);
      setAuthReady(true);
      setDataLoading(false);
      return;
    }

    let cancelled = false;
    const client = supabase;

    const handleSession = async (session: Session | null) => {
      if (cancelled) return;

      if (!session?.user) {
        setCurrentUser(null);
        setUserProfile(null);
        setAuthReady(true);
        setDataLoading(false);
        return;
      }

      const mapped = mapSupabaseUser(session.user);

      // Sahkan e-mel akaun sebelum membenarkan akses data
      if (!mapped.emailVerified) {
        setCurrentUser(null);
        setUserProfile(null);
        setAuthReady(true);
        setDataLoading(false);
        setAuthError({
          title: 'E-mel Akaun Belum Disahkan',
          message: `Akaun "${mapped.email || 'tidak diketahui'}" belum disahkan.`,
          hint: 'Sila buka peti masuk (atau folder Spam) e-mel anda dan klik pautan pengesahan terlebih dahulu.',
          code: 'policy/email-unverified',
        });
        await client.auth.signOut().catch(() => undefined);
        return;
      }

      if (!isValidEmail(mapped.email)) {
        setCurrentUser(null);
        setUserProfile(null);
        setAuthReady(true);
        setDataLoading(false);
        setAuthError({
          title: 'Alamat E-mel Tidak Sah',
          message: 'Akaun ini tidak mempunyai alamat e-mel yang sah.',
          code: 'policy/invalid-email',
        });
        await client.auth.signOut().catch(() => undefined);
        return;
      }

      setAuthError(null);
      setCurrentUser(mapped);

      try {
        const profile = await ensureUserProfile(mapped);
        if (!cancelled) {
          setUserProfile(profile);
          setAuthReady(true);
        }
      } catch (err) {
        if (!cancelled) {
          setAsyncError(err instanceof Error ? err : new Error(String(err)));
          setAuthReady(true);
        }
      }
    };

    void client.auth
      .getSession()
      .then(({ data, error }) => {
        if (error) {
          if (!cancelled) {
            setAuthError(formatSupabaseAuthError(error));
            setAuthReady(true);
            setDataLoading(false);
          }
          return;
        }
        return handleSession(data.session);
      })
      .catch((err) => {
        if (!cancelled) {
          setAuthError(formatSupabaseAuthError(err));
          setAuthReady(true);
          setDataLoading(false);
        }
      });

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryMode(true);
        setAuthError(null);
        setAuthReady(true);
        return;
      }
      void handleSession(session);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  const effectiveRole: UserRole = useMemo(() => {
    if (
      isBootstrapAdminEmail(currentUser?.email) &&
      currentUser?.emailVerified &&
      (!userProfile || userProfile.role === 'admin')
    ) {
      return 'admin';
    }
    return userProfile?.role ?? 'lihat';
  }, [currentUser, userProfile]);

  const refreshAllData = useCallback(
    async (silent = false) => {
      if (!supabase || !currentUser || !userProfile) return;
      if (!silent) setDataLoading(true);
      try {
        const [murid, guru, program, kewangan, logs, unitData] = await Promise.all([
          fetchMuridList(),
          fetchGuruList(),
          fetchProgramList(),
          fetchKewanganList(),
          fetchAktivitiLogList(),
          fetchUnitManagementBundle().catch(() => EMPTY_UNIT_BUNDLE),
        ]);
        setMuridList(murid);
        setGuruList(guru);
        setProgramList(program);
        setKewanganList(kewangan);
        setLogsList(logs);
        setUnitBundle(unitData);

        if (effectiveRole === 'admin') {
          const profiles = await fetchAllProfiles();
          setUsersList(profiles);
        } else {
          setUsersList([]);
        }
      } catch (err) {
        setAsyncError(err instanceof Error ? err : new Error(String(err)));
      } finally {
        setDataLoading(false);
      }
    },
    [currentUser, userProfile, effectiveRole]
  );

  const refreshUnitBundle = useCallback(async () => {
    try {
      const bundle = await fetchUnitManagementBundle();
      setUnitBundle(bundle);
    } catch {
      // Abaikan ralat sementara
    }
  }, []);

  // Muat data awal + langganan Supabase Realtime (hanya selepas auth & profil disahkan)
  useEffect(() => {
    if (!authReady || !currentUser || !userProfile || !supabase) {
      return;
    }

    const client = supabase;
    void refreshAllData(false);

    const channel = client
      .channel(`panitia-psv-${SCHOOL_CODE}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'murid' },
        () => {
          void fetchMuridList().then(setMuridList).catch(() => undefined);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'guru' },
        () => {
          void fetchGuruList().then(setGuruList).catch(() => undefined);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'program' },
        () => {
          void fetchProgramList().then(setProgramList).catch(() => undefined);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'kewangan' },
        () => {
          void fetchKewanganList().then(setKewanganList).catch(() => undefined);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'aktiviti_log' },
        () => {
          void fetchAktivitiLogList().then(setLogsList).catch(() => undefined);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'rekod_pengurusan' },
        () => {
          void refreshUnitBundle();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles' },
        () => {
          void ensureUserProfile(currentUser).then(setUserProfile).catch(() => undefined);
          if (effectiveRole === 'admin') {
            void fetchAllProfiles().then(setUsersList).catch(() => undefined);
          }
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [authReady, currentUser, userProfile, effectiveRole, refreshAllData, refreshUnitBundle]);

  // Year & Penggal STPM filtered lists
  const filteredMurid = useMemo(
    () =>
      muridList.filter((m) => {
        if (selectedYear !== 'all' && m.tahunAkademik !== selectedYear) return false;
        if (selectedPenggal !== 'all' && m.penggal !== selectedPenggal) return false;
        return true;
      }),
    [muridList, selectedYear, selectedPenggal]
  );

  const filteredGuru = useMemo(
    () =>
      selectedYear === 'all'
        ? guruList
        : guruList.filter((g) => g.tahunAkademik === selectedYear),
    [guruList, selectedYear]
  );

  const filteredProgram = useMemo(
    () =>
      programList.filter((p) => {
        if (selectedYear !== 'all' && p.tahunAkademik !== selectedYear) return false;
        if (
          selectedPenggal !== 'all' &&
          p.penggal !== 'Sepanjang Tahun' &&
          p.penggal !== `Penggal ${selectedPenggal}`
        ) {
          return false;
        }
        return true;
      }),
    [programList, selectedYear, selectedPenggal]
  );

  const filteredKewangan = useMemo(
    () =>
      kewanganList.filter((k) => {
        if (selectedYear !== 'all' && k.tahunAkademik !== selectedYear) return false;
        if (
          selectedPenggal !== 'all' &&
          k.penggal !== 'Sepanjang Tahun' &&
          k.penggal !== `Penggal ${selectedPenggal}`
        ) {
          return false;
        }
        return true;
      }),
    [kewanganList, selectedYear, selectedPenggal]
  );

  const muridSummary = useMemo(() => {
    const graded = filteredMurid.filter((m) => m.gredSTPM !== 'TH');
    const gpmp =
      graded.length > 0
        ? graded.reduce((acc, m) => acc + (Number(m.ngmp) || 0), 0) / graded.length
        : null;
    const lulusPenuh = graded.filter((m) => isLulusPenuhStpm(m.gredSTPM)).length;
    const cemerlang = graded.filter((m) => isCemerlangStpm(m.gredSTPM)).length;
    const pbsSiap = filteredMurid.filter(
      (m) => m.statusPBS === 'Selesai' || m.statusPBS === 'Disahkan'
    ).length;
    return {
      total: filteredMurid.length,
      dinilai: graded.length,
      gpmp,
      lulusPct: graded.length > 0 ? Math.round((lulusPenuh / graded.length) * 100) : 0,
      cemerlang,
      pbsSiap,
    };
  }, [filteredMurid]);

  const hasSampleData = useMemo(
    () =>
      muridList.some((m) => m.isSample) ||
      guruList.some((g) => g.isSample) ||
      programList.some((p) => p.isSample) ||
      kewanganList.some((k) => k.isSample),
    [muridList, guruList, programList, kewanganList]
  );

  const filteredTakwim = useMemo(
    () =>
      unitBundle.takwim.filter((t) => {
        if (selectedYear !== 'all' && t.tahunAkademik !== selectedYear) return false;
        if (
          selectedPenggal !== 'all' &&
          t.penggal !== 'Sepanjang Tahun' &&
          t.penggal !== `Penggal ${selectedPenggal}`
        ) {
          return false;
        }
        return true;
      }),
    [unitBundle.takwim, selectedYear, selectedPenggal]
  );

  const filteredRpt = useMemo(
    () =>
      unitBundle.rpt.filter((r) => {
        if (selectedYear !== 'all' && r.tahunAkademik !== selectedYear) return false;
        if (selectedPenggal !== 'all' && r.penggal !== selectedPenggal) return false;
        return true;
      }),
    [unitBundle.rpt, selectedYear, selectedPenggal]
  );

  const filteredSukatan = useMemo(
    () =>
      unitBundle.sukatan.filter((s) => {
        if (selectedYear !== 'all' && s.tahunAkademik !== selectedYear) return false;
        if (selectedPenggal !== 'all' && s.penggal !== selectedPenggal) return false;
        return true;
      }),
    [unitBundle.sukatan, selectedYear, selectedPenggal]
  );

  const filteredSukatanDokumen = useMemo(
    () =>
      selectedYear === 'all'
        ? unitBundle.sukatanDokumen
        : unitBundle.sukatanDokumen.filter((d) => d.tahunAkademik === selectedYear),
    [unitBundle.sukatanDokumen, selectedYear]
  );

  const filteredCarta = useMemo(
    () =>
      selectedYear === 'all'
        ? unitBundle.carta
        : unitBundle.carta.filter((c) => c.tahunAkademik === selectedYear),
    [unitBundle.carta, selectedYear]
  );

  const filteredStrategik = useMemo(
    () =>
      selectedYear === 'all'
        ? unitBundle.strategik
        : unitBundle.strategik.filter((s) => s.tahunAkademik === selectedYear),
    [unitBundle.strategik, selectedYear]
  );

  const filteredSwot = useMemo(
    () =>
      selectedYear === 'all'
        ? unitBundle.swot
        : unitBundle.swot.filter((s) => s.tahunAkademik === selectedYear),
    [unitBundle.swot, selectedYear]
  );

  const defaultAcademicYear =
    selectedYear === 'all' ? CURRENT_ACADEMIC_YEAR : selectedYear;
  const defaultPenggal: PenggalSTPM = selectedPenggal === 'all' ? 1 : selectedPenggal;
  const academicYearLabel =
    selectedYear === 'all' ? 'Semua Tahun' : String(selectedYear);
  const penggalLabel =
    selectedPenggal === 'all' ? 'Semua Penggal' : `Penggal ${selectedPenggal}`;
  const printScopeLabel =
    selectedPenggal === 'all' ? academicYearLabel : `${academicYearLabel} · ${penggalLabel}`;

  const handleCreateUnit = useCallback(
    async (jenis: UnitRecordKind, data: Record<string, unknown>, successMsg: string) => {
      if (!currentUser) return;
      try {
        await createUnitRecord(jenis, data, currentUser, defaultAcademicYear, unitBundle.storageMode);
        await refreshUnitBundle();
        showToast(successMsg);
      } catch (err) {
        setAsyncError(err instanceof Error ? err : new Error(String(err)));
      }
    },
    [currentUser, defaultAcademicYear, unitBundle.storageMode, refreshUnitBundle, showToast]
  );

  const handleUpdateUnit = useCallback(
    async (
      jenis: UnitRecordKind,
      id: string,
      data: Record<string, unknown>,
      successMsg: string
    ) => {
      if (!currentUser) return;
      try {
        await updateUnitRecord(
          jenis,
          id,
          data,
          currentUser,
          defaultAcademicYear,
          unitBundle.storageMode
        );
        await refreshUnitBundle();
        showToast(successMsg);
      } catch (err) {
        setAsyncError(err instanceof Error ? err : new Error(String(err)));
      }
    },
    [currentUser, defaultAcademicYear, unitBundle.storageMode, refreshUnitBundle, showToast]
  );

  const handleDeleteUnit = useCallback(
    async (jenis: UnitRecordKind, id: string, label: string, successMsg: string) => {
      if (!currentUser) return;
      try {
        await deleteUnitRecord(jenis, id, label, currentUser, unitBundle.storageMode);
        await refreshUnitBundle();
        showToast(successMsg);
      } catch (err) {
        setAsyncError(err instanceof Error ? err : new Error(String(err)));
      }
    },
    [currentUser, unitBundle.storageMode, refreshUnitBundle, showToast]
  );

  const handleBatchUnit = useCallback(
    async (jenis: UnitRecordKind, rows: Record<string, unknown>[], label: string) => {
      if (!currentUser) return;
      try {
        const { count } = await batchCreateUnitRecords(
          jenis,
          rows,
          currentUser,
          defaultAcademicYear,
          unitBundle.storageMode
        );
        await refreshUnitBundle();
        showToast(`${count} rekod ${label} berjaya dimuatkan.`);
      } catch (err) {
        setAsyncError(err instanceof Error ? err : new Error(String(err)));
      }
    },
    [currentUser, defaultAcademicYear, unitBundle.storageMode, refreshUnitBundle, showToast]
  );

  const handleSyncLocalUnit = useCallback(async () => {
    if (!currentUser) return;
    try {
      const count = await syncLocalUnitRecordsToSupabase(currentUser);
      await refreshUnitBundle();
      showToast(`${count} rekod tempatan berjaya disegerak ke Supabase.`);
    } catch (err) {
      setAsyncError(err instanceof Error ? err : new Error(String(err)));
    }
  }, [currentUser, refreshUnitBundle, showToast]);

  const handlePasswordSignIn = async (rawEmail: string, password: string): Promise<boolean> => {
    if (!supabase) return false;
    const cleaned = normalizeEmail(rawEmail);
    if (!isValidEmail(cleaned)) {
      setAuthError({
        title: 'Alamat E-mel Tidak Sah',
        message: 'Sila masukkan alamat e-mel yang sah.',
        code: 'validation/invalid-email',
      });
      return false;
    }

    setAuthLoading(true);
    setAuthLoadingMode('signin');
    setAuthError(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: cleaned,
        password,
      });
      if (error) {
        setAuthError(formatSupabaseAuthError(error));
        return false;
      }
      return true;
    } catch (err) {
      setAuthError(formatSupabaseAuthError(err));
      return false;
    } finally {
      setAuthLoading(false);
      setAuthLoadingMode(null);
    }
  };

  const handlePasswordSignUp = async (
    displayName: string,
    rawEmail: string,
    password: string
  ): Promise<'signed-in' | 'confirm-email' | 'error'> => {
    if (!supabase) return 'error';
    const cleaned = normalizeEmail(rawEmail);
    const safeName = displayName.trim().slice(0, 120) || cleaned.split('@')[0] || 'Pengguna PSV';

    if (!isValidEmail(cleaned)) {
      setAuthError({
        title: 'Alamat E-mel Tidak Sah',
        message: 'Sila masukkan alamat e-mel yang sah.',
        code: 'validation/invalid-email',
      });
      return 'error';
    }
    if (password.length < 8) {
      setAuthError({
        title: 'Kata Laluan Terlalu Pendek',
        message: 'Kata laluan mestilah sekurang-kurangnya 8 aksara.',
        code: 'validation/weak-password',
      });
      return 'error';
    }

    setAuthLoading(true);
    setAuthLoadingMode('signup');
    setAuthError(null);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: cleaned,
        password,
        options: {
          emailRedirectTo: window.location.origin,
          data: {
            full_name: safeName,
            name: safeName,
          },
        },
      });
      if (error) {
        setAuthError(formatSupabaseAuthError(error));
        return 'error';
      }
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setAuthError({
          title: 'E-mel Sudah Berdaftar',
          message: 'Akaun untuk alamat e-mel ini telah wujud.',
          hint: 'Sila tukar ke tab "Log Masuk" atau klik "Lupa kata laluan?".',
          code: 'user_already_exists',
        });
        return 'error';
      }
      return data.session ? 'signed-in' : 'confirm-email';
    } catch (err) {
      setAuthError(formatSupabaseAuthError(err));
      return 'error';
    } finally {
      setAuthLoading(false);
      setAuthLoadingMode(null);
    }
  };

  const handlePasswordResetRequest = async (rawEmail: string): Promise<boolean> => {
    if (!supabase) return false;
    const cleaned = normalizeEmail(rawEmail);
    if (!isValidEmail(cleaned)) {
      setAuthError({
        title: 'Alamat E-mel Tidak Sah',
        message: 'Sila masukkan alamat e-mel yang sah.',
        code: 'validation/invalid-email',
      });
      return false;
    }

    setAuthLoading(true);
    setAuthLoadingMode('reset');
    setAuthError(null);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleaned, {
        redirectTo: window.location.origin,
      });
      if (error) {
        setAuthError(formatSupabaseAuthError(error));
        return false;
      }
      return true;
    } catch (err) {
      setAuthError(formatSupabaseAuthError(err));
      return false;
    } finally {
      setAuthLoading(false);
      setAuthLoadingMode(null);
    }
  };

  const handleUpdateRecoveryPassword = async (newPassword: string): Promise<boolean> => {
    if (!supabase) return false;
    if (newPassword.length < 8) {
      setAuthError({
        title: 'Kata Laluan Terlalu Pendek',
        message: 'Kata laluan baharu mestilah sekurang-kurangnya 8 aksara.',
        code: 'validation/weak-password',
      });
      return false;
    }

    setAuthLoading(true);
    setAuthLoadingMode('recovery');
    setAuthError(null);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setAuthError(formatSupabaseAuthError(error));
        return false;
      }
      setPasswordRecoveryMode(false);
      const { data } = await supabase.auth.getSession();
      if (data.session?.user) {
        const mapped = mapSupabaseUser(data.session.user);
        setCurrentUser(mapped);
        const profile = await ensureUserProfile(mapped);
        setUserProfile(profile);
      }
      showToast('Kata laluan berjaya dikemas kini.');
      return true;
    } catch (err) {
      setAuthError(formatSupabaseAuthError(err));
      return false;
    } finally {
      setAuthLoading(false);
      setAuthLoadingMode(null);
    }
  };

  const handleCancelRecovery = async () => {
    setPasswordRecoveryMode(false);
    setAuthError(null);
    if (supabase) {
      await supabase.auth.signOut().catch(() => undefined);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setMuridList([]);
    setGuruList([]);
    setProgramList([]);
    setKewanganList([]);
    setLogsList([]);
    setUsersList([]);
  };

  const openAddModal = useCallback((mod: DomainCollectionName) => {
    setFormState({ open: true, module: mod, editingItem: null });
  }, []);

  const openEditModal = useCallback(
    (mod: DomainCollectionName, item: Record<string, unknown>) => {
      setFormState({ open: true, module: mod, editingItem: item });
    },
    []
  );

  const getActiveFormConfig = (): ModuleConfig<never> => {
    switch (formState.module) {
      case 'murid':
        return MURID_CONFIG as unknown as ModuleConfig<never>;
      case 'guru':
        return GURU_CONFIG as unknown as ModuleConfig<never>;
      case 'program':
        return PROGRAM_CONFIG as unknown as ModuleConfig<never>;
      case 'kewangan':
        return KEWANGAN_CONFIG as unknown as ModuleConfig<never>;
    }
  };

  const handleFormSubmit = async (values: Record<string, unknown>) => {
    if (!currentUser) return;
    setFormSaving(true);
    try {
      if (formState.editingItem && typeof formState.editingItem.id === 'string') {
        await updateRecord(
          formState.module,
          formState.editingItem.id,
          values,
          currentUser,
          defaultAcademicYear
        );
        showToast('Rekod berjaya dikemas kini.');
      } else {
        await createRecord(
          formState.module,
          values,
          currentUser,
          defaultAcademicYear
        );
        showToast('Rekod baharu berjaya disimpan.');
      }
      setFormState((prev) => ({ ...prev, open: false, editingItem: null }));
      await refreshAllData(true);
    } finally {
      setFormSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!currentUser || !deleteState) return;
    setDeleteLoading(true);
    try {
      await deleteRecord(
        deleteState.module,
        deleteState.id,
        deleteState.label,
        currentUser
      );
      showToast(`Rekod "${deleteState.label}" telah dipadam.`);
      setDeleteState(null);
      await refreshAllData(true);
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleCsvImport = async (rows: Record<string, unknown>[]) => {
    if (!currentUser) return;
    const imported = await batchImportMurid(rows, currentUser, defaultAcademicYear);
    if (imported > 0) {
      showToast(`${imported} rekod pelajar STPM berjaya diimport.`);
      await refreshAllData(true);
    }
  };

  if (!authReady) {
    return (
      <div className="relative min-h-screen flex flex-col items-center justify-center gap-4 text-slate-700 dark:text-slate-200 text-sm p-6">
        <TechAiBackdrop variant="hero" />
        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.35, ease: PREMIUM_EASE }}
          className="relative z-10"
        >
          <SchoolBadge className="w-18 h-18" />
        </motion.div>
        <span className="relative z-10 font-medium">
          Memulakan sistem Pengurusan Unit Seni Visual PTE SMK Salaping...
        </span>
      </div>
    );
  }

  if (!currentUser || passwordRecoveryMode) {
    return (
      <LoginScreen
        supabaseReady={isSupabaseConfigured}
        loading={authLoading}
        loadingMode={authLoadingMode}
        passwordRecoveryMode={passwordRecoveryMode}
        errorDetail={authError}
        darkMode={darkMode}
        glassMode={glassMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        onToggleGlass={() => setGlassMode((g) => !g)}
        onPasswordSignIn={handlePasswordSignIn}
        onPasswordSignUp={handlePasswordSignUp}
        onPasswordResetRequest={handlePasswordResetRequest}
        onUpdateRecoveryPassword={handleUpdateRecoveryPassword}
        onCancelRecovery={handleCancelRecovery}
        onClearError={() => setAuthError(null)}
      />
    );
  }

  const displayName = userProfile?.displayName || currentUser.displayName || 'Guru PSV';
  const photoURL = userProfile?.photoURL || currentUser.photoURL || '';
  const initials = displayName
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <div className="relative min-h-screen text-slate-900 dark:text-slate-100 flex">
      <TechAiBackdrop variant="dashboard" />

      {/* Desktop Left Sidebar */}
      <aside className="glass-sidebar relative z-20 hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white/76 dark:bg-[#0A101E]/76 backdrop-blur-xl border-r border-slate-200/75 dark:border-slate-700/60 sticky top-0 h-screen no-print transition-colors duration-300">
        {/* Animated studio spectrum top edge */}
        <div className="h-1 w-full studio-spectrum-bar shrink-0" />

        <div className="px-5 py-5 border-b border-slate-200/80 dark:border-slate-800/90">
          <div className="flex items-center gap-3">
            <SchoolBadge className="w-12 h-12" />
            <div className="min-w-0">
              <p className="font-display font-bold text-sm leading-tight text-slate-900 dark:text-slate-100">
                Pengurusan Unit Seni Visual
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                PTE SMK Salaping · STPM 970
              </p>
            </div>
          </div>
        </div>

        <nav aria-label="Navigasi utama" className="flex-1 px-3 py-2 space-y-3 overflow-y-auto">
          {NAV_GROUPS.map((group) => {
            const groupItems = NAV_ITEMS.filter((i) => i.group === group);
            return (
              <div key={group} className="space-y-0.5">
                <p className="px-3.5 pt-1.5 pb-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  {group}
                </p>
                {groupItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeModule === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveModule(item.id)}
                      aria-current={active ? 'page' : undefined}
                      className={`relative w-full flex items-center gap-3 px-3.5 py-2 text-sm font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap ${
                        active
                          ? 'text-blue-700 dark:text-blue-300'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="sidebar-active-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          className="absolute inset-0 rounded-lg bg-blue-50/95 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-800/60"
                        />
                      )}
                      <Icon className="relative z-10 w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="relative z-10 truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Sidebar Bottom User Card */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-3 min-w-0">
            {photoURL ? (
              <img
                src={photoURL}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs flex items-center justify-center shrink-0">
                {initials || 'PSV'}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {displayName}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {ROLE_DISPLAY[effectiveRole]}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="glass-control w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/70 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Log Keluar
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="glass-header sticky top-0 z-30 bg-white/72 dark:bg-[#0A101E]/72 backdrop-blur-xl border-b border-slate-200/75 dark:border-slate-700/60 no-print transition-colors duration-300">
          <div className="lg:hidden h-1 w-full studio-spectrum-bar" />
          <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            {/* Left: Mobile Brand / Desktop Breadcrumb */}
            <div className="flex items-center gap-3 min-w-0">
              <div className="lg:hidden shrink-0">
                <SchoolBadge className="w-9 h-9" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {NAV_ITEMS.find((i) => i.id === activeModule)?.label ?? 'Dashboard'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block truncate">
                  Pengurusan Unit Seni Visual · PTE SMK Salaping, Kota Marudu
                </p>
              </div>
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setSearchModalOpen(true)}
                aria-label="Buka carian global"
                className="glass-control inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-700 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap"
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Carian Global</span>
                <kbd className="hidden md:inline text-[10px] font-mono text-slate-500 dark:text-slate-400 ml-1">
                  Ctrl K
                </kbd>
              </button>

              <div>
                <label htmlFor="academic-year-select" className="sr-only">
                  Tahun Akademik
                </label>
                <select
                  id="academic-year-select"
                  value={String(selectedYear)}
                  onChange={(e) =>
                    setSelectedYear(
                      e.target.value === 'all' ? 'all' : Number(e.target.value)
                    )
                  }
                  className="glass-control min-h-[36px] px-2.5 py-1.5 text-xs font-medium rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  {ACADEMIC_YEARS.map((yr) => (
                    <option key={yr} value={String(yr)}>
                      Sesi {yr}
                    </option>
                  ))}
                  <option value="all">Semua Tahun</option>
                </select>
              </div>

              <div>
                <label htmlFor="penggal-select" className="sr-only">
                  Penggal STPM
                </label>
                <select
                  id="penggal-select"
                  value={String(selectedPenggal)}
                  onChange={(e) =>
                    setSelectedPenggal(
                      e.target.value === 'all'
                        ? 'all'
                        : (Number(e.target.value) as PenggalSTPM)
                    )
                  }
                  className="glass-control min-h-[36px] px-2.5 py-1.5 text-xs font-medium rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <option value="all">Semua Penggal</option>
                  <option value="1">Penggal 1</option>
                  <option value="2">Penggal 2</option>
                  <option value="3">Penggal 3</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => setGlassMode((g) => !g)}
                aria-pressed={glassMode}
                aria-label={glassMode ? 'Tukar ke mod klasik' : 'Tukar ke mod kaca (glassy)'}
                title={glassMode ? 'Mod Kaca aktif — klik untuk mod klasik' : 'Aktifkan Mod Kaca (Glassy)'}
                className={`inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap ${
                  glassMode
                    ? 'glass-control text-blue-700 dark:text-blue-300 border-blue-300/80 dark:border-blue-500/50'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden md:inline">{glassMode ? 'Kaca' : 'Klasik'}</span>
              </button>

              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                aria-label={darkMode ? 'Tukar ke tema cerah' : 'Tukar ke tema gelap'}
                className="glass-control p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              {/* Mobile User Avatar & Logout */}
              <button
                type="button"
                onClick={handleSignOut}
                title="Log Keluar"
                aria-label="Log Keluar"
                className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mobile & Tablet Horizontal Scrollable Nav */}
          <nav
            aria-label="Navigasi mudah alih"
            className="lg:hidden flex items-center gap-1.5 px-4 pb-2.5 overflow-x-auto no-scrollbar border-t border-slate-100 dark:border-slate-800/80 pt-2"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveModule(item.id)}
                  className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-white'
                      : 'bg-slate-100/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mobile-nav-active"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-0 bg-blue-700 rounded-lg shadow-xs"
                    />
                  )}
                  <Icon className="relative z-10 w-3.5 h-3.5" aria-hidden="true" />
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </header>

        {/* Read-Only Notice for Viewer Role */}
        {effectiveRole === 'lihat' && (
          <div className="bg-amber-50 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-900/60 px-4 sm:px-6 py-2.5 text-xs text-amber-900 dark:text-amber-200 no-print">
            Anda log masuk dalam mod <strong>Lihat Sahaja</strong> ({displayName}). Hubungi Ketua Unit (Admin) untuk menaik taraf akses kepada Guru Akademik T6 jika anda perlu menambah atau menyunting rekod.
          </div>
        )}

        {/* Viewport Content with smooth transitions */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${activeModule}-${selectedYear}-${selectedPenggal}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2, ease: PREMIUM_EASE }}
            >
          {activeModule === 'ringkasan' && (
            <RingkasanView
              murid={filteredMurid}
              guru={filteredGuru}
              program={filteredProgram}
              kewangan={filteredKewangan}
              logs={logsList}
              loading={dataLoading}
              userRole={effectiveRole}
              academicYearLabel={academicYearLabel}
              penggalLabel={selectedPenggal === 'all' ? undefined : penggalLabel}
              onNavigate={setActiveModule}
              onQuickAdd={(mod) => openAddModal(mod)}
            />
          )}

          {activeModule === 'murid' && (
            <GenericDataTable
              config={MURID_CONFIG}
              data={filteredMurid}
              loading={dataLoading}
              userRole={effectiveRole}
              currentUid={currentUser.uid}
              academicYearLabel={printScopeLabel}
              topSlot={
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="studio-panel bg-white/82 dark:bg-[#0C1322]/78 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/60 rounded-xl p-4">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Jumlah Calon</p>
                    <p className="text-2xl font-bold font-mono-tabular tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                      {muridSummary.total}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      {muridSummary.dinilai} mempunyai markah
                    </p>
                  </div>
                  <div className="studio-panel bg-white/82 dark:bg-[#0C1322]/78 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/60 rounded-xl p-4">
                    <p className="text-xs text-slate-500 dark:text-slate-400">GPMP Semasa (970)</p>
                    <p className="text-2xl font-bold font-mono-tabular tabular-nums text-fuchsia-700 dark:text-fuchsia-400 mt-1">
                      {muridSummary.gpmp === null ? '-' : muridSummary.gpmp.toFixed(2)}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      {muridSummary.cemerlang} cemerlang (A / A-)
                    </p>
                  </div>
                  <div className="studio-panel bg-white/82 dark:bg-[#0C1322]/78 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/60 rounded-xl p-4">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Lulus Penuh (≥ C)</p>
                    <p className="text-2xl font-bold font-mono-tabular tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                      {muridSummary.dinilai > 0 ? `${muridSummary.lulusPct}%` : '-'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      NGMP 2.00 ke atas
                    </p>
                  </div>
                  <div className="studio-panel bg-white/82 dark:bg-[#0C1322]/78 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/60 rounded-xl p-4">
                    <p className="text-xs text-slate-500 dark:text-slate-400">PBS 970/3 Siap</p>
                    <p className="text-2xl font-bold font-mono-tabular tabular-nums text-blue-700 dark:text-blue-400 mt-1">
                      {muridSummary.pbsSiap} / {muridSummary.total}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Selesai &amp; disahkan
                    </p>
                  </div>
                </div>
              }
              extraToolbarActions={
                effectiveRole === 'admin' || effectiveRole === 'guru' ? (
                  <button
                    type="button"
                    onClick={() => setCsvModalOpen(true)}
                    className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors whitespace-nowrap"
                  >
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    Import CSV
                  </button>
                ) : null
              }
              onAdd={() => openAddModal('murid')}
              onEdit={(item) =>
                openEditModal('murid', item as unknown as Record<string, unknown>)
              }
              onDelete={(item) =>
                setDeleteState({
                  open: true,
                  module: 'murid',
                  id: item.id,
                  label: item.nama,
                })
              }
              renderCell={(item, key) => {
                if (key === 'nama') {
                  return (
                    <div className="min-w-[160px]">
                      <p className="font-medium text-slate-900 dark:text-slate-100">{item.nama}</p>
                      {item.catatan && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[220px]">
                          {item.catatan}
                        </p>
                      )}
                    </div>
                  );
                }
                if (key === 'penggal') {
                  return (
                    <span className="font-mono-tabular font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      P{item.penggal}
                    </span>
                  );
                }
                if (key === 'markahP1') {
                  return item.markahP1 === null ? (
                    <span className="text-slate-400 dark:text-slate-500">-</span>
                  ) : (
                    item.markahP1.toFixed(1).replace(/\.0$/, '')
                  );
                }
                if (key === 'markahP2') {
                  return item.markahP2 === null ? (
                    <span className="text-slate-400 dark:text-slate-500">-</span>
                  ) : (
                    item.markahP2.toFixed(1).replace(/\.0$/, '')
                  );
                }
                if (key === 'markahP3') {
                  return item.markahP3 === null ? (
                    <span className="text-slate-400 dark:text-slate-500">-</span>
                  ) : (
                    item.markahP3.toFixed(1).replace(/\.0$/, '')
                  );
                }
                if (key === 'markahKeseluruhan') {
                  return item.markahKeseluruhan === null ? (
                    <span className="text-slate-400 dark:text-slate-500">-</span>
                  ) : (
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {item.markahKeseluruhan.toFixed(1)}%
                    </span>
                  );
                }
                if (key === 'gredSTPM') {
                  return (
                    <span
                      className={`font-mono-tabular font-semibold whitespace-nowrap ${getStpmGradeToneClass(item.gredSTPM)}`}
                    >
                      {item.gredSTPM === 'TH'
                        ? 'TH'
                        : `${item.gredSTPM} (${item.ngmp.toFixed(2)})`}
                    </span>
                  );
                }
                if (key === 'statusPBS') {
                  if (item.statusPBS === 'Disahkan') {
                    return (
                      <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium whitespace-nowrap">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        Disahkan
                      </span>
                    );
                  }
                  if (item.statusPBS === 'Selesai') {
                    return (
                      <span className="inline-flex items-center gap-1.5 text-blue-700 dark:text-blue-400 font-medium whitespace-nowrap">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        Selesai
                      </span>
                    );
                  }
                  if (item.statusPBS === 'Dalam Proses') {
                    return (
                      <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-medium whitespace-nowrap">
                        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        Dalam Proses
                      </span>
                    );
                  }
                  return (
                    <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      Belum Mula
                    </span>
                  );
                }
                if (key === 'status') {
                  if (item.status === 'Aktif') {
                    return (
                      <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium whitespace-nowrap">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        Aktif
                      </span>
                    );
                  }
                  if (item.status === 'Calon Ulangan') {
                    return (
                      <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-medium whitespace-nowrap">
                        <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        Calon Ulangan
                      </span>
                    );
                  }
                  return (
                    <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      <PauseCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Berpindah
                    </span>
                  );
                }
                return String(item[key] ?? '-');
              }}
            />
          )}

          {activeModule === 'analisis' && (
            <AnalisisMarkahView
              murid={filteredMurid}
              loading={dataLoading}
              userRole={effectiveRole}
              currentUid={currentUser.uid}
              academicYearLabel={academicYearLabel}
              penggalLabel={selectedPenggal === 'all' ? undefined : penggalLabel}
              onEditMurid={(item) =>
                openEditModal('murid', item as unknown as Record<string, unknown>)
              }
              onAddMurid={() => openAddModal('murid')}
            />
          )}

          {activeModule === 'takwim' && (
            <TakwimView
              items={filteredTakwim}
              programs={filteredProgram}
              loading={dataLoading}
              userRole={effectiveRole}
              currentUid={currentUser.uid}
              defaultYear={defaultAcademicYear}
              academicYearLabel={academicYearLabel}
              penggalLabel={selectedPenggal === 'all' ? undefined : penggalLabel}
              storageMode={unitBundle.storageMode}
              hasPendingLocalRows={unitBundle.hasPendingLocalRows}
              localRowCount={unitBundle.localRowCount}
              onCreate={(data) => handleCreateUnit('takwim', data, 'Aktiviti takwim ditambah.')}
              onUpdate={(id, data) =>
                handleUpdateUnit('takwim', id, data, 'Aktiviti takwim dikemas kini.')
              }
              onDelete={(id, label) =>
                handleDeleteUnit('takwim', id, label, 'Aktiviti takwim dipadam.')
              }
              onLoadTemplate={(rows) => handleBatchUnit('takwim', rows, 'takwim')}
              onEditProgram={(prog) =>
                openEditModal('program', prog as unknown as Record<string, unknown>)
              }
              onSyncLocal={handleSyncLocalUnit}
              onRefresh={refreshUnitBundle}
            />
          )}

          {activeModule === 'rpt' && (
            <RptView
              items={filteredRpt}
              loading={dataLoading}
              userRole={effectiveRole}
              currentUid={currentUser.uid}
              defaultYear={defaultAcademicYear}
              defaultPenggal={defaultPenggal}
              academicYearLabel={academicYearLabel}
              penggalLabel={selectedPenggal === 'all' ? undefined : penggalLabel}
              storageMode={unitBundle.storageMode}
              hasPendingLocalRows={unitBundle.hasPendingLocalRows}
              localRowCount={unitBundle.localRowCount}
              onCreate={(data) => handleCreateUnit('rpt', data, 'Minggu RPT ditambah.')}
              onUpdate={(id, data) =>
                handleUpdateUnit('rpt', id, data, 'Rekod RPT dikemas kini.')
              }
              onDelete={(id, label) => handleDeleteUnit('rpt', id, label, 'Rekod RPT dipadam.')}
              onLoadTemplate={(rows) => handleBatchUnit('rpt', rows, 'RPT')}
              onSyncLocal={handleSyncLocalUnit}
              onRefresh={refreshUnitBundle}
            />
          )}

          {activeModule === 'sukatan' && (
            <SukatanPelajaranView
              topics={filteredSukatan}
              dokumen={filteredSukatanDokumen}
              loading={dataLoading}
              userRole={effectiveRole}
              currentUid={currentUser.uid}
              defaultYear={defaultAcademicYear}
              academicYearLabel={academicYearLabel}
              storageMode={unitBundle.storageMode}
              hasPendingLocalRows={unitBundle.hasPendingLocalRows}
              localRowCount={unitBundle.localRowCount}
              onCreateTopic={(data) => handleCreateUnit('sukatan', data, 'Topik sukatan ditambah.')}
              onUpdateTopic={(id, data) =>
                handleUpdateUnit('sukatan', id, data, 'Liputan sukatan dikemas kini.')
              }
              onDeleteTopic={(id, label) =>
                handleDeleteUnit('sukatan', id, label, 'Topik sukatan dipadam.')
              }
              onLoadTemplate={(rows) => handleBatchUnit('sukatan', rows, 'topik sukatan')}
              onCreateDokumen={(data) =>
                handleCreateUnit('sukatan_dokumen', data, 'Pautan dokumen rasmi disimpan.')
              }
              onDeleteDokumen={(id, label) =>
                handleDeleteUnit('sukatan_dokumen', id, label, 'Pautan dokumen dipadam.')
              }
              onSyncLocal={handleSyncLocalUnit}
              onRefresh={refreshUnitBundle}
            />
          )}

          {activeModule === 'carta' && (
            <CartaOrganisasiView
              nodes={filteredCarta}
              guruList={filteredGuru}
              loading={dataLoading}
              userRole={effectiveRole}
              currentUid={currentUser.uid}
              defaultYear={defaultAcademicYear}
              academicYearLabel={academicYearLabel}
              storageMode={unitBundle.storageMode}
              hasPendingLocalRows={unitBundle.hasPendingLocalRows}
              localRowCount={unitBundle.localRowCount}
              onCreate={(data) => handleCreateUnit('carta', data, 'Jawatan carta ditambah.')}
              onUpdate={(id, data) =>
                handleUpdateUnit('carta', id, data, 'Jawatan carta dikemas kini.')
              }
              onDelete={(id, label) =>
                handleDeleteUnit('carta', id, label, 'Jawatan carta dipadam.')
              }
              onLoadTemplate={(rows) => handleBatchUnit('carta', rows, 'jawatan carta')}
              onSyncLocal={handleSyncLocalUnit}
              onRefresh={refreshUnitBundle}
            />
          )}

          {activeModule === 'strategik' && (
            <PelanStrategikView
              items={filteredStrategik}
              swotItems={filteredSwot}
              murid={filteredMurid}
              programs={filteredProgram}
              loading={dataLoading}
              userRole={effectiveRole}
              currentUid={currentUser.uid}
              defaultYear={defaultAcademicYear}
              academicYearLabel={academicYearLabel}
              storageMode={unitBundle.storageMode}
              hasPendingLocalRows={unitBundle.hasPendingLocalRows}
              localRowCount={unitBundle.localRowCount}
              onCreateStrategik={(data) =>
                handleCreateUnit('strategik', data, 'Inisiatif strategik ditambah.')
              }
              onUpdateStrategik={(id, data) =>
                handleUpdateUnit('strategik', id, data, 'Inisiatif strategik dikemas kini.')
              }
              onDeleteStrategik={(id, label) =>
                handleDeleteUnit('strategik', id, label, 'Inisiatif strategik dipadam.')
              }
              onLoadStrategikTemplate={(rows) =>
                handleBatchUnit('strategik', rows, 'pelan strategik')
              }
              onCreateSwot={(data) => handleCreateUnit('swot', data, 'Faktor SWOT ditambah.')}
              onUpdateSwot={(id, data) =>
                handleUpdateUnit('swot', id, data, 'Faktor SWOT dikemas kini.')
              }
              onDeleteSwot={(id, label) =>
                handleDeleteUnit('swot', id, label, 'Faktor SWOT dipadam.')
              }
              onLoadSwotTemplate={(rows) => handleBatchUnit('swot', rows, 'SWOT')}
              onSyncLocal={handleSyncLocalUnit}
              onRefresh={refreshUnitBundle}
            />
          )}

          {activeModule === 'guru' && (
            <GenericDataTable
              config={GURU_CONFIG}
              data={filteredGuru}
              loading={dataLoading}
              userRole={effectiveRole}
              currentUid={currentUser.uid}
              academicYearLabel={academicYearLabel}
              onAdd={() => openAddModal('guru')}
              onEdit={(item) =>
                openEditModal('guru', item as unknown as Record<string, unknown>)
              }
              onDelete={(item) =>
                setDeleteState({
                  open: true,
                  module: 'guru',
                  id: item.id,
                  label: item.nama,
                })
              }
            />
          )}

          {activeModule === 'program' && (
            <GenericDataTable
              config={PROGRAM_CONFIG}
              data={filteredProgram}
              loading={dataLoading}
              userRole={effectiveRole}
              currentUid={currentUser.uid}
              academicYearLabel={printScopeLabel}
              onAdd={() => openAddModal('program')}
              onEdit={(item) =>
                openEditModal('program', item as unknown as Record<string, unknown>)
              }
              onDelete={(item) =>
                setDeleteState({
                  open: true,
                  module: 'program',
                  id: item.id,
                  label: item.nama,
                })
              }
              renderCell={(item, key) => {
                if (key === 'tarikhMula') {
                  return (
                    <span>
                      {formatDateMY(item.tarikhMula)} – {formatDateMY(item.tarikhTamat)}
                    </span>
                  );
                }
                if (key === 'bajet') return formatRM(item.bajet);
                if (key === 'perbelanjaanSebenar') return formatRM(item.perbelanjaanSebenar);
                if (key === 'status') {
                  if (item.status === 'Selesai') {
                    return (
                      <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        Selesai
                      </span>
                    );
                  }
                  if (item.status === 'Sedang berjalan') {
                    return (
                      <span className="inline-flex items-center gap-1.5 text-blue-700 dark:text-blue-400 font-medium">
                        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        Sedang berjalan
                      </span>
                    );
                  }
                  if (item.status === 'Ditunda') {
                    return (
                      <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-400 font-medium">
                        <PauseCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        Ditunda
                      </span>
                    );
                  }
                  return (
                    <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-medium">
                      <CalendarClock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Dirancang
                    </span>
                  );
                }
                if (key === 'kertasKerjaUrl') {
                  const safeUrl = sanitizeHttpUrl(item.kertasKerjaUrl);
                  if (!safeUrl) return <span className="text-slate-400">-</span>;
                  return (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
                    >
                      Pautan
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  );
                }
                return String(item[key] ?? '-');
              }}
            />
          )}

          {activeModule === 'kewangan' && (
            <GenericDataTable
              config={KEWANGAN_CONFIG}
              data={filteredKewangan}
              loading={dataLoading}
              userRole={effectiveRole}
              currentUid={currentUser.uid}
              academicYearLabel={printScopeLabel}
              topSlot={<KewanganSummaryAndChart records={filteredKewangan} />}
              onAdd={() => openAddModal('kewangan')}
              onEdit={(item) =>
                openEditModal('kewangan', item as unknown as Record<string, unknown>)
              }
              onDelete={(item) =>
                setDeleteState({
                  open: true,
                  module: 'kewangan',
                  id: item.id,
                  label: `${item.butiran} (${formatRM(item.amaun)})`,
                })
              }
              renderCell={(item, key) => {
                if (key === 'tarikh') return formatDateMY(item.tarikh);
                if (key === 'amaun') return formatRM(item.amaun);
                if (key === 'noResit') return item.noResit || '-';
                if (key === 'jenis') {
                  return item.jenis === 'Terimaan' ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                      <ArrowDownRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Terimaan
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-fuchsia-700 dark:text-fuchsia-400 font-medium">
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Belanja
                    </span>
                  );
                }
                return String(item[key] ?? '-');
              }}
            />
          )}

          {activeModule === 'pengguna' && (
            <PengurusanView
              currentUser={currentUser}
              userRole={effectiveRole}
              usersList={usersList}
              murid={muridList}
              guru={guruList}
              program={programList}
              kewangan={kewanganList}
              selectedYear={defaultAcademicYear}
              hasSampleData={hasSampleData}
              onDataMutated={() => refreshAllData(true)}
            />
          )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Smooth Toast Feedback */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.2, ease: PREMIUM_EASE }}
            className="fixed bottom-5 right-5 z-50 no-print flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-xl border border-slate-700 dark:border-slate-300"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-emerald-600 shrink-0" aria-hidden="true" />
            <span>{toastMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Shared Generic Modals */}
      <GenericFormModal
        open={formState.open}
        title={
          formState.editingItem
            ? `Sunting ${getActiveFormConfig().singularLabel}`
            : `Tambah ${getActiveFormConfig().singularLabel} Baharu`
        }
        fields={getActiveFormConfig().fields}
        initialValues={formState.editingItem}
        defaultAcademicYear={defaultAcademicYear}
        defaultPenggal={defaultPenggal}
        saving={formSaving}
        onClose={() => setFormState((prev) => ({ ...prev, open: false }))}
        onSubmit={handleFormSubmit}
      />

      <ConfirmDeleteModal
        open={Boolean(deleteState?.open)}
        title="Pengesahan Pemadaman Rekod"
        itemName={deleteState?.label ?? ''}
        loading={deleteLoading}
        onCancel={() => setDeleteState(null)}
        onConfirm={handleConfirmDelete}
      />

      <CsvImportModal
        open={csvModalOpen}
        defaultAcademicYear={defaultAcademicYear}
        defaultPenggal={defaultPenggal}
        onClose={() => setCsvModalOpen(false)}
        onImport={handleCsvImport}
      />

      <GlobalSearchModal
        open={searchModalOpen}
        murid={filteredMurid}
        guru={filteredGuru}
        program={filteredProgram}
        kewangan={filteredKewangan}
        onClose={() => setSearchModalOpen(false)}
        onSelectModule={setActiveModule}
      />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <DashboardApp />
      </ErrorBoundary>
    </MotionConfig>
  );
}
