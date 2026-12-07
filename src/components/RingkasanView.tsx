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
  Award,
  CalendarClock,
  CheckCircle2,
  Clock,
  FilterX,
  GraduationCap,
  Plus,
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
import {
  getStpmGradeBand,
  isCemerlangStpm,
  isLulusPenuhStpm,
  type AktivitiLogRecord,
  type GredSTPM,
  type GuruRecord,
  type KewanganRecord,
  type ModuleId,
  type MuridRecord,
  type PenggalSTPM,
  type ProgramRecord,
  type StpmGradeBand,
  type UserRole,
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
  penggalLabel?: string;
  onNavigate: (mod: ModuleId) => void;
  onQuickAdd: (mod: 'murid' | 'program' | 'kewangan') => void;
}

const GRADE_BAND_META: { band: StpmGradeBand; short: string; color: string }[] = [
  { band: 'A / A-', short: 'A / A-', color: '#C026D3' },
  { band: 'B+ / B / B-', short: 'B', color: '#2563EB' },
  { band: 'C+ / C', short: 'C', color: '#059669' },
  { band: 'C- / D+ / D', short: 'C- / D', color: '#D97706' },
  { band: 'F', short: 'F', color: '#E11D48' },
  { band: 'TH', short: 'TH', color: '#64748B' },
];

function getGradeTextClass(gred: GredSTPM): string {
  if (gred === 'A' || gred === 'A-') return 'text-fuchsia-700 dark:text-fuchsia-400';
  if (gred === 'B+' || gred === 'B' || gred === 'B-') return 'text-blue-700 dark:text-blue-400';
  if (gred === 'C+' || gred === 'C') return 'text-emerald-700 dark:text-emerald-400';
  if (gred === 'C-' || gred === 'D+' || gred === 'D') return 'text-amber-700 dark:text-amber-400';
  if (gred === 'F') return 'text-rose-700 dark:text-rose-400';
  return 'text-slate-500 dark:text-slate-400';
}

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

type StudentChartMode = 'penggal' | 'kertas' | 'pbs';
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
  penggalLabel,
  onNavigate,
  onQuickAdd,
}: RingkasanViewProps) {
  const canCreate = userRole === 'admin' || userRole === 'guru';

  // Interactive Analytics State
  const [selectedPenggalChart, setSelectedPenggalChart] = useState<PenggalSTPM | null>(null);
  const [selectedGradeBand, setSelectedGradeBand] = useState<StpmGradeBand | null>(null);
  const [hoveredGradeIdx, setHoveredGradeIdx] = useState<number | null>(null);
  const [studentMode, setStudentMode] = useState<StudentChartMode>('penggal');
  const [financeMode, setFinanceMode] = useState<FinanceChartMode>('bulanan');
  const [showTerimaan, setShowTerimaan] = useState(true);
  const [showBelanja, setShowBelanja] = useState(true);
  const [programWindow, setProgramWindow] = useState<ProgramWindow>('30d');
  const [logFilter, setLogFilter] = useState<LogFilter>('semua');

  const hasCrossFilter = selectedPenggalChart !== null || selectedGradeBand !== null;

  // Cross-filtered student subset
  const scopedMurid = useMemo(() => {
    return murid.filter((m) => {
      if (selectedPenggalChart !== null && m.penggal !== selectedPenggalChart) return false;
      if (selectedGradeBand !== null && getStpmGradeBand(m.gredSTPM) !== selectedGradeBand) {
        return false;
      }
      return true;
    });
  }, [murid, selectedPenggalChart, selectedGradeBand]);

  const muridForGrades = useMemo(() => {
    return selectedPenggalChart === null
      ? murid
      : murid.filter((m) => m.penggal === selectedPenggalChart);
  }, [murid, selectedPenggalChart]);

  const muridForStudentChart = useMemo(() => {
    return selectedGradeBand === null
      ? murid
      : murid.filter((m) => getStpmGradeBand(m.gredSTPM) === selectedGradeBand);
  }, [murid, selectedGradeBand]);

  const stats = useMemo(() => {
    const aktif = murid.filter((m) => m.status === 'Aktif').length;
    const ulangan = murid.filter((m) => m.status === 'Calon Ulangan').length;
    const dinilaiList = murid.filter((m) => m.gredSTPM !== 'TH');
    const dinilai = dinilaiList.length;
    const cemerlang = dinilaiList.filter((m) => isCemerlangStpm(m.gredSTPM)).length;
    const lulusPenuh = dinilaiList.filter((m) => isLulusPenuhStpm(m.gredSTPM)).length;
    const lulusPenuhPct = dinilai > 0 ? Math.round((lulusPenuh / dinilai) * 100) : 0;
    const gpmp =
      dinilai > 0
        ? Math.round(
            (dinilaiList.reduce((acc, m) => acc + (Number(m.ngmp) || 0), 0) / dinilai) * 100
          ) / 100
        : 0;
    const pbsSiap = murid.filter(
      (m) => m.statusPBS === 'Selesai' || m.statusPBS === 'Disahkan'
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
      aktif,
      ulangan,
      dinilai,
      cemerlang,
      lulusPenuh,
      lulusPenuhPct,
      gpmp,
      pbsSiap,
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

  const scopedGpmp = useMemo(() => {
    const graded = muridForGrades.filter((m) => m.gredSTPM !== 'TH');
    if (graded.length === 0) return null;
    return graded.reduce((acc, m) => acc + (Number(m.ngmp) || 0), 0) / graded.length;
  }, [muridForGrades]);

  // Student breakdown data according to active segmented tab
  const studentBreakdown = useMemo<
    {
      label: string;
      fullLabel: string;
      rawValue: string | number;
      nilai: number;
      extraInfo: string;
      color: string;
    }[]
  >(() => {
    if (studentMode === 'penggal') {
      const penggalNames: Record<PenggalSTPM, string> = {
        1: 'Penggal 1 (970/1)',
        2: 'Penggal 2 (970/2)',
        3: 'Penggal 3 (970/3 PBS)',
      };
      return ([1, 2, 3] as PenggalSTPM[]).map((p) => {
        const subset = muridForStudentChart.filter((m) => m.penggal === p);
        const graded = subset.filter((m) => m.gredSTPM !== 'TH');
        const avgGpmp =
          graded.length > 0
            ? (graded.reduce((s, m) => s + m.ngmp, 0) / graded.length).toFixed(2)
            : '-';
        return {
          label: `P${p}`,
          fullLabel: penggalNames[p],
          rawValue: p,
          nilai: subset.length,
          extraInfo: `${subset.length} calon · GPMP ${avgGpmp}`,
          color: p === 1 ? '#2563EB' : p === 2 ? '#C026D3' : '#059669',
        };
      });
    }
    if (studentMode === 'kertas') {
      const calcAvg = (vals: (number | null)[]) => {
        const valid = vals.filter((v): v is number => v !== null && Number.isFinite(v));
        if (valid.length === 0) return { avg: 0, count: 0 };
        const sum = valid.reduce((a, b) => a + b, 0);
        return { avg: Math.round((sum / valid.length) * 10) / 10, count: valid.length };
      };
      const r1 = calcAvg(muridForStudentChart.map((m) => m.markahP1));
      const r2 = calcAvg(muridForStudentChart.map((m) => m.markahP2));
      const r3 = calcAvg(muridForStudentChart.map((m) => m.markahP3));
      return [
        {
          label: '970/1',
          fullLabel: '970/1 Apresiasi Seni Visual (40%)',
          rawValue: 'p1',
          nilai: r1.avg,
          extraInfo: r1.count > 0 ? `${r1.avg.toFixed(1)}% (${r1.count} calon)` : 'Tiada markah',
          color: '#2563EB',
        },
        {
          label: '970/2',
          fullLabel: '970/2 Lukisan (30%)',
          rawValue: 'p2',
          nilai: r2.avg,
          extraInfo: r2.count > 0 ? `${r2.avg.toFixed(1)}% (${r2.count} calon)` : 'Tiada markah',
          color: '#C026D3',
        },
        {
          label: '970/3',
          fullLabel: '970/3 Penghasilan Karya / PBS (30%)',
          rawValue: 'p3',
          nilai: r3.avg,
          extraInfo: r3.count > 0 ? `${r3.avg.toFixed(1)}% (${r3.count} calon)` : 'Tiada markah',
          color: '#059669',
        },
      ];
    }
    const pbsDefs: { label: string; status: MuridRecord['statusPBS']; color: string }[] = [
      { label: 'Belum', status: 'Belum Mula', color: '#64748B' },
      { label: 'Proses', status: 'Dalam Proses', color: '#D97706' },
      { label: 'Selesai', status: 'Selesai', color: '#2563EB' },
      { label: 'Disahkan', status: 'Disahkan', color: '#059669' },
    ];
    return pbsDefs.map((d) => {
      const cnt = muridForStudentChart.filter((m) => m.statusPBS === d.status).length;
      return {
        label: d.label,
        fullLabel: `PBS 970/3: ${d.status}`,
        rawValue: d.status,
        nilai: cnt,
        extraInfo: `${cnt} calon`,
        color: d.color,
      };
    });
  }, [muridForStudentChart, studentMode]);

  const gradeDistribution = useMemo(() => {
    return GRADE_BAND_META.map((meta) => ({
      name: meta.band,
      short: meta.short,
      value: muridForGrades.filter((m) => getStpmGradeBand(m.gredSTPM) === meta.band).length,
      color: meta.color,
    })).filter((item) => item.value > 0);
  }, [muridForGrades]);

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
              PTE SMK Salaping, Kota Marudu · STPM Seni Visual (970) · Sesi {academicYearLabel}
              {penggalLabel ? ` · ${penggalLabel}` : ''}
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
              Tambah Pelajar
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
              Calon STPM (970)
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
            <span>{stats.aktif} aktif · {stats.ulangan} ulangan</span>
            <span className="text-blue-700 dark:text-blue-400 font-medium">
              {stats.lulusPenuhPct}% lulus penuh
            </span>
          </div>
        </SpotlightCard>

        <SpotlightCard
          tone="magenta"
          delay={0.06}
          onClick={() => onNavigate('analisis')}
          className="p-5 hover:border-fuchsia-400/80 dark:hover:border-fuchsia-500/70 group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Purata GPMP (970)
            </span>
            <Award className="w-4 h-4 text-fuchsia-700 dark:text-fuchsia-400 transition-transform duration-200 group-hover:scale-110" aria-hidden="true" />
          </div>
          <div className="flex items-baseline justify-between mt-2.5">
            <AnimatedNumber
              value={stats.gpmp}
              format={(v) => v.toFixed(2)}
              className="text-3xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular tabular-nums"
            />
            <ArrowUpRight className="w-4 h-4 text-slate-400 opacity-0 -translate-x-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0" aria-hidden="true" />
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span>{stats.dinilai} dinilai · {stats.pbsSiap} PBS siap</span>
            <span className="text-fuchsia-700 dark:text-fuchsia-400 font-medium">
              {stats.cemerlang} A/A-
            </span>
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
              Program &amp; Guru Unit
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
            <span>{stats.totalGuru} guru · {stats.programSelesai} selesai</span>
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
              {selectedPenggalChart !== null && (
                <span>Penggal {selectedPenggalChart}</span>
              )}
              {selectedPenggalChart !== null && selectedGradeBand !== null && (
                <span aria-hidden="true">·</span>
              )}
              {selectedGradeBand !== null && <span>Gred {selectedGradeBand}</span>}
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular font-semibold">
                {scopedMurid.length} pelajar sepadan
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedPenggalChart(null);
                setSelectedGradeBand(null);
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
        {/* STPM Penggal / Kertas 970 / PBS Chart (4 cols) */}
        <StudioPanel delay={0.08} className="lg:col-span-4 p-5 flex flex-col">
          <div className="flex flex-col gap-3 mb-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Analitik Penggal &amp; Kertas 970
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {studentMode === 'penggal'
                    ? 'Klik bar P1–P3 untuk tapis taburan gred'
                    : studentMode === 'kertas'
                      ? 'Purata markah (%) setiap kertas STPM'
                      : 'Kemajuan kerja kursus PBS 970/3'}
                </p>
              </div>
            </div>

            <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900/90 self-start">
              {(
                [
                  { id: 'penggal', label: 'Penggal' },
                  { id: 'kertas', label: 'Kertas 970' },
                  { id: 'pbs', label: 'PBS 970/3' },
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
                  allowDecimals={studentMode === 'kertas'}
                  domain={studentMode === 'kertas' ? [0, 100] : [0, 'auto']}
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
                            name: studentMode === 'kertas' ? 'Purata' : 'Bilangan',
                            value: item.extraInfo,
                            color: item.color,
                          },
                        ]}
                      />
                    );
                  }}
                />
                <Bar
                  dataKey="nilai"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={46}
                  animationDuration={450}
                  onClick={(barData) => {
                    const payload = (barData as { payload?: { rawValue?: string | number } })
                      ?.payload;
                    if (
                      studentMode === 'penggal' &&
                      (payload?.rawValue === 1 ||
                        payload?.rawValue === 2 ||
                        payload?.rawValue === 3)
                    ) {
                      const p = payload.rawValue as PenggalSTPM;
                      setSelectedPenggalChart((prev) => (prev === p ? null : p));
                    }
                  }}
                  className={studentMode === 'penggal' ? 'cursor-pointer' : ''}
                >
                  {studentBreakdown.map((entry) => {
                    const isSelected =
                      studentMode === 'penggal' && selectedPenggalChart === entry.rawValue;
                    const isDimmed =
                      studentMode === 'penggal' &&
                      selectedPenggalChart !== null &&
                      selectedPenggalChart !== entry.rawValue;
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

        {/* STPM Grade Band Interactive Donut Chart (3 cols) */}
        <StudioPanel delay={0.12} className="lg:col-span-3 p-5 flex flex-col">
          <div className="mb-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Taburan Gred STPM
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Klik julat gred untuk lihat senarai calon
            </p>
          </div>

          {gradeDistribution.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 text-center px-4">
              Tiada data gred STPM bagi tapisan semasa.
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-between">
              <div className="relative h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={gradeDistribution}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={74}
                      paddingAngle={3}
                      animationDuration={450}
                      onMouseEnter={(_, idx) => setHoveredGradeIdx(idx)}
                      onMouseLeave={() => setHoveredGradeIdx(null)}
                      onClick={(slice) => {
                        if (slice?.name) {
                          const band = slice.name as StpmGradeBand;
                          setSelectedGradeBand((prev) => (prev === band ? null : band));
                        }
                      }}
                      className="cursor-pointer outline-none"
                    >
                      {gradeDistribution.map((entry, idx) => {
                        const isDimmed =
                          (selectedGradeBand !== null && selectedGradeBand !== entry.name) ||
                          (hoveredGradeIdx !== null && hoveredGradeIdx !== idx);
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
                        const item = payload[0].payload as (typeof gradeDistribution)[number];
                        const pct =
                          muridForGrades.length > 0
                            ? Math.round((item.value / muridForGrades.length) * 100)
                            : 0;
                        return (
                          <StudioTooltipContainer
                            label={`Gred ${item.name}`}
                            rows={[
                              {
                                name: 'Bilangan',
                                value: `${item.value} calon (${pct}%)`,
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
                    {selectedGradeBand
                      ? gradeDistribution.find((d) => d.name === selectedGradeBand)?.value ?? 0
                      : scopedGpmp !== null
                        ? scopedGpmp.toFixed(2)
                        : muridForGrades.length}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {selectedGradeBand
                      ? selectedGradeBand
                      : scopedGpmp !== null
                        ? 'GPMP'
                        : 'calon'}
                  </span>
                </div>
              </div>

              {/* Interactive Legend Controls */}
              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                {gradeDistribution.map((item) => {
                  const active = selectedGradeBand === item.name;
                  return (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() =>
                        setSelectedGradeBand((prev) => (prev === item.name ? null : item.name))
                      }
                      className={`inline-flex items-center gap-1.5 text-xs transition-opacity ${
                        selectedGradeBand && !active ? 'opacity-40' : 'opacity-100'
                      } ${active ? 'font-semibold text-slate-900 dark:text-white underline underline-offset-4' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'}`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{item.short}</span>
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
                  Senarai Pelajar STPM Ditapis ({scopedMurid.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Paparan pantas hasil pilihan pada carta analitik 970
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('murid')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                Buka Modul Pelajar
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
            {scopedMurid.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                Tiada pelajar sepadan dengan gabungan tapisan ini.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                      <th className="px-5 py-2.5 font-semibold">Nama Pelajar</th>
                      <th className="px-3 py-2.5 font-semibold">Penggal &amp; Kelas</th>
                      <th className="px-3 py-2.5 font-semibold text-right">970/1</th>
                      <th className="px-3 py-2.5 font-semibold text-right">970/2</th>
                      <th className="px-3 py-2.5 font-semibold text-right">970/3</th>
                      <th className="px-3 py-2.5 font-semibold text-right">Skor (%)</th>
                      <th className="px-3 py-2.5 font-semibold text-center">Gred / NGMP</th>
                      <th className="px-4 py-2.5 font-semibold">PBS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {scopedMurid.slice(0, 10).map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-2.5 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {m.nama}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          P{m.penggal} · {m.kelas}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums text-slate-600 dark:text-slate-300">
                          {m.markahP1 === null ? '-' : m.markahP1}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums text-slate-600 dark:text-slate-300">
                          {m.markahP2 === null ? '-' : m.markahP2}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums text-slate-600 dark:text-slate-300">
                          {m.markahP3 === null ? '-' : m.markahP3}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {m.markahKeseluruhan === null ? '-' : `${m.markahKeseluruhan.toFixed(1)}%`}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-center font-mono-tabular tabular-nums font-semibold whitespace-nowrap ${getGradeTextClass(m.gredSTPM)}`}
                        >
                          {m.gredSTPM === 'TH' ? 'TH' : `${m.gredSTPM} (${m.ngmp.toFixed(2)})`}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {m.statusPBS}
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
                    {p.penggal} · {formatRM(p.sebenar)} / {formatRM(p.bajet)} · {p.status}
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
                      {p.penggal} · {formatDateMY(p.tarikhMula)} · {p.tempat} · {p.guruBertanggungjawab}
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
                    {log.createdAt
                      ? new Date(log.createdAt).toLocaleDateString('ms-MY')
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
