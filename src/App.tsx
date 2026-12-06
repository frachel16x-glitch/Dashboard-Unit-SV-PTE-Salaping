import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  GraduationCap,
  Layers,
  LayoutDashboard,
  LogOut,
  Moon,
  Palette,
  PauseCircle,
  Search,
  Settings2,
  Sun,
  Upload,
  Users,
  Wallet,
} from 'lucide-react';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal';
import { CsvImportModal } from './components/CsvImportModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GenericDataTable } from './components/GenericDataTable';
import { GenericFormModal } from './components/GenericFormModal';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { KewanganSummaryAndChart } from './components/KewanganSummaryAndChart';
import { LoginScreen } from './components/LoginScreen';
import { PREMIUM_EASE } from './components/MotionPrimitives';
import { PengurusanView } from './components/PengurusanView';
import { RingkasanView } from './components/RingkasanView';
import { SchoolBadge } from './components/SchoolBadge';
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
  auth,
  db,
  delimaProvider,
  formatFirebaseAuthError,
  googleProvider,
  handleFirestoreError,
  OperationType,
  type AuthErrorDetail,
} from './lib/firebase';
import {
  batchImportMurid,
  createRecord,
  deleteRecord,
  updateRecord,
} from './services/panitiaService';
import {
  DELIMA_DOMAIN,
  isAllowedPortalEmail,
  isBootstrapAdminEmail,
  normalizeEmail,
  SCHOOL_CODE,
  type AktivitiLogRecord,
  type DomainCollectionName,
  type GuruRecord,
  type KewanganRecord,
  type ModuleId,
  type MuridRecord,
  type ProgramRecord,
  type UserProfile,
  type UserRole,
} from './types/panitia';

const NAV_ITEMS: { id: ModuleId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'ringkasan', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'murid', label: 'Murid', icon: GraduationCap },
  { id: 'guru', label: 'Guru', icon: Users },
  { id: 'program', label: 'Program', icon: CalendarClock },
  { id: 'kewangan', label: 'Kewangan', icon: Wallet },
  { id: 'pengguna', label: 'Tetapan & Data', icon: Settings2 },
];

const ROLE_DISPLAY: Record<UserRole, string> = {
  admin: 'Admin (Ketua Panitia)',
  guru: 'Guru PSV',
  lihat: 'Lihat Sahaja',
};

function DashboardApp() {
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authLoadingMode, setAuthLoadingMode] = useState<'delima' | 'admin' | null>(null);
  const [authError, setAuthError] = useState<AuthErrorDetail | null>(null);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  const [activeModule, setActiveModule] = useState<ModuleId>('ringkasan');
  const [selectedYear, setSelectedYear] = useState<number | 'all'>(CURRENT_ACADEMIC_YEAR);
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

  // Firebase Auth & User Profile Sync
  useEffect(() => {
    let unsubProfile: (() => void) | undefined;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = undefined;
      }

      if (!user) {
        setCurrentUser(null);
        setUserProfile(null);
        setAuthReady(true);
        setDataLoading(false);
        return;
      }

      // Sahkan e-mel dan kuat kuasakan polisi akaun DELIMa (@moe-dl.edu.my) sebelum akses Firestore
      if (!user.emailVerified) {
        setCurrentUser(null);
        setUserProfile(null);
        setAuthReady(true);
        setDataLoading(false);
        setAuthError({
          title: 'E-mel Akaun Belum Disahkan',
          message: `Akaun "${user.email || 'tidak diketahui'}" belum mempunyai pengesahan e-mel daripada Google.`,
          hint: `Sila log masuk menggunakan akaun rasmi DELIMa (@${DELIMA_DOMAIN}) yang aktif.`,
          code: 'policy/email-unverified',
        });
        await signOut(auth).catch(() => undefined);
        return;
      }

      if (!isAllowedPortalEmail(user.email)) {
        const rejectedEmail = user.email || 'tidak diketahui';
        setCurrentUser(null);
        setUserProfile(null);
        setAuthReady(true);
        setDataLoading(false);
        setAuthError({
          title: 'Akses Terhad kepada Akaun DELIMa',
          message: `E-mel "${rejectedEmail}" tidak dibenarkan log masuk secara terus ke portal ini.`,
          hint: `Sila gunakan e-mel rasmi DELIMa KPM yang berakhir dengan @${DELIMA_DOMAIN} (contoh: g-12345678@${DELIMA_DOMAIN}).`,
          code: 'policy/delima-only',
        });
        await signOut(auth).catch(() => undefined);
        return;
      }

      setAuthError(null);
      setCurrentUser(user);

      const userRef = doc(db, 'users', user.uid);
      try {
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          const isBootstrapAdmin =
            isBootstrapAdminEmail(user.email) && user.emailVerified;
          const initialRole: UserRole = isBootstrapAdmin ? 'admin' : 'lihat';
          await setDoc(userRef, {
            uid: user.uid,
            displayName: (user.displayName || user.email || 'Pengguna PSV').slice(0, 120),
            email: normalizeEmail(user.email).slice(0, 200),
            ...(user.photoURL ? { photoURL: user.photoURL.slice(0, 500) } : {}),
            role: initialRole,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
        } catch (wrapped) {
          setAsyncError(wrapped as Error);
        }
        setAuthReady(true);
        return;
      }

      unsubProfile = onSnapshot(
        userRef,
        (docSnap) => {
          if (docSnap.exists()) {
            setUserProfile({ id: docSnap.id, ...(docSnap.data() as Omit<UserProfile, 'id'>) });
          }
          setAuthReady(true);
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
          } catch (wrapped) {
            setAsyncError(wrapped as Error);
          }
        }
      );
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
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

  // Real-time Firestore Collection Listeners (only after auth & userProfile are ready)
  useEffect(() => {
    if (!authReady || !currentUser || !userProfile) {
      return;
    }

    setDataLoading(true);
    const loadedFlags = {
      murid: false,
      guru: false,
      program: false,
      kewangan: false,
    };
    const markLoaded = (k: keyof typeof loadedFlags) => {
      loadedFlags[k] = true;
      if (
        loadedFlags.murid &&
        loadedFlags.guru &&
        loadedFlags.program &&
        loadedFlags.kewangan
      ) {
        setDataLoading(false);
      }
    };

    const unsubMurid = onSnapshot(
      query(collection(db, 'murid'), where('schoolCode', '==', SCHOOL_CODE)),
      (snap) => {
        setMuridList(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MuridRecord, 'id'>) }))
        );
        markLoaded('murid');
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'murid');
        } catch (wrapped) {
          setAsyncError(wrapped as Error);
        }
      }
    );

    const unsubGuru = onSnapshot(
      query(collection(db, 'guru'), where('schoolCode', '==', SCHOOL_CODE)),
      (snap) => {
        setGuruList(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GuruRecord, 'id'>) }))
        );
        markLoaded('guru');
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'guru');
        } catch (wrapped) {
          setAsyncError(wrapped as Error);
        }
      }
    );

    const unsubProgram = onSnapshot(
      query(collection(db, 'program'), where('schoolCode', '==', SCHOOL_CODE)),
      (snap) => {
        setProgramList(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProgramRecord, 'id'>) }))
        );
        markLoaded('program');
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'program');
        } catch (wrapped) {
          setAsyncError(wrapped as Error);
        }
      }
    );

    const unsubKewangan = onSnapshot(
      query(collection(db, 'kewangan'), where('schoolCode', '==', SCHOOL_CODE)),
      (snap) => {
        setKewanganList(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<KewanganRecord, 'id'>) }))
        );
        markLoaded('kewangan');
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'kewangan');
        } catch (wrapped) {
          setAsyncError(wrapped as Error);
        }
      }
    );

    const unsubLogs = onSnapshot(
      query(collection(db, 'aktiviti_log'), where('schoolCode', '==', SCHOOL_CODE)),
      (snap) => {
        const items = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AktivitiLogRecord, 'id'>),
        }));
        items.sort((a, b) => {
          const tA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
          const tB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
          return tB - tA;
        });
        setLogsList(items);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'aktiviti_log');
        } catch (wrapped) {
          setAsyncError(wrapped as Error);
        }
      }
    );

    let unsubUsers: (() => void) | undefined;
    if (effectiveRole === 'admin') {
      unsubUsers = onSnapshot(
        collection(db, 'users'),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<UserProfile, 'id'>),
          }));
          list.sort((a, b) => a.displayName.localeCompare(b.displayName, 'ms'));
          setUsersList(list);
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'users');
          } catch (wrapped) {
            setAsyncError(wrapped as Error);
          }
        }
      );
    }

    return () => {
      unsubMurid();
      unsubGuru();
      unsubProgram();
      unsubKewangan();
      unsubLogs();
      if (unsubUsers) unsubUsers();
    };
  }, [authReady, currentUser, userProfile, effectiveRole]);

  // Year-filtered lists
  const filteredMurid = useMemo(
    () =>
      selectedYear === 'all'
        ? muridList
        : muridList.filter((m) => m.tahunAkademik === selectedYear),
    [muridList, selectedYear]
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
      selectedYear === 'all'
        ? programList
        : programList.filter((p) => p.tahunAkademik === selectedYear),
    [programList, selectedYear]
  );

  const filteredKewangan = useMemo(
    () =>
      selectedYear === 'all'
        ? kewanganList
        : kewanganList.filter((k) => k.tahunAkademik === selectedYear),
    [kewanganList, selectedYear]
  );

  const hasSampleData = useMemo(
    () =>
      muridList.some((m) => m.isSample) ||
      guruList.some((g) => g.isSample) ||
      programList.some((p) => p.isSample) ||
      kewanganList.some((k) => k.isSample),
    [muridList, guruList, programList, kewanganList]
  );

  const defaultAcademicYear =
    selectedYear === 'all' ? CURRENT_ACADEMIC_YEAR : selectedYear;
  const academicYearLabel =
    selectedYear === 'all' ? 'Semua Tahun' : String(selectedYear);

  const handleSignIn = async (mode: 'delima' | 'admin' = 'delima') => {
    setAuthLoading(true);
    setAuthLoadingMode(mode);
    setAuthError(null);
    const provider = mode === 'delima' ? delimaProvider : googleProvider;
    try {
      const result = await signInWithPopup(auth, provider);
      const signedInUser = result.user;

      if (!signedInUser.emailVerified) {
        setAuthError({
          title: 'E-mel Akaun Belum Disahkan',
          message: `Akaun "${signedInUser.email || 'tidak diketahui'}" belum mempunyai pengesahan e-mel daripada Google.`,
          hint: `Sila log masuk menggunakan akaun rasmi DELIMa (@${DELIMA_DOMAIN}) yang aktif.`,
          code: 'policy/email-unverified',
        });
        await signOut(auth).catch(() => undefined);
        return;
      }

      if (!isAllowedPortalEmail(signedInUser.email)) {
        const rejectedEmail = signedInUser.email || 'tidak diketahui';
        setAuthError({
          title: 'Akses Terhad kepada Akaun DELIMa',
          message: `E-mel "${rejectedEmail}" tidak dibenarkan log masuk secara terus ke portal ini.`,
          hint: `Sila gunakan e-mel rasmi DELIMa KPM yang berakhir dengan @${DELIMA_DOMAIN} (contoh: g-12345678@${DELIMA_DOMAIN}).`,
          code: 'policy/delima-only',
        });
        await signOut(auth).catch(() => undefined);
      }
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    } finally {
      setAuthLoading(false);
      setAuthLoadingMode(null);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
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
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleCsvImport = async (rows: Record<string, unknown>[]) => {
    if (!currentUser) return;
    const imported = await batchImportMurid(rows, currentUser, defaultAcademicYear);
    if (imported > 0) {
      showToast(`${imported} rekod murid berjaya diimport.`);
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

  if (!currentUser) {
    return (
      <LoginScreen
        loading={authLoading}
        loadingMode={authLoadingMode}
        errorDetail={authError}
        darkMode={darkMode}
        glassMode={glassMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        onToggleGlass={() => setGlassMode((g) => !g)}
        onSignIn={handleSignIn}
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
                PTE SMK Salaping, Kota Marudu
              </p>
            </div>
          </div>
        </div>

        <nav aria-label="Navigasi utama" className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveModule(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap ${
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
                <span className="relative z-10">{item.label}</span>
              </button>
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
            Anda log masuk dalam mod <strong>Lihat Sahaja</strong> ({displayName}). Hubungi Ketua Panitia (Admin) untuk menaik taraf akses kepada Guru PSV jika anda perlu menambah atau menyunting rekod.
          </div>
        )}

        {/* Viewport Content with smooth transitions */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${activeModule}-${selectedYear}`}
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
              academicYearLabel={academicYearLabel}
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
                if (key === 'tingkatan') return `Tingkatan ${item.tingkatan}`;
                if (key === 'status') {
                  if (item.status === 'Aktif') {
                    return (
                      <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        Aktif
                      </span>
                    );
                  }
                  if (item.status === 'Kelab dan Bakat') {
                    return (
                      <span className="inline-flex items-center gap-1.5 text-blue-700 dark:text-blue-400 font-medium">
                        <Palette className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        Kelab dan Bakat
                      </span>
                    );
                  }
                  return (
                    <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                      <PauseCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Berpindah
                    </span>
                  );
                }
                if (key === 'pencapaianPBD') {
                  return (
                    <span className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-100">
                      {item.pencapaianPBD}
                    </span>
                  );
                }
                if (key === 'catatan') {
                  return (
                    <span className="text-slate-600 dark:text-slate-400 max-w-xs block truncate">
                      {item.catatan || '-'}
                    </span>
                  );
                }
                return String(item[key] ?? '-');
              }}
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
              academicYearLabel={academicYearLabel}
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
                  if (!item.kertasKerjaUrl) return <span className="text-slate-400">-</span>;
                  return (
                    <a
                      href={item.kertasKerjaUrl}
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
              academicYearLabel={academicYearLabel}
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
