import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  FilterX,
  GraduationCap,
  Plus,
  Users,
  Wallet,
} from 'lucide-react';
import { formatDateMY, formatRM } from '../config/modules';
import {
  AnimatedNumber,
  PREMIUM_EASE,
  SpotlightCard,
  StudioPanel,
  StudioTooltipContainer,
} from './MotionPrimitives';
import { SchoolBadge } from './SchoolBadge';
import type {
  AktivitiLogRecord,
  GuruRecord,
  KewanganRecord,
  ModuleId,
  MuridRecord,
  ProgramRecord,
  UserRole,
} from '../types/panitia';

interface RingkasanViewProps {
  murid: MuridRecord[];
  guru: GuruRecord[];
  program: ProgramRecord[];
  kewangan: KewanganRecord[];
  logs: AktivitiLogRecord[];
  loading: boolean;
  userRole: UserRole;
  academicYearLabel: string;
  onNavigate: (mod: ModuleId) => void;
  onQuickAdd: (mod: 'murid' | 'program' | 'kewangan') => void;
}

const PBD_COLORS = [
  '#E11D48', // Tahap 1
  '#D97706', // Tahap 2
  '#CA8A04', // Tahap 3
  '#2563EB', // Tahap 4 (Biru Kobalt)
  '#059669', // Tahap 5 (Hijau)
  '#C026D3', // Tahap 6 (Magenta)
];

const BULAN_LABELS = [
  'Jan',
  'Feb',
  'Mac',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Ogo',
  'Sep',
  'Okt',
  'Nov',
  'Dis',
];

type StudentChartMode = 'tingkatan' | 'jantina' | 'status';
type FinanceChartMode = 'bulanan' | 'kumulatif' | 'kategori';
type ProgramWindow = '7d' | '30d' | 'all';
type LogFilter = 'semua' | 'Tambah' | 'Sunting' | 'Padam';

export function RingkasanView({
  murid,
  guru,
  program,
  kewangan,
  logs,
  loading,
  userRole,
  academicYearLabel,
  onNavigate,
  onQuickAdd,
}: RingkasanViewProps) {
  const canCreate = userRole === 'admin' || userRole === 'guru';

  // Interactive Analytics State
  const [selectedTingkatan, setSelectedTingkatan] = useState<number | null>(null);
  const [selectedPbd, setSelectedPbd] = useState<string | null>(null);
  const [hoveredPbdIdx, setHoveredPbdIdx] = useState<number | null>(null);
  const [studentMode, setStudentMode] = useState<StudentChartMode>('tingkatan');
  const [financeMode, setFinanceMode] = useState<FinanceChartMode>('bulanan');
  const [showTerimaan, setShowTerimaan] = useState(true);
  const [showBelanja, setShowBelanja] = useState(true);
  const [programWindow, setProgramWindow] = useState<ProgramWindow>('30d');
  const [logFilter, setLogFilter] = useState<LogFilter>('semua');

  const hasCrossFilter = selectedTingkatan !== null || selectedPbd !== null;

  // Cross-filtered student subset
  const scopedMurid = useMemo(() => {
    return murid.filter((m) => {
      if (selectedTingkatan !== null && m.tingkatan !== selectedTingkatan) return false;
      if (selectedPbd !== null && m.pencapaianPBD !== selectedPbd) return false;
      return true;
    });
  }, [murid, selectedTingkatan, selectedPbd]);

  const muridForPbd = useMemo(() => {
    return selectedTingkatan === null
      ? murid
      : murid.filter((m) => m.tingkatan === selectedTingkatan);
  }, [murid, selectedTingkatan]);

  const muridForStudentChart = useMemo(() => {
    return selectedPbd === null
      ? murid
      : murid.filter((m) => m.pencapaianPBD === selectedPbd);
  }, [murid, selectedPbd]);

  const stats = useMemo(() => {
    const muridAktif = murid.filter((m) => m.status !== 'Berpindah').length;
    const muridCemerlang = murid.filter(
      (m) => m.pencapaianPBD === 'Tahap 5' || m.pencapaianPBD === 'Tahap 6'
    ).length;
    const totalTerimaan = kewangan
      .filter((k) => k.jenis === 'Terimaan')
      .reduce((acc, k) => acc + (Number(k.amaun) || 0), 0);
    const totalBelanja = kewangan
      .filter((k) => k.jenis === 'Belanja')
      .reduce((acc, k) => acc + (Number(k.amaun) || 0), 0);
    const bakiKewangan = totalTerimaan - totalBelanja;
    const burnRatePct =
      totalTerimaan > 0 ? Math.min(100, Math.round((totalBelanja / totalTerimaan) * 100)) : 0;

    const programSelesai = program.filter((p) => p.status === 'Selesai').length;
    const programBerjalan = program.filter((p) => p.status === 'Sedang berjalan').length;
    const programDirancang = program.filter((p) => p.status !== 'Ditunda').length;
    const progressPct =
      programDirancang > 0 ? Math.round((programSelesai / programDirancang) * 100) : 0;

    return {
      muridAktif,
      muridCemerlang,
      totalMurid: murid.length,
      totalGuru: guru.length,
      totalProgram: program.length,
      programSelesai,
      programBerjalan,
      programDirancang,
      progressPct,
      bakiKewangan,
      totalTerimaan,
      totalBelanja,
      burnRatePct,
    };
  }, [murid, guru, program, kewangan]);

  // Student breakdown data according to active segmented tab
  const studentBreakdown = useMemo<
    { label: string; fullLabel: string; rawValue: string | number; jumlah: number; color: string }[]
  >(() => {
    if (studentMode === 'tingkatan') {
      return [1, 2, 3, 4, 5].map((t) => ({
        label: `T${t}`,
        fullLabel: `Tingkatan ${t}`,
        rawValue: t,
        jumlah: muridForStudentChart.filter((m) => m.tingkatan === t).length,
        color: '#2563EB',
      }));
    }
    if (studentMode === 'jantina') {
      return [
        {
          label: 'Lelaki',
          fullLabel: 'Murid Lelaki',
          rawValue: 'Lelaki',
          jumlah: muridForStudentChart.filter((m) => m.jantina === 'Lelaki').length,
          color: '#2563EB',
        },
        {
          label: 'Perempuan',
          fullLabel: 'Murid Perempuan',
          rawValue: 'Perempuan',
          jumlah: muridForStudentChart.filter((m) => m.jantina === 'Perempuan').length,
          color: '#C026D3',
        },
      ];
    }
    return [
      {
        label: 'Aktif',
        fullLabel: 'Status Aktif',
        rawValue: 'Aktif',
        jumlah: muridForStudentChart.filter((m) => m.status === 'Aktif').length,
        color: '#059669',
      },
      {
        label: 'Kelab & Bakat',
        fullLabel: 'Kelab dan Bakat',
        rawValue: 'Kelab dan Bakat',
        jumlah: muridForStudentChart.filter((m) => m.status === 'Kelab dan Bakat').length,
        color: '#2563EB',
      },
      {
        label: 'Berpindah',
        fullLabel: 'Berpindah',
        rawValue: 'Berpindah',
        jumlah: muridForStudentChart.filter((m) => m.status === 'Berpindah').length,
        color: '#64748B',
      },
    ];
  }, [muridForStudentChart, studentMode]);

  const pbdDistribution = useMemo(() => {
    const levels = ['Tahap 1', 'Tahap 2', 'Tahap 3', 'Tahap 4', 'Tahap 5', 'Tahap 6'];
    return levels
      .map((tahap, idx) => ({
        name: tahap,
        value: muridForPbd.filter((m) => m.pencapaianPBD === tahap).length,
        color: PBD_COLORS[idx],
      }))
      .filter((item) => item.value > 0);
  }, [muridForPbd]);

  const monthlyKewangan = useMemo(() => {
    const rows = BULAN_LABELS.map((bulan) => ({
      bulan,
      Terimaan: 0,
      Belanja: 0,
      Baki: 0,
    }));
    for (const rec of kewangan) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(rec.tarikh)) {
        const mIdx = parseInt(rec.tarikh.slice(5, 7), 10) - 1;
        if (mIdx >= 0 && mIdx < 12) {
          if (rec.jenis === 'Terimaan') rows[mIdx].Terimaan += Number(rec.amaun) || 0;
          else rows[mIdx].Belanja += Number(rec.amaun) || 0;
        }
      }
    }
    let running = 0;
    for (const row of rows) {
      running += row.Terimaan - row.Belanja;
      row.Baki = Math.round(running * 100) / 100;
    }
    return rows;
  }, [kewangan]);

  const categorySpend = useMemo(() => {
    const cats = ['Bahan seni', 'Program', 'Peralatan', 'Lain-lain'];
    const colors = ['#2563EB', '#C026D3', '#D97706', '#059669'];
    return cats.map((kat, idx) => ({
      kategori: kat,
      Belanja: kewangan
        .filter((k) => k.jenis === 'Belanja' && k.kategori === kat)
        .reduce((acc, k) => acc + (Number(k.amaun) || 0), 0),
      color: colors[idx],
    }));
  }, [kewangan]);

  const programBudgetRows = useMemo(() => {
    return [...program]
      .sort((a, b) => (Number(b.bajet) || 0) - (Number(a.bajet) || 0))
      .slice(0, 5)
      .map((p) => {
        const bajet = Number(p.bajet) || 0;
        const sebenar = Number(p.perbelanjaanSebenar) || 0;
        const pct = bajet > 0 ? Math.round((sebenar / bajet) * 100) : 0;
        return { ...p, bajet, sebenar, pct };
      });
  }, [program]);

  const filteredPrograms = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const enriched = program
      .filter((p) => p.status !== 'Selesai' && p.status !== 'Ditunda')
      .map((p) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(p.tarikhMula)) return { ...p, daysLeft: 999 };
        const start = new Date(`${p.tarikhMula}T00:00:00`);
        const diffDays = Math.ceil((start.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        return { ...p, daysLeft: diffDays };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft);

    if (programWindow === '7d') {
      return enriched.filter((p) => p.daysLeft >= 0 && p.daysLeft <= 7);
    }
    if (programWindow === '30d') {
      return enriched.filter((p) => p.daysLeft >= 0 && p.daysLeft <= 30);
    }
    return enriched;
  }, [program, programWindow]);

  const filteredLogs = useMemo(() => {
    const subset =
      logFilter === 'semua' ? logs : logs.filter((l) => l.tindakan === logFilter);
    return subset.slice(0, 8);
  }, [logs, logFilter]);

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Memuatkan ringkasan unit">
        <div className="h-16 rounded-xl bg-white/80 dark:bg-[#111827]/80 border border-slate-200 dark:border-slate-800 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-32 rounded-xl bg-white/80 dark:bg-[#111827]/80 border border-slate-200 dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-80 rounded-xl bg-white/80 dark:bg-[#111827]/80 border border-slate-200 dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Hero Header & Quick Actions */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: PREMIUM_EASE }}
        className="glass-hero overflow-hidden flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5 sm:p-6 rounded-2xl bg-white/75 dark:bg-[#0C1322]/70 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/60 shadow-sm"
      >
        <div className="flex items-center gap-4">
          <SchoolBadge className="w-14 h-14 sm:w-16 sm:h-16" />
          <div>
            <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
              PTE SMK Salaping, Kota Marudu · Sesi {academicYearLabel}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5 text-balance">
              Pengurusan Unit Seni Visual
            </h2>
          </div>
        </div>

        {canCreate && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onQuickAdd('murid')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg shadow-sm shadow-blue-700/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Tambah Murid
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onQuickAdd('program')}
              className="glass-control inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 bg-white/90 dark:bg-[#111827]/85 border border-slate-200 dark:border-slate-700 hover:border-fuchsia-300 dark:hover:border-fuchsia-700 hover:bg-white dark:hover:bg-slate-800/90 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-fuchsia-600 dark:text-fuchsia-400" aria-hidden="true" />
              Tambah Program
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onQuickAdd('kewangan')}
              className="glass-control inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 bg-white/90 dark:bg-[#111827]/85 border border-slate-200 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-emerald-700 hover:bg-white dark:hover:bg-slate-800/90 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              Tambah Transaksi
            </motion.button>
          </div>
        )}
      </motion.div>

      {/* 4 Interactive Spotlight KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SpotlightCard
          tone="blue"
          delay={0.02}
          onClick={() => onNavigate('murid')}
          className="p-5 hover:border-blue-400/80 dark:hover:border-blue-500/70 group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Jumlah Murid Seni Visual
            </span>
            <GraduationCap className="w-4 h-4 text-blue-700 dark:text-blue-400 transition-transform duration-200 group-hover:scale-110" aria-hidden="true" />
          </div>
          <div className="flex items-baseline justify-between mt-2.5">
            <AnimatedNumber
              value={stats.totalMurid}
              className="text-3xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular tabular-nums"
            />
            <ArrowUpRight className="w-4 h-4 text-slate-400 opacity-0 -translate-x-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0" aria-hidden="true" />
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span>{stats.muridAktif} aktif & bakat</span>
            <span className="text-blue-700 dark:text-blue-400 font-medium">
              {stats.muridCemerlang} TP5–TP6
            </span>
          </div>
        </SpotlightCard>

        <SpotlightCard
          tone="magenta"
          delay={0.06}
          onClick={() => onNavigate('guru')}
          className="p-5 hover:border-fuchsia-400/80 dark:hover:border-fuchsia-500/70 group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Guru Unit Seni Visual
            </span>
            <Users className="w-4 h-4 text-fuchsia-700 dark:text-fuchsia-400 transition-transform duration-200 group-hover:scale-110" aria-hidden="true" />
          </div>
          <div className="flex items-baseline justify-between mt-2.5">
            <AnimatedNumber
              value={stats.totalGuru}
              className="text-3xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular tabular-nums"
            />
            <ArrowUpRight className="w-4 h-4 text-slate-400 opacity-0 -translate-x-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0" aria-hidden="true" />
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span>Tenaga pengajar berdaftar</span>
            {stats.totalGuru > 0 && (
              <span className="text-fuchsia-700 dark:text-fuchsia-400 font-medium">
                1:{Math.round(stats.totalMurid / stats.totalGuru)} nisbah
              </span>
            )}
          </div>
        </SpotlightCard>

        <SpotlightCard
          tone="amber"
          delay={0.1}
          onClick={() => onNavigate('program')}
          className="p-5 hover:border-amber-400/80 dark:hover:border-amber-500/70 group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Program Unit
            </span>
            <CalendarClock className="w-4 h-4 text-amber-600 dark:text-amber-400 transition-transform duration-200 group-hover:scale-110" aria-hidden="true" />
          </div>
          <div className="flex items-baseline justify-between mt-2.5">
            <AnimatedNumber
              value={stats.totalProgram}
              className="text-3xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular tabular-nums"
            />
            <ArrowUpRight className="w-4 h-4 text-slate-400 opacity-0 -translate-x-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0" aria-hidden="true" />
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span>{stats.programSelesai} selesai · {stats.programBerjalan} aktif</span>
            <span className="text-amber-700 dark:text-amber-400 font-medium">
              {stats.progressPct}%
            </span>
          </div>
        </SpotlightCard>

        <SpotlightCard
          tone={stats.bakiKewangan >= 0 ? 'emerald' : 'rose'}
          delay={0.14}
          onClick={() => onNavigate('kewangan')}
          className="p-5 hover:border-emerald-400/80 dark:hover:border-emerald-500/70 group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Baki Kewangan PCG
            </span>
            <Wallet className="w-4 h-4 text-emerald-700 dark:text-emerald-400 transition-transform duration-200 group-hover:scale-110" aria-hidden="true" />
          </div>
          <div className="flex items-baseline justify-between mt-2.5">
            <AnimatedNumber
              value={stats.bakiKewangan}
              format={formatRM}
              className={`text-2xl font-bold font-mono-tabular tabular-nums ${
                stats.bakiKewangan >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
            />
            <ArrowUpRight className="w-4 h-4 text-slate-400 opacity-0 -translate-x-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0" aria-hidden="true" />
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span>Belanja: {formatRM(stats.totalBelanja)}</span>
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {stats.burnRatePct}% guna
            </span>
          </div>
        </SpotlightCard>
      </div>

      {/* Live Cross-Filter Indicator Bar */}
      <AnimatePresence>
        {hasCrossFilter && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: PREMIUM_EASE }}
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-blue-50/90 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/80 text-xs"
          >
            <div className="flex flex-wrap items-center gap-2 text-blue-900 dark:text-blue-200">
              <span className="font-semibold">Tapisan analitik aktif:</span>
              {selectedTingkatan !== null && (
                <span>Tingkatan {selectedTingkatan}</span>
              )}
              {selectedTingkatan !== null && selectedPbd !== null && (
                <span aria-hidden="true">·</span>
              )}
              {selectedPbd !== null && <span>{selectedPbd}</span>}
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular font-semibold">
                {scopedMurid.length} murid sepadan
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedTingkatan(null);
                setSelectedPbd(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-medium hover:bg-blue-100/70 dark:hover:bg-blue-900/50 transition-colors whitespace-nowrap"
            >
              <FilterX className="w-3.5 h-3.5" aria-hidden="true" />
              Reset Tapisan
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Primary Interactive Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Student Interactive Breakdown Chart (4 cols) */}
        <StudioPanel delay={0.08} className="lg:col-span-4 p-5 flex flex-col">
          <div className="flex flex-col gap-3 mb-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Analitik Enrolmen Murid
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {studentMode === 'tingkatan'
                    ? 'Klik mana-mana bar untuk tapis PBD'
                    : 'Pecahan murid mengikut kategori dipilih'}
                </p>
              </div>
            </div>

            <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900/90 self-start">
              {(
                [
                  { id: 'tingkatan', label: 'Tingkatan' },
                  { id: 'jantina', label: 'Jantina' },
                  { id: 'status', label: 'Status' },
                ] as { id: StudentChartMode; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStudentMode(tab.id)}
                  className={`relative px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    studentMode === tab.id
                      ? 'text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {studentMode === tab.id && (
                    <motion.span
                      layoutId="student-chart-tab"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 bg-white dark:bg-slate-800 rounded-md shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="h-60 w-full mt-auto">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={studentBreakdown}
                margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(148,163,184,0.22)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(148,163,184,0.1)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0].payload as (typeof studentBreakdown)[number];
                    return (
                      <StudioTooltipContainer
                        label={item.fullLabel}
                        rows={[
                          {
                            name: 'Bilangan',
                            value: `${item.jumlah} murid`,
                            color: item.color,
                          },
                        ]}
                      />
                    );
                  }}
                />
                <Bar
                  dataKey="jumlah"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={42}
                  animationDuration={450}
                  onClick={(barData) => {
                    const payload = (barData as { payload?: { rawValue?: string | number } })?.payload;
                    if (studentMode === 'tingkatan' && typeof payload?.rawValue === 'number') {
                      const t = payload.rawValue;
                      setSelectedTingkatan((prev) => (prev === t ? null : t));
                    }
                  }}
                  className={studentMode === 'tingkatan' ? 'cursor-pointer' : ''}
                >
                  {studentBreakdown.map((entry) => {
                    const isSelected =
                      studentMode === 'tingkatan' && selectedTingkatan === entry.rawValue;
                    const isDimmed =
                      studentMode === 'tingkatan' &&
                      selectedTingkatan !== null &&
                      selectedTingkatan !== entry.rawValue;
                    return (
                      <Cell
                        key={entry.label}
                        fill={isSelected ? '#1D4ED8' : entry.color}
                        fillOpacity={isDimmed ? 0.3 : 0.95}
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </StudioPanel>

        {/* PBD Interactive Donut Chart (3 cols) */}
        <StudioPanel delay={0.12} className="lg:col-span-3 p-5 flex flex-col">
          <div className="mb-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Taburan Tahap PBD
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Klik tahap untuk lihat senarai murid
            </p>
          </div>

          {pbdDistribution.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 text-center px-4">
              Tiada data PBD bagi tapisan semasa.
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-between">
              <div className="relative h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pbdDistribution}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={74}
                      paddingAngle={3}
                      animationDuration={450}
                      onMouseEnter={(_, idx) => setHoveredPbdIdx(idx)}
                      onMouseLeave={() => setHoveredPbdIdx(null)}
                      onClick={(slice) => {
                        if (slice?.name) {
                          setSelectedPbd((prev) =>
                            prev === slice.name ? null : String(slice.name)
                          );
                        }
                      }}
                      className="cursor-pointer outline-none"
                    >
                      {pbdDistribution.map((entry, idx) => {
                        const isDimmed =
                          (selectedPbd !== null && selectedPbd !== entry.name) ||
                          (hoveredPbdIdx !== null && hoveredPbdIdx !== idx);
                        return (
                          <Cell
                            key={entry.name}
                            fill={entry.color}
                            fillOpacity={isDimmed ? 0.32 : 1}
                            stroke="transparent"
                          />
                        );
                      })}
                    </Pie>
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const item = payload[0].payload as (typeof pbdDistribution)[number];
                        const pct =
                          muridForPbd.length > 0
                            ? Math.round((item.value / muridForPbd.length) * 100)
                            : 0;
                        return (
                          <StudioTooltipContainer
                            label={item.name}
                            rows={[
                              {
                                name: 'Bilangan',
                                value: `${item.value} (${pct}%)`,
                                color: item.color,
                              },
                            ]}
                          />
                        );
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                {/* Center Metric */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-xl font-bold font-mono-tabular tabular-nums text-slate-900 dark:text-slate-100">
                    {selectedPbd
                      ? pbdDistribution.find((d) => d.name === selectedPbd)?.value ?? 0
                      : muridForPbd.length}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {selectedPbd ?? 'murid'}
                  </span>
                </div>
              </div>

              {/* Interactive Legend Controls */}
              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                {pbdDistribution.map((item) => {
                  const active = selectedPbd === item.name;
                  return (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() =>
                        setSelectedPbd((prev) => (prev === item.name ? null : item.name))
                      }
                      className={`inline-flex items-center gap-1.5 text-xs transition-opacity ${
                        selectedPbd && !active ? 'opacity-40' : 'opacity-100'
                      } ${active ? 'font-semibold text-slate-900 dark:text-white underline underline-offset-4' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'}`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{item.name.replace('Tahap ', 'TP')}</span>
                      <span className="font-mono-tabular text-[11px] text-slate-400">
                        {item.value}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </StudioPanel>

        {/* Financial Interactive Area / Cumulative / Category Chart (5 cols) */}
        <StudioPanel delay={0.16} className="lg:col-span-5 p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Analitik Aliran Kewangan
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {financeMode === 'bulanan'
                  ? 'Trend terimaan & belanja bulanan (RM)'
                  : financeMode === 'kumulatif'
                    ? 'Pergerakan baki kumulatif sepanjang tahun'
                    : 'Jumlah perbelanjaan mengikut kategori'}
              </p>
            </div>

            <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900/90 self-start shrink-0">
              {(
                [
                  { id: 'bulanan', label: 'Bulanan' },
                  { id: 'kumulatif', label: 'Kumulatif' },
                  { id: 'kategori', label: 'Kategori' },
                ] as { id: FinanceChartMode; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFinanceMode(tab.id)}
                  className={`relative px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    financeMode === tab.id
                      ? 'text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {financeMode === tab.id && (
                    <motion.span
                      layoutId="finance-chart-tab"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 bg-white dark:bg-slate-800 rounded-md shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              ))}
            </div>
          </div>

          {financeMode === 'bulanan' && (
            <div className="flex items-center gap-4 mb-2 text-xs">
              <button
                type="button"
                onClick={() => setShowTerimaan((v) => !v)}
                className={`inline-flex items-center gap-1.5 font-medium transition-opacity ${
                  showTerimaan ? 'opacity-100 text-emerald-700 dark:text-emerald-400' : 'opacity-40 text-slate-500'
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" />
                Terimaan
              </button>
              <button
                type="button"
                onClick={() => setShowBelanja((v) => !v)}
                className={`inline-flex items-center gap-1.5 font-medium transition-opacity ${
                  showBelanja ? 'opacity-100 text-fuchsia-700 dark:text-fuchsia-400' : 'opacity-40 text-slate-500'
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-xs bg-fuchsia-600" />
                Belanja
              </button>
            </div>
          )}

          <div className="h-56 w-full mt-auto">
            <ResponsiveContainer width="100%" height="100%">
              {financeMode === 'bulanan' ? (
                <AreaChart
                  data={monthlyKewangan}
                  margin={{ top: 8, right: 10, left: -12, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="gradTerimaan" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0.01} />
                    </linearGradient>
                    <linearGradient id="gradBelanja" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#C026D3" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#C026D3" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" vertical={false} />
                  <XAxis dataKey="bulan" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      return (
                        <StudioTooltipContainer
                          label={`Bulan ${label}`}
                          rows={payload.map((p) => ({
                            name: String(p.name),
                            value: formatRM(Number(p.value ?? 0)),
                            color: String(p.color),
                          }))}
                        />
                      );
                    }}
                  />
                  {showTerimaan && (
                    <Area
                      type="monotone"
                      dataKey="Terimaan"
                      stroke="#059669"
                      strokeWidth={2.2}
                      fill="url(#gradTerimaan)"
                      activeDot={{ r: 5 }}
                      animationDuration={450}
                    />
                  )}
                  {showBelanja && (
                    <Area
                      type="monotone"
                      dataKey="Belanja"
                      stroke="#C026D3"
                      strokeWidth={2.2}
                      fill="url(#gradBelanja)"
                      activeDot={{ r: 5 }}
                      animationDuration={450}
                    />
                  )}
                </AreaChart>
              ) : financeMode === 'kumulatif' ? (
                <AreaChart
                  data={monthlyKewangan}
                  margin={{ top: 8, right: 10, left: -12, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="gradBaki" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" vertical={false} />
                  <XAxis dataKey="bulan" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      return (
                        <StudioTooltipContainer
                          label={`Baki Akhir ${label}`}
                          rows={[
                            {
                              name: 'Baki Kumulatif',
                              value: formatRM(Number(payload[0].value ?? 0)),
                              color: '#2563EB',
                            },
                          ]}
                        />
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="Baki"
                    stroke="#2563EB"
                    strokeWidth={2.5}
                    fill="url(#gradBaki)"
                    activeDot={{ r: 5 }}
                    animationDuration={450}
                  />
                </AreaChart>
              ) : (
                <BarChart
                  data={categorySpend}
                  layout="vertical"
                  margin={{ top: 8, right: 16, left: 16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis
                    type="category"
                    dataKey="kategori"
                    width={78}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(148,163,184,0.1)' }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const row = payload[0].payload as (typeof categorySpend)[number];
                      return (
                        <StudioTooltipContainer
                          label={row.kategori}
                          rows={[
                            {
                              name: 'Jumlah Belanja',
                              value: formatRM(row.Belanja),
                              color: row.color,
                            },
                          ]}
                        />
                      );
                    }}
                  />
                  <Bar dataKey="Belanja" radius={[0, 6, 6, 0]} maxBarSize={24} animationDuration={450}>
                    {categorySpend.map((entry) => (
                      <Cell key={entry.kategori} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </StudioPanel>
      </div>

      {/* Expandable Live Student Drill-Down when Cross-Filtered */}
      <AnimatePresence>
        {hasCrossFilter && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: PREMIUM_EASE }}
            className="bg-white/95 dark:bg-[#111827]/90 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Senarai Murid Ditapis ({scopedMurid.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Paparan pantas hasil pilihan pada carta analitik
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('murid')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                Buka Modul Murid
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
            {scopedMurid.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                Tiada murid sepadan dengan gabungan tapisan ini.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                      <th className="px-5 py-2.5 font-semibold">Nama Murid</th>
                      <th className="px-4 py-2.5 font-semibold">Tingkatan & Kelas</th>
                      <th className="px-4 py-2.5 font-semibold">Status</th>
                      <th className="px-4 py-2.5 font-semibold">Tahap PBD</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {scopedMurid.slice(0, 8).map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                          {m.nama}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                          Tingkatan {m.tingkatan} · {m.kelas}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                          {m.status}
                        </td>
                        <td className="px-4 py-2.5 font-mono-tabular font-semibold text-blue-700 dark:text-blue-400">
                          {m.pencapaianPBD}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Program Progress & Budget Utilization Strip */}
      <StudioPanel delay={0.18} className="p-5 space-y-5">
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Kemajuan Pelaksanaan & Penggunaan Bajet Program ({academicYearLabel})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Perbandingan program selesai berbanding jumlah dirancang dan kadar belanja setiap program
              </p>
            </div>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 font-mono-tabular tabular-nums">
              {stats.programSelesai} / {stats.programDirancang} selesai ({stats.progressPct}%)
            </div>
          </div>
          <div
            className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
            role="progressbar"
            aria-valuenow={stats.progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Kemajuan pelaksanaan program"
          >
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${stats.progressPct}%` }}
              transition={{ duration: 0.7, ease: PREMIUM_EASE }}
              className="h-full bg-gradient-to-r from-blue-600 via-fuchsia-600 to-emerald-600 rounded-full"
            />
          </div>
        </div>

        {programBudgetRows.length > 0 && (
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3.5">
            {programBudgetRows.map((p) => {
              const barPct = Math.min(100, p.pct);
              const overBudget = p.sebenar > p.bajet && p.bajet > 0;
              return (
                <div key={p.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {p.nama}
                    </span>
                    <span
                      className={`font-mono-tabular shrink-0 ${
                        overBudget
                          ? 'text-rose-600 dark:text-rose-400 font-semibold'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {p.pct}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${barPct}%` }}
                      transition={{ duration: 0.55, ease: PREMIUM_EASE }}
                      className={`h-full rounded-full ${
                        overBudget
                          ? 'bg-rose-600'
                          : p.status === 'Selesai'
                            ? 'bg-emerald-600'
                            : 'bg-blue-600'
                      }`}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular tabular-nums">
                    {formatRM(p.sebenar)} / {formatRM(p.bajet)} · {p.status}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </StudioPanel>

      {/* Bottom 2 Columns: Upcoming Programs & Activity Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Programs with Interactive Timeframe Switcher */}
        <StudioPanel delay={0.2} className="p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Program Akan Datang
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pemantauan takwim aktiviti Unit Seni Visual
              </p>
            </div>
            <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900/90 self-start">
              {(
                [
                  { id: '7d', label: '7 Hari' },
                  { id: '30d', label: '30 Hari' },
                  { id: 'all', label: 'Semua' },
                ] as { id: ProgramWindow; label: string }[]
              ).map((win) => (
                <button
                  key={win.id}
                  type="button"
                  onClick={() => setProgramWindow(win.id)}
                  className={`relative px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    programWindow === win.id
                      ? 'text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {programWindow === win.id && (
                    <motion.span
                      layoutId="program-window-tab"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 bg-white dark:bg-slate-800 rounded-md shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{win.label}</span>
                </button>
              ))}
            </div>
          </div>

          {filteredPrograms.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400 my-auto">
              Tiada program aktif dalam julat tempoh dipilih.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredPrograms.slice(0, 6).map((p) => (
                <li
                  key={p.id}
                  className="py-3 flex items-start justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {p.nama}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {formatDateMY(p.tarikhMula)} · {p.tempat} · {p.guruBertanggungjawab}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold font-mono-tabular tabular-nums whitespace-nowrap shrink-0 ${
                      p.daysLeft <= 7 && p.daysLeft >= 0
                        ? 'text-amber-700 dark:text-amber-400'
                        : p.daysLeft < 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-blue-700 dark:text-blue-400'
                    }`}
                  >
                    {p.daysLeft === 0
                      ? 'Hari ini'
                      : p.daysLeft < 0
                        ? `${Math.abs(p.daysLeft)}h lepas`
                        : `${p.daysLeft} hari lagi`}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="pt-3 mt-auto border-t border-slate-100 dark:border-slate-800/80 flex justify-end">
            <button
              type="button"
              onClick={() => onNavigate('program')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              Urus Semua Program
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </StudioPanel>

        {/* Recent Activity Log with Interactive Filter */}
        <StudioPanel delay={0.24} className="p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Log Aktiviti Ringkas
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Rekod masa nyata perubahan data
              </p>
            </div>
            <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900/90 self-start">
              {(
                [
                  { id: 'semua', label: 'Semua' },
                  { id: 'Tambah', label: 'Tambah' },
                  { id: 'Sunting', label: 'Sunting' },
                  { id: 'Padam', label: 'Padam' },
                ] as { id: LogFilter; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLogFilter(item.id)}
                  className={`relative px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    logFilter === item.id
                      ? 'text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {logFilter === item.id && (
                    <motion.span
                      layoutId="log-filter-tab"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 bg-white dark:bg-slate-800 rounded-md shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          {filteredLogs.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400 my-auto">
              Tiada aktiviti bagi kategori dipilih.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredLogs.map((log) => (
                <li
                  key={log.id}
                  className="py-2.5 flex items-start justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {log.tindakan === 'Tambah' || log.tindakan === 'Import' ? (
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <Clock
                        className="w-4 h-4 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm text-slate-900 dark:text-slate-100 leading-snug">
                        {log.butiran}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {log.userName} · {log.tindakan} ({log.modul})
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono-tabular tabular-nums whitespace-nowrap shrink-0">
                    {log.createdAt?.toDate
                      ? log.createdAt.toDate().toLocaleDateString('ms-MY')
                      : 'Baru sahaja'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </StudioPanel>
      </div>
    </div>
  );
}
