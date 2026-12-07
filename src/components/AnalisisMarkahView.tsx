import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Award,
  BarChart3,
  CheckCircle2,
  Download,
  FilterX,
  Pencil,
  Printer,
  Search,
  Target,
  TrendingUp,
  UserPlus,
} from 'lucide-react';
import {
  isCemerlangStpm,
  isLulusPenuhStpm,
  scoreToStpmGrade,
  STPM_GRADE_SCALE,
  type GredSTPM,
  type MuridRecord,
  type MuridStatus,
  type UserRole,
} from '../types/panitia';
import {
  AnimatedNumber,
  PREMIUM_EASE,
  SpotlightCard,
  StudioPanel,
  StudioTooltipContainer,
} from './MotionPrimitives';
import { SchoolBadge } from './SchoolBadge';

interface AnalisisMarkahViewProps {
  murid: MuridRecord[];
  loading: boolean;
  userRole: UserRole;
  currentUid: string;
  academicYearLabel: string;
  penggalLabel?: string;
  onEditMurid: (item: MuridRecord) => void;
  onAddMurid: () => void;
}

type PaperScope = 'overall' | 'p1' | 'p2' | 'p3';
type CompareMode = 'kelas' | 'kertas' | 'jantina';
type MatrixTab = 'gred' | 'kelas' | 'kertas';
type StudentTierTab = 'semua' | 'cemerlang' | 'sempadan' | 'intervensi' | 'th';

const PAPER_META: Record<
  PaperScope,
  { short: string; label: string; weightLabel: string; code: string }
> = {
  overall: {
    short: 'Keseluruhan',
    label: 'Skor Keseluruhan Berwajaran (970)',
    weightLabel: '40% + 30% + 30%',
    code: '970',
  },
  p1: {
    short: '970/1',
    label: 'Kertas 1 — Apresiasi Seni Visual',
    weightLabel: 'Wajaran 40%',
    code: '970/1',
  },
  p2: {
    short: '970/2',
    label: 'Kertas 2 — Lukisan (Amali)',
    weightLabel: 'Wajaran 30%',
    code: '970/2',
  },
  p3: {
    short: '970/3 PBS',
    label: 'Kertas 3 — Penghasilan Karya (PBS)',
    weightLabel: 'Wajaran 30%',
    code: '970/3',
  },
};

const GRADE_RANGES: Record<GredSTPM, string> = {
  A: '80 – 100',
  'A-': '75 – 79.9',
  'B+': '70 – 74.9',
  B: '65 – 69.9',
  'B-': '60 – 64.9',
  'C+': '55 – 59.9',
  C: '50 – 54.9',
  'C-': '45 – 49.9',
  'D+': '40 – 44.9',
  D: '35 – 39.9',
  F: '0 – 34.9',
  TH: 'Tiada Markah',
};

const ALL_GRADES_ORDER: GredSTPM[] = [
  'A',
  'A-',
  'B+',
  'B',
  'B-',
  'C+',
  'C',
  'C-',
  'D+',
  'D',
  'F',
  'TH',
];

function getGradeColor(gred: GredSTPM): string {
  if (gred === 'A' || gred === 'A-') return '#C026D3';
  if (gred === 'B+' || gred === 'B' || gred === 'B-') return '#2563EB';
  if (gred === 'C+' || gred === 'C') return '#059669';
  if (gred === 'C-' || gred === 'D+' || gred === 'D') return '#D97706';
  if (gred === 'F') return '#E11D48';
  return '#64748B';
}

function getGradeTextClass(gred: GredSTPM): string {
  if (gred === 'A' || gred === 'A-') return 'text-fuchsia-700 dark:text-fuchsia-400';
  if (gred === 'B+' || gred === 'B' || gred === 'B-') return 'text-blue-700 dark:text-blue-400';
  if (gred === 'C+' || gred === 'C') return 'text-emerald-700 dark:text-emerald-400';
  if (gred === 'C-' || gred === 'D+' || gred === 'D') return 'text-amber-700 dark:text-amber-400';
  if (gred === 'F') return 'text-rose-700 dark:text-rose-400';
  return 'text-slate-500 dark:text-slate-400';
}

function getGradeMeta(gred: GredSTPM): { ngmp: number; taraf: string } {
  if (gred === 'TH') return { ngmp: 0, taraf: 'Belum Dinilai' };
  const found = STPM_GRADE_SCALE.find((b) => b.gred === gred);
  return found ? { ngmp: found.ngmp, taraf: found.taraf } : { ngmp: 0, taraf: 'Gagal' };
}

function getScoreForPaper(m: MuridRecord, scope: PaperScope): number | null {
  if (scope === 'p1') return m.markahP1;
  if (scope === 'p2') return m.markahP2;
  if (scope === 'p3') return m.markahP3;
  return m.markahKeseluruhan;
}

function evaluateForPaper(
  m: MuridRecord,
  scope: PaperScope
): { score: number | null; gred: GredSTPM; ngmp: number; taraf: string } {
  const score = getScoreForPaper(m, scope);
  if (score === null || !Number.isFinite(score)) {
    return { score: null, gred: 'TH', ngmp: 0, taraf: 'Belum Dinilai' };
  }
  if (scope === 'overall') {
    const meta = getGradeMeta(m.gredSTPM);
    return { score, gred: m.gredSTPM, ngmp: m.ngmp, taraf: meta.taraf };
  }
  const { gredSTPM, ngmp, taraf } = scoreToStpmGrade(score);
  return { score, gred: gredSTPM, ngmp, taraf };
}

function computeMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const raw = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  return Math.round(raw * 10) / 10;
}

function computeStdDev(values: number[], mean: number): number | null {
  if (values.length === 0) return null;
  const variance =
    values.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / values.length;
  return Math.round(Math.sqrt(variance) * 10) / 10;
}

function formatMark(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return '-';
  return val.toFixed(1).replace(/\.0$/, '');
}

/**
 * Elakkan suntikan formula CSV (Excel/Sheets) dan petik aksara khas dengan selamat.
 */
function escapeCsvCell(raw: string | number | null | undefined): string {
  const str = String(raw ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function isLulusSebahagian(gred: GredSTPM): boolean {
  return gred === 'C-' || gred === 'D+' || gred === 'D';
}

export function AnalisisMarkahView({
  murid,
  loading,
  userRole,
  currentUid,
  academicYearLabel,
  penggalLabel,
  onEditMurid,
  onAddMurid,
}: AnalisisMarkahViewProps) {
  const [paperScope, setPaperScope] = useState<PaperScope>('overall');
  const [selectedKelas, setSelectedKelas] = useState<string>('__all__');
  const [selectedStatus, setSelectedStatus] = useState<'__all__' | MuridStatus>('__all__');
  const [selectedJantina, setSelectedJantina] = useState<'__all__' | 'Lelaki' | 'Perempuan'>(
    '__all__'
  );
  const [selectedGrade, setSelectedGrade] = useState<GredSTPM | null>(null);
  const [compareMode, setCompareMode] = useState<CompareMode>('kelas');
  const [matrixTab, setMatrixTab] = useState<MatrixTab>('gred');
  const [tierTab, setTierTab] = useState<StudentTierTab>('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [targetGpmp, setTargetGpmp] = useState<number>(() => {
    if (typeof window === 'undefined') return 2.75;
    const saved = Number(localStorage.getItem('panitia-psv-target-gpmp'));
    return Number.isFinite(saved) && saved >= 0 && saved <= 4 ? saved : 2.75;
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('panitia-psv-target-gpmp', targetGpmp.toFixed(2));
    }
  }, [targetGpmp]);

  const canCreate = userRole === 'admin' || userRole === 'guru';
  const canEditRow = (row: MuridRecord) =>
    userRole === 'admin' || (userRole === 'guru' && row.createdBy === currentUid);

  const distinctClasses = useMemo(() => {
    const set = new Set<string>();
    for (const m of murid) {
      const k = m.kelas.trim();
      if (k) set.add(k);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ms'));
  }, [murid]);

  // Reset selected kelas if no longer present after global year/penggal change
  useEffect(() => {
    if (selectedKelas !== '__all__' && !distinctClasses.includes(selectedKelas)) {
      setSelectedKelas('__all__');
    }
  }, [distinctClasses, selectedKelas]);

  // Filtered student pool (before clickable grade cross-filter)
  const scopedStudents = useMemo(() => {
    return murid.filter((m) => {
      if (selectedKelas !== '__all__' && m.kelas.trim() !== selectedKelas) return false;
      if (selectedStatus !== '__all__' && m.status !== selectedStatus) return false;
      if (selectedJantina !== '__all__' && m.jantina !== selectedJantina) return false;
      return true;
    });
  }, [murid, selectedKelas, selectedStatus, selectedJantina]);

  const evaluatedStudents = useMemo(() => {
    return scopedStudents.map((m) => {
      const ev = evaluateForPaper(m, paperScope);
      return {
        record: m,
        score: ev.score,
        gred: ev.gred,
        ngmp: ev.ngmp,
        taraf: ev.taraf,
      };
    });
  }, [scopedStudents, paperScope]);

  // Core KPI metrics for active paperScope
  const summary = useMemo(() => {
    const total = evaluatedStudents.length;
    const graded = evaluatedStudents.filter((e) => e.score !== null);
    const scores = graded.map((e) => e.score as number);
    const dinilai = graded.length;
    const thCount = total - dinilai;

    const avgScore =
      dinilai > 0 ? Math.round((scores.reduce((a, b) => a + b, 0) / dinilai) * 10) / 10 : 0;
    const medianScore = computeMedian(scores);
    const maxScore = dinilai > 0 ? Math.max(...scores) : null;
    const minScore = dinilai > 0 ? Math.min(...scores) : null;

    const gpmp =
      dinilai > 0
        ? Math.round((graded.reduce((a, e) => a + e.ngmp, 0) / dinilai) * 100) / 100
        : 0;
    const deltaEtr = dinilai > 0 ? Math.round((gpmp - targetGpmp) * 100) / 100 : null;

    const cemerlang = graded.filter((e) => isCemerlangStpm(e.gred)).length;
    const kepujian = graded.filter(
      (e) => e.gred === 'B+' || e.gred === 'B' || e.gred === 'B-'
    ).length;
    const lulusPenuh = graded.filter((e) => isLulusPenuhStpm(e.gred)).length;
    const lulusSebahagian = graded.filter((e) => isLulusSebahagian(e.gred)).length;
    const gagal = graded.filter((e) => e.gred === 'F').length;

    const lulusPenuhPct = dinilai > 0 ? Math.round((lulusPenuh / dinilai) * 1000) / 10 : 0;
    const cemerlangPct = dinilai > 0 ? Math.round((cemerlang / dinilai) * 1000) / 10 : 0;

    return {
      total,
      dinilai,
      thCount,
      avgScore,
      medianScore,
      maxScore,
      minScore,
      gpmp,
      deltaEtr,
      cemerlang,
      cemerlangPct,
      kepujian,
      lulusPenuh,
      lulusPenuhPct,
      lulusSebahagian,
      gagal,
    };
  }, [evaluatedStudents, targetGpmp]);

  // Official 12-grade distribution (A..F + TH) for active paperScope AND cross-paper counts
  const gradeRows = useMemo(() => {
    const total = scopedStudents.length;
    const gradedCount = evaluatedStudents.filter((e) => e.gred !== 'TH').length;

    return ALL_GRADES_ORDER.map((gred) => {
      const countActive = evaluatedStudents.filter((e) => e.gred === gred).length;
      const countP1 = scopedStudents.filter((m) => evaluateForPaper(m, 'p1').gred === gred).length;
      const countP2 = scopedStudents.filter((m) => evaluateForPaper(m, 'p2').gred === gred).length;
      const countP3 = scopedStudents.filter((m) => evaluateForPaper(m, 'p3').gred === gred).length;
      const countOverall = scopedStudents.filter(
        (m) => evaluateForPaper(m, 'overall').gred === gred
      ).length;
      const meta = getGradeMeta(gred);
      const pctOfGraded =
        gred === 'TH'
          ? total > 0
            ? Math.round((countActive / total) * 1000) / 10
            : 0
          : gradedCount > 0
            ? Math.round((countActive / gradedCount) * 1000) / 10
            : 0;

      return {
        gred,
        julat: GRADE_RANGES[gred],
        ngmp: meta.ngmp,
        taraf: meta.taraf,
        bil: countActive,
        pct: pctOfGraded,
        p1: countP1,
        p2: countP2,
        p3: countP3,
        overall: countOverall,
        color: getGradeColor(gred),
      };
    });
  }, [scopedStudents, evaluatedStudents]);

  // Per-paper full statistical breakdown
  const paperStats = useMemo(() => {
    const scopes: PaperScope[] = ['p1', 'p2', 'p3', 'overall'];
    return scopes.map((sc) => {
      const evs = scopedStudents.map((m) => evaluateForPaper(m, sc));
      const graded = evs.filter((e) => e.score !== null);
      const vals = graded.map((e) => e.score as number);
      const count = vals.length;
      const th = evs.length - count;
      const mean =
        count > 0 ? Math.round((vals.reduce((a, b) => a + b, 0) / count) * 10) / 10 : null;
      const median = computeMedian(vals);
      const sd = mean !== null ? computeStdDev(vals, mean) : null;
      const min = count > 0 ? Math.min(...vals) : null;
      const max = count > 0 ? Math.max(...vals) : null;
      const gpmp =
        count > 0
          ? Math.round((graded.reduce((a, e) => a + e.ngmp, 0) / count) * 100) / 100
          : null;
      const lulus = graded.filter((e) => isLulusPenuhStpm(e.gred)).length;
      const lulusPct = count > 0 ? Math.round((lulus / count) * 1000) / 10 : null;
      const cemerlang = graded.filter((e) => isCemerlangStpm(e.gred)).length;
      return {
        scope: sc,
        code: PAPER_META[sc].code,
        short: PAPER_META[sc].short,
        label: PAPER_META[sc].label,
        weight: PAPER_META[sc].weightLabel,
        count,
        th,
        mean,
        median,
        sd,
        min,
        max,
        gpmp,
        lulus,
        lulusPct,
        cemerlang,
      };
    });
  }, [scopedStudents]);

  // Per-class comparison table & chart data
  const classStats = useMemo(() => {
    const byClass = new Map<string, MuridRecord[]>();
    for (const m of scopedStudents) {
      const k = m.kelas.trim() || 'Tiada Kelas';
      const arr = byClass.get(k);
      if (arr) arr.push(m);
      else byClass.set(k, [m]);
    }

    const avgNullable = (arr: (number | null)[]) => {
      const valid = arr.filter((v): v is number => v !== null && Number.isFinite(v));
      if (valid.length === 0) return null;
      return Math.round((valid.reduce((a, b) => a + b, 0) / valid.length) * 10) / 10;
    };

    return Array.from(byClass.entries())
      .sort(([a], [b]) => a.localeCompare(b, 'ms'))
      .map(([kelas, rows]) => {
        const evs = rows.map((m) => evaluateForPaper(m, paperScope));
        const graded = evs.filter((e) => e.score !== null);
        const avgFocus = avgNullable(evs.map((e) => e.score));
        const gpmp =
          graded.length > 0
            ? Math.round((graded.reduce((a, e) => a + e.ngmp, 0) / graded.length) * 100) / 100
            : null;
        const lulus = graded.filter((e) => isLulusPenuhStpm(e.gred)).length;
        const lulusPct =
          graded.length > 0 ? Math.round((lulus / graded.length) * 1000) / 10 : null;
        const cemerlang = graded.filter((e) => isCemerlangStpm(e.gred)).length;
        const gagal = graded.filter((e) => e.gred === 'F').length;
        const deltaEtr = gpmp !== null ? Math.round((gpmp - targetGpmp) * 100) / 100 : null;

        return {
          kelas,
          total: rows.length,
          dinilai: graded.length,
          avgP1: avgNullable(rows.map((r) => r.markahP1)),
          avgP2: avgNullable(rows.map((r) => r.markahP2)),
          avgP3: avgNullable(rows.map((r) => r.markahP3)),
          avgFocus,
          gpmp,
          gpmpChart: gpmp ?? 0,
          lulusPct,
          cemerlang,
          gagal,
          deltaEtr,
        };
      });
  }, [scopedStudents, paperScope, targetGpmp]);

  // Gender comparison data
  const genderStats = useMemo(() => {
    const groups: ('Lelaki' | 'Perempuan')[] = ['Lelaki', 'Perempuan'];
    return groups.map((j) => {
      const rows = scopedStudents.filter((m) => m.jantina === j);
      const evs = rows.map((m) => evaluateForPaper(m, paperScope));
      const graded = evs.filter((e) => e.score !== null);
      const avg =
        graded.length > 0
          ? Math.round(
              (graded.reduce((a, e) => a + (e.score as number), 0) / graded.length) * 10
            ) / 10
          : 0;
      const gpmp =
        graded.length > 0
          ? Math.round((graded.reduce((a, e) => a + e.ngmp, 0) / graded.length) * 100) / 100
          : 0;
      const lulus = graded.filter((e) => isLulusPenuhStpm(e.gred)).length;
      const lulusPct = graded.length > 0 ? Math.round((lulus / graded.length) * 100) : 0;
      return {
        jantina: j,
        total: rows.length,
        dinilai: graded.length,
        avg,
        gpmp,
        lulusPct,
        color: j === 'Lelaki' ? '#2563EB' : '#C026D3',
      };
    });
  }, [scopedStudents, paperScope]);

  // Ranked student list with standard competition ranking (1, 2, 2, 4...)
  const rankedStudents = useMemo(() => {
    const sorted = [...evaluatedStudents].sort((a, b) => {
      if (a.score === null && b.score === null) {
        return a.record.nama.localeCompare(b.record.nama, 'ms');
      }
      if (a.score === null) return 1;
      if (b.score === null) return -1;
      if (b.score !== a.score) return b.score - a.score;
      return a.record.nama.localeCompare(b.record.nama, 'ms');
    });

    let lastScore: number | null = null;
    let lastRank = 0;

    return sorted.map((entry, idx) => {
      if (entry.score === null) {
        return { ...entry, rank: null as number | null };
      }
      if (lastScore === null || entry.score !== lastScore) {
        lastRank = idx + 1;
        lastScore = entry.score;
      }
      return { ...entry, rank: lastRank };
    });
  }, [evaluatedStudents]);

  const tierCounts = useMemo(() => {
    return {
      semua: rankedStudents.length,
      cemerlang: rankedStudents.filter((e) => isCemerlangStpm(e.gred)).length,
      sempadan: rankedStudents.filter((e) => isLulusSebahagian(e.gred)).length,
      intervensi: rankedStudents.filter((e) => e.gred === 'F').length,
      th: rankedStudents.filter((e) => e.gred === 'TH').length,
    };
  }, [rankedStudents]);

  const displayedStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rankedStudents.filter((entry) => {
      if (selectedGrade !== null && entry.gred !== selectedGrade) return false;
      if (tierTab === 'cemerlang' && !isCemerlangStpm(entry.gred)) return false;
      if (tierTab === 'sempadan' && !isLulusSebahagian(entry.gred)) return false;
      if (tierTab === 'intervensi' && entry.gred !== 'F') return false;
      if (tierTab === 'th' && entry.gred !== 'TH') return false;
      if (q) {
        const hit =
          entry.record.nama.toLowerCase().includes(q) ||
          entry.record.kelas.toLowerCase().includes(q) ||
          entry.gred.toLowerCase().includes(q) ||
          entry.record.statusPBS.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [rankedStudents, selectedGrade, tierTab, searchQuery]);

  const hasLocalFilters =
    selectedKelas !== '__all__' ||
    selectedStatus !== '__all__' ||
    selectedJantina !== '__all__' ||
    selectedGrade !== null;

  const resetAllFilters = () => {
    setSelectedKelas('__all__');
    setSelectedStatus('__all__');
    setSelectedJantina('__all__');
    setSelectedGrade(null);
    setTierTab('semua');
    setSearchQuery('');
  };

  const handleExportReportCsv = () => {
    const scopeTitle = `${PAPER_META[paperScope].label} | Sesi ${academicYearLabel}${
      penggalLabel ? ` | ${penggalLabel}` : ''
    }`;
    const lines: string[] = [];

    lines.push(
      [
        escapeCsvCell('LAPORAN ANALISIS MARKAH PEPERIKSAAN STPM SENI VISUAL (970)'),
        escapeCsvCell('PTE SMK Salaping, Kota Marudu, Sabah'),
      ].join(',')
    );
    lines.push([escapeCsvCell('Skop Laporan'), escapeCsvCell(scopeTitle)].join(','));
    lines.push(
      [
        escapeCsvCell('Tarikh Dijana'),
        escapeCsvCell(new Date().toLocaleDateString('ms-MY')),
      ].join(',')
    );
    lines.push('');

    // Ringkasan KPI
    lines.push(
      ['Metrik', 'Nilai'].map((h) => escapeCsvCell(h)).join(',')
    );
    lines.push([escapeCsvCell('Jumlah Calon'), escapeCsvCell(summary.total)].join(','));
    lines.push([escapeCsvCell('Calon Dinilai'), escapeCsvCell(summary.dinilai)].join(','));
    lines.push([escapeCsvCell('Tidak Hadir / Belum Dinilai (TH)'), escapeCsvCell(summary.thCount)].join(','));
    lines.push([escapeCsvCell('Purata GPMP'), escapeCsvCell(summary.dinilai > 0 ? summary.gpmp.toFixed(2) : '-')].join(','));
    lines.push([escapeCsvCell('Sasaran GPMP (ETR)'), escapeCsvCell(targetGpmp.toFixed(2))].join(','));
    lines.push([escapeCsvCell('Purata Markah (%)'), escapeCsvCell(summary.dinilai > 0 ? summary.avgScore.toFixed(1) : '-')].join(','));
    lines.push([escapeCsvCell('Median Markah (%)'), escapeCsvCell(summary.medianScore !== null ? summary.medianScore.toFixed(1) : '-')].join(','));
    lines.push([escapeCsvCell('Lulus Penuh (>= C)'), escapeCsvCell(`${summary.lulusPenuh} (${summary.lulusPenuhPct.toFixed(1)}%)`)].join(','));
    lines.push([escapeCsvCell('Cemerlang (A / A-)'), escapeCsvCell(`${summary.cemerlang} (${summary.cemerlangPct.toFixed(1)}%)`)].join(','));
    lines.push([escapeCsvCell('Gagal (F)'), escapeCsvCell(summary.gagal)].join(','));
    lines.push('');

    // Jadual Gred STPM
    lines.push(
      ['Gred', 'Julat Markah', 'NGMP', 'Taraf', '970/1', '970/2', '970/3', 'Keseluruhan', 'Skop Aktif (%)']
        .map((h) => escapeCsvCell(h))
        .join(',')
    );
    for (const r of gradeRows) {
      lines.push(
        [
          r.gred,
          r.julat,
          r.gred === 'TH' ? '-' : r.ngmp.toFixed(2),
          r.taraf,
          r.p1,
          r.p2,
          r.p3,
          r.overall,
          `${r.pct.toFixed(1)}%`,
        ]
          .map((c) => escapeCsvCell(c))
          .join(',')
      );
    }
    lines.push('');

    // Senarai Kedudukan Calon
    lines.push(
      [
        'Kedudukan',
        'Nama Pelajar',
        'Penggal',
        'Kelas',
        'Jantina',
        'Status',
        '970/1 (40%)',
        '970/2 (30%)',
        '970/3 (30%)',
        `Skor ${PAPER_META[paperScope].short} (%)`,
        'Gred',
        'NGMP',
        'Status PBS',
      ]
        .map((h) => escapeCsvCell(h))
        .join(',')
    );
    for (const row of rankedStudents) {
      lines.push(
        [
          row.rank ?? '-',
          row.record.nama,
          `Penggal ${row.record.penggal}`,
          row.record.kelas,
          row.record.jantina,
          row.record.status,
          row.record.markahP1 ?? '',
          row.record.markahP2 ?? '',
          row.record.markahP3 ?? '',
          row.score !== null ? row.score.toFixed(1) : '',
          row.gred,
          row.gred === 'TH' ? '' : row.ngmp.toFixed(2),
          row.record.statusPBS,
        ]
          .map((c) => escapeCsvCell(c))
          .join(',')
      );
    }

    const csv = '\uFEFF' + lines.join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `analisis-markah-stpm-970-${paperScope}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Memuatkan analisis markah">
        <div className="h-16 rounded-xl bg-white/80 dark:bg-[#0C1322]/75 border border-slate-200 dark:border-slate-800 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-32 rounded-xl bg-white/80 dark:bg-[#0C1322]/75 border border-slate-200 dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-80 rounded-xl bg-white/80 dark:bg-[#0C1322]/75 border border-slate-200 dark:border-slate-800 animate-pulse" />
          <div className="lg:col-span-5 h-80 rounded-xl bg-white/80 dark:bg-[#0C1322]/75 border border-slate-200 dark:border-slate-800 animate-pulse" />
        </div>
        <div className="h-72 rounded-xl bg-white/80 dark:bg-[#0C1322]/75 border border-slate-200 dark:border-slate-800 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Print-only Official Exam Post-Mortem Header */}
      <div className="hidden print-only border-b-2 border-slate-900 pb-3 mb-4">
        <div className="flex items-center gap-4">
          <SchoolBadge className="w-16 h-16" />
          <div>
            <p className="text-xs font-semibold text-slate-600">
              PTE SMK Salaping, Peti Surat 550, 89108 Kota Marudu, Sabah
            </p>
            <h1 className="text-xl font-bold text-slate-900 mt-0.5">
              Laporan Analisis Markah Peperiksaan — STPM Seni Visual (970)
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              {PAPER_META[paperScope].label} · Sesi {academicYearLabel}
              {penggalLabel ? ` · ${penggalLabel}` : ''} · Sasaran GPMP (ETR):{' '}
              {targetGpmp.toFixed(2)} · Dicetak pada {new Date().toLocaleDateString('ms-MY')}
            </p>
          </div>
        </div>
      </div>

      {/* Page Header & Report Actions */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 no-print">
        <div>
          <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
            STPM Seni Visual (970) · Sesi {academicYearLabel}
            {penggalLabel ? ` · ${penggalLabel}` : ''}
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5 text-balance">
            Analisis Markah Peperiksaan
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
            Post-mortem gred rasmi MPM, perbandingan GPMP mengikut kelas dan kertas 970/1–970/3,
            pencapaian berbanding sasaran (ETR), serta senarai kedudukan dan fokus intervensi calon.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportReportCsv}
            disabled={scopedStudents.length === 0}
            className="glass-control inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/80 disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Eksport Laporan CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={scopedStudents.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            Cetak Laporan
          </button>
        </div>
      </div>

      {/* Empty State when no student records exist for current global session/penggal */}
      {murid.length === 0 ? (
        <StudioPanel className="px-6 py-16 text-center space-y-3">
          <div className="mx-auto w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800/80 flex items-center justify-center text-slate-500 dark:text-slate-400">
            <BarChart3 className="w-6 h-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Tiada rekod markah untuk dianalisis
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            Tambahkan rekod pelajar dan markah peperiksaan 970/1, 970/2 atau 970/3 bagi sesi{' '}
            {academicYearLabel}
            {penggalLabel ? ` (${penggalLabel})` : ''} untuk menjana analisis GPMP, taburan gred
            serta senarai intervensi secara automatik.
          </p>
          {canCreate && (
            <div className="pt-2">
              <button
                type="button"
                onClick={onAddMurid}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                Tambah Pelajar &amp; Markah
              </button>
            </div>
          )}
        </StudioPanel>
      ) : (
        <>
          {/* Filter & Paper Scope Toolbar */}
          <div className="studio-panel bg-white/82 dark:bg-[#0C1322]/78 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/60 rounded-xl p-4 space-y-3 no-print">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              {/* Paper Scope Segmented Control */}
              <div
                role="tablist"
                aria-label="Fokus kertas peperiksaan"
                className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900/90 overflow-x-auto max-w-full"
              >
                {(['overall', 'p1', 'p2', 'p3'] as PaperScope[]).map((sc) => {
                  const active = paperScope === sc;
                  return (
                    <button
                      key={sc}
                      role="tab"
                      aria-selected={active}
                      type="button"
                      onClick={() => {
                        setPaperScope(sc);
                        setSelectedGrade(null);
                      }}
                      className={`relative px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        active
                          ? 'text-slate-900 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="analisis-paper-tab"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 bg-white dark:bg-slate-800 rounded-md shadow-xs"
                        />
                      )}
                      <span className="relative z-10">{PAPER_META[sc].short}</span>
                    </button>
                  );
                })}
              </div>

              {/* Right Filters + Target GPMP (ETR) */}
              <div className="flex flex-wrap items-center gap-2.5">
                <label htmlFor="analisis-kelas" className="sr-only">
                  Tapis mengikut kelas
                </label>
                <select
                  id="analisis-kelas"
                  value={selectedKelas}
                  onChange={(e) => setSelectedKelas(e.target.value)}
                  className="glass-control min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="__all__">Semua Kelas</option>
                  {distinctClasses.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>

                <label htmlFor="analisis-status" className="sr-only">
                  Tapis mengikut status calon
                </label>
                <select
                  id="analisis-status"
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value as '__all__' | MuridStatus)}
                  className="glass-control min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="__all__">Semua Status</option>
                  <option value="Aktif">Aktif</option>
                  <option value="Calon Ulangan">Calon Ulangan</option>
                  <option value="Berpindah">Berpindah</option>
                </select>

                <label htmlFor="analisis-jantina" className="sr-only">
                  Tapis mengikut jantina
                </label>
                <select
                  id="analisis-jantina"
                  value={selectedJantina}
                  onChange={(e) =>
                    setSelectedJantina(e.target.value as '__all__' | 'Lelaki' | 'Perempuan')
                  }
                  className="glass-control min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="__all__">Semua Jantina</option>
                  <option value="Lelaki">Lelaki</option>
                  <option value="Perempuan">Perempuan</option>
                </select>

                <div className="inline-flex items-center gap-2 min-h-[38px] px-3 py-1 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <Target
                    className="w-3.5 h-3.5 text-fuchsia-600 dark:text-fuchsia-400 shrink-0"
                    aria-hidden="true"
                  />
                  <label
                    htmlFor="etr-gpmp-input"
                    className="text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap"
                  >
                    Sasaran ETR:
                  </label>
                  <input
                    id="etr-gpmp-input"
                    type="number"
                    min={0}
                    max={4}
                    step={0.05}
                    value={targetGpmp}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) {
                        setTargetGpmp(Math.min(4, Math.max(0, Math.round(val * 100) / 100)));
                      }
                    }}
                    className="w-16 bg-transparent text-xs font-mono-tabular tabular-nums font-semibold text-slate-900 dark:text-slate-100 focus:outline-none text-right"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400">
              <span>
                Fokus aktif: <strong className="text-slate-800 dark:text-slate-200">{PAPER_META[paperScope].label}</strong>
                {' · '}
                {PAPER_META[paperScope].weightLabel}
                {' · '}
                <span className="font-mono-tabular tabular-nums">
                  {summary.dinilai}/{summary.total} calon dinilai
                </span>
              </span>
              {hasLocalFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1.5 text-blue-700 dark:text-blue-400 font-medium hover:underline whitespace-nowrap"
                >
                  <FilterX className="w-3.5 h-3.5" aria-hidden="true" />
                  Reset Tapisan
                </button>
              )}
            </div>
          </div>

          {/* 4 KPI Spotlight Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <SpotlightCard tone="magenta" delay={0.02} className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  GPMP ({PAPER_META[paperScope].short})
                </span>
                <Award className="w-4 h-4 text-fuchsia-700 dark:text-fuchsia-400" aria-hidden="true" />
              </div>
              <div className="flex items-baseline justify-between mt-2.5">
                {summary.dinilai > 0 ? (
                  <AnimatedNumber
                    value={summary.gpmp}
                    format={(v) => v.toFixed(2)}
                    className="text-3xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular tabular-nums"
                  />
                ) : (
                  <span className="text-3xl font-bold text-slate-400 font-mono-tabular">-</span>
                )}
                <span className="text-xs font-mono-tabular tabular-nums text-slate-500 dark:text-slate-400">
                  ETR {targetGpmp.toFixed(2)}
                </span>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs tabular-nums">
                <span className="text-slate-500 dark:text-slate-400">
                  {summary.dinilai} dinilai · {summary.thCount} TH
                </span>
                {summary.deltaEtr !== null ? (
                  <span
                    className={`font-semibold font-mono-tabular ${
                      summary.deltaEtr >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {summary.deltaEtr > 0
                      ? `+${summary.deltaEtr.toFixed(2)} atasi`
                      : summary.deltaEtr < 0
                        ? `${summary.deltaEtr.toFixed(2)} bawah`
                        : 'Tepat ETR'}
                  </span>
                ) : (
                  <span className="text-slate-400">Belum dinilai</span>
                )}
              </div>
            </SpotlightCard>

            <SpotlightCard tone="blue" delay={0.06} className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Purata &amp; Median Skor
                </span>
                <TrendingUp className="w-4 h-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
              </div>
              <div className="flex items-baseline justify-between mt-2.5">
                {summary.dinilai > 0 ? (
                  <AnimatedNumber
                    value={summary.avgScore}
                    format={(v) => `${v.toFixed(1)}%`}
                    className="text-3xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular tabular-nums"
                  />
                ) : (
                  <span className="text-3xl font-bold text-slate-400 font-mono-tabular">-</span>
                )}
                <span className="text-xs font-mono-tabular tabular-nums text-slate-500 dark:text-slate-400">
                  Med {summary.medianScore !== null ? `${summary.medianScore.toFixed(1)}%` : '-'}
                </span>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono-tabular tabular-nums">
                <span>Maks: {summary.maxScore !== null ? `${formatMark(summary.maxScore)}%` : '-'}</span>
                <span>Min: {summary.minScore !== null ? `${formatMark(summary.minScore)}%` : '-'}</span>
              </div>
            </SpotlightCard>

            <SpotlightCard tone="emerald" delay={0.1} className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Lulus Penuh (≥ C / 2.00)
                </span>
                <CheckCircle2
                  className="w-4 h-4 text-emerald-700 dark:text-emerald-400"
                  aria-hidden="true"
                />
              </div>
              <div className="flex items-baseline justify-between mt-2.5">
                {summary.dinilai > 0 ? (
                  <AnimatedNumber
                    value={summary.lulusPenuhPct}
                    format={(v) => `${v.toFixed(1)}%`}
                    className="text-3xl font-bold text-emerald-700 dark:text-emerald-400 font-mono-tabular tabular-nums"
                  />
                ) : (
                  <span className="text-3xl font-bold text-slate-400 font-mono-tabular">-</span>
                )}
                <span className="text-xs font-mono-tabular tabular-nums text-slate-600 dark:text-slate-300">
                  {summary.lulusPenuh}/{summary.dinilai} calon
                </span>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs tabular-nums">
                <span className="text-amber-700 dark:text-amber-400">
                  {summary.lulusSebahagian} sebahagian
                </span>
                <span className="text-rose-700 dark:text-rose-400 font-medium">
                  {summary.gagal} gagal (F)
                </span>
              </div>
            </SpotlightCard>

            <SpotlightCard
              tone={summary.gagal > 0 ? 'amber' : 'blue'}
              delay={0.14}
              onClick={() => {
                setTierTab(summary.gagal > 0 ? 'intervensi' : 'cemerlang');
                setSelectedGrade(null);
              }}
              className="p-5 hover:border-blue-400/80 dark:hover:border-blue-500/70"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Cemerlang (A / A-)
                </span>
                {summary.gagal > 0 ? (
                  <AlertTriangle
                    className="w-4 h-4 text-amber-600 dark:text-amber-400"
                    aria-hidden="true"
                  />
                ) : (
                  <Award className="w-4 h-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                )}
              </div>
              <div className="flex items-baseline justify-between mt-2.5">
                <AnimatedNumber
                  value={summary.cemerlang}
                  className="text-3xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular tabular-nums"
                />
                <span className="text-xs font-mono-tabular tabular-nums text-fuchsia-700 dark:text-fuchsia-400 font-semibold">
                  {summary.dinilai > 0 ? `${summary.cemerlangPct.toFixed(1)}%` : '-'}
                </span>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                <span>Kepujian (B): {summary.kepujian}</span>
                <span className="text-blue-700 dark:text-blue-400 font-medium">
                  {summary.gagal > 0 ? 'Semak intervensi' : 'Lihat cemerlang'}
                </span>
              </div>
            </SpotlightCard>
          </div>

          {/* Active Grade Cross-Filter Bar */}
          <AnimatePresence>
            {selectedGrade !== null && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: PREMIUM_EASE }}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-blue-50/90 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/80 text-xs no-print"
              >
                <div className="text-blue-900 dark:text-blue-200">
                  <span className="font-semibold">Tapisan gred aktif:</span> Gred{' '}
                  <span className="font-mono-tabular font-bold">{selectedGrade}</span> (
                  {GRADE_RANGES[selectedGrade]}) ·{' '}
                  <span className="font-mono-tabular font-semibold">
                    {displayedStudents.length} calon
                  </span>{' '}
                  dipaparkan pada jadual kedudukan di bawah.
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedGrade(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-medium hover:bg-blue-100/70 dark:hover:bg-blue-900/50 transition-colors whitespace-nowrap"
                >
                  <FilterX className="w-3.5 h-3.5" aria-hidden="true" />
                  Tunjuk Semua Gred
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Primary Interactive Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Full 12-Grade Official STPM Histogram (7 cols) */}
            <StudioPanel delay={0.08} className="lg:col-span-7 p-5 flex flex-col">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Taburan Gred Rasmi STPM (A – F &amp; TH)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Skop: {PAPER_META[paperScope].short} · Klik mana-mana bar gred untuk tapis
                    senarai calon
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-xs bg-[#C026D3]" />A
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-xs bg-[#2563EB]" />B
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-xs bg-[#059669]" />C
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-xs bg-[#D97706]" />C-/D
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-xs bg-[#E11D48]" />F
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-xs bg-[#64748B]" />TH
                  </span>
                </div>
              </div>

              <div className="h-64 w-full mt-auto">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={gradeRows}
                    margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(148,163,184,0.22)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="gred"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(148,163,184,0.1)' }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const row = payload[0].payload as (typeof gradeRows)[number];
                        return (
                          <StudioTooltipContainer
                            label={`Gred ${row.gred} · ${row.taraf}`}
                            rows={[
                              { name: 'Julat Markah', value: row.julat },
                              {
                                name: 'NGMP',
                                value: row.gred === 'TH' ? '-' : row.ngmp.toFixed(2),
                              },
                              {
                                name: 'Bilangan',
                                value: `${row.bil} calon (${row.pct.toFixed(1)}%)`,
                                color: row.color,
                              },
                            ]}
                          />
                        );
                      }}
                    />
                    <Bar
                      dataKey="bil"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={36}
                      animationDuration={420}
                      className="cursor-pointer"
                      onClick={(barData) => {
                        const gred = (barData as { payload?: { gred?: GredSTPM } })?.payload?.gred;
                        if (gred) {
                          setSelectedGrade((prev) => (prev === gred ? null : gred));
                        }
                      }}
                    >
                      {gradeRows.map((entry) => {
                        const isDimmed = selectedGrade !== null && selectedGrade !== entry.gred;
                        return (
                          <Cell
                            key={entry.gred}
                            fill={entry.color}
                            fillOpacity={isDimmed ? 0.25 : 0.95}
                          />
                        );
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </StudioPanel>

            {/* Comparative Analytics Chart (5 cols) */}
            <StudioPanel delay={0.12} className="lg:col-span-5 p-5 flex flex-col">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Perbandingan Prestasi
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {compareMode === 'kelas'
                      ? `GPMP mengikut kelas berbanding ETR (${targetGpmp.toFixed(2)})`
                      : compareMode === 'kertas'
                        ? 'Purata, maksimum & minimum markah (%)'
                        : `GPMP mengikut jantina berbanding ETR (${targetGpmp.toFixed(2)})`}
                  </p>
                </div>

                <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900/90 self-start shrink-0">
                  {(
                    [
                      { id: 'kelas', label: 'Kelas' },
                      { id: 'kertas', label: 'Kertas' },
                      { id: 'jantina', label: 'Jantina' },
                    ] as { id: CompareMode; label: string }[]
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCompareMode(tab.id)}
                      className={`relative px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        compareMode === tab.id
                          ? 'text-slate-900 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {compareMode === tab.id && (
                        <motion.span
                          layoutId="analisis-compare-tab"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 bg-white dark:bg-slate-800 rounded-md shadow-xs"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-64 w-full mt-auto">
                <ResponsiveContainer width="100%" height="100%">
                  {compareMode === 'kelas' ? (
                    <BarChart
                      data={classStats}
                      margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(148,163,184,0.22)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="kelas"
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[0, 4]}
                        ticks={[0, 1, 2, 3, 4]}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <ReferenceLine
                        y={targetGpmp}
                        stroke="#C026D3"
                        strokeDasharray="4 4"
                        strokeWidth={1.6}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(148,163,184,0.1)' }}
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const c = payload[0].payload as (typeof classStats)[number];
                          return (
                            <StudioTooltipContainer
                              label={c.kelas}
                              rows={[
                                {
                                  name: 'GPMP',
                                  value: c.gpmp !== null ? c.gpmp.toFixed(2) : '-',
                                  color: c.gpmp !== null && c.gpmp >= targetGpmp ? '#059669' : '#2563EB',
                                },
                                {
                                  name: 'Purata Skor',
                                  value: c.avgFocus !== null ? `${c.avgFocus.toFixed(1)}%` : '-',
                                },
                                {
                                  name: 'Lulus Penuh',
                                  value: c.lulusPct !== null ? `${c.lulusPct.toFixed(1)}%` : '-',
                                },
                                { name: 'Calon Dinilai', value: `${c.dinilai} / ${c.total}` },
                              ]}
                            />
                          );
                        }}
                      />
                      <Bar
                        dataKey="gpmpChart"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={44}
                        animationDuration={420}
                      >
                        {classStats.map((c) => (
                          <Cell
                            key={c.kelas}
                            fill={
                              c.gpmp === null
                                ? '#64748B'
                                : c.gpmp >= targetGpmp
                                  ? '#059669'
                                  : '#2563EB'
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  ) : compareMode === 'kertas' ? (
                    <BarChart
                      data={paperStats.slice(0, 3).map((p) => ({
                        code: p.code,
                        label: p.label,
                        Min: p.min ?? 0,
                        Purata: p.mean ?? 0,
                        Maks: p.max ?? 0,
                        count: p.count,
                      }))}
                      margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(148,163,184,0.22)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="code"
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[0, 100]}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <ReferenceLine
                        y={50}
                        stroke="#059669"
                        strokeDasharray="4 4"
                        strokeWidth={1.3}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(148,163,184,0.1)' }}
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const r = payload[0].payload as {
                            label: string;
                            Min: number;
                            Purata: number;
                            Maks: number;
                            count: number;
                          };
                          return (
                            <StudioTooltipContainer
                              label={r.label}
                              rows={
                                r.count === 0
                                  ? [{ name: 'Status', value: 'Tiada markah diisi' }]
                                  : [
                                      { name: 'Maksimum', value: `${r.Maks.toFixed(1)}%`, color: '#C026D3' },
                                      { name: 'Purata', value: `${r.Purata.toFixed(1)}%`, color: '#2563EB' },
                                      { name: 'Minimum', value: `${r.Min.toFixed(1)}%`, color: '#D97706' },
                                      { name: 'Bil. Diduduki', value: `${r.count} calon` },
                                    ]
                              }
                            />
                          );
                        }}
                      />
                      <Bar dataKey="Min" fill="#D97706" radius={[4, 4, 0, 0]} maxBarSize={20} />
                      <Bar dataKey="Purata" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={20} />
                      <Bar dataKey="Maks" fill="#C026D3" radius={[4, 4, 0, 0]} maxBarSize={20} />
                    </BarChart>
                  ) : (
                    <BarChart
                      data={genderStats}
                      margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(148,163,184,0.22)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="jantina"
                        tick={{ fontSize: 12, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[0, 4]}
                        ticks={[0, 1, 2, 3, 4]}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <ReferenceLine
                        y={targetGpmp}
                        stroke="#C026D3"
                        strokeDasharray="4 4"
                        strokeWidth={1.6}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(148,163,184,0.1)' }}
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const g = payload[0].payload as (typeof genderStats)[number];
                          return (
                            <StudioTooltipContainer
                              label={`Calon ${g.jantina}`}
                              rows={[
                                { name: 'GPMP', value: g.dinilai > 0 ? g.gpmp.toFixed(2) : '-', color: g.color },
                                { name: 'Purata Skor', value: g.dinilai > 0 ? `${g.avg.toFixed(1)}%` : '-' },
                                { name: 'Lulus Penuh', value: g.dinilai > 0 ? `${g.lulusPct}%` : '-' },
                                { name: 'Bilangan', value: `${g.dinilai} / ${g.total} calon` },
                              ]}
                            />
                          );
                        }}
                      />
                      <Bar dataKey="gpmp" radius={[6, 6, 0, 0]} maxBarSize={52} animationDuration={420}>
                        {genderStats.map((g) => (
                          <Cell key={g.jantina} fill={g.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            </StudioPanel>
          </div>

          {/* Official Breakdown Matrix Tables (Gred / Kelas / Kertas) */}
          <StudioPanel delay={0.16} className="overflow-hidden print-table-wrap">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Jadual Statistik Terperinci STPM 970
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Rujukan rasmi mesyuarat unit dan laporan post-mortem peperiksaan
                </p>
              </div>

              <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900/90 self-start no-print overflow-x-auto max-w-full">
                {(
                  [
                    { id: 'gred', label: 'Matriks Gred MPM' },
                    { id: 'kelas', label: 'Ikut Kelas' },
                    { id: 'kertas', label: 'Statistik Kertas' },
                  ] as { id: MatrixTab; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMatrixTab(tab.id)}
                    className={`relative px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      matrixTab === tab.id
                        ? 'text-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {matrixTab === tab.id && (
                      <motion.span
                        layoutId="analisis-matrix-tab"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 bg-white dark:bg-slate-800 rounded-md shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {matrixTab === 'gred' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                      <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Gred</th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Julat Markah</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">NGMP</th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Taraf</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">970/1</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">970/2</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">970/3</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">
                        Aktif ({PAPER_META[paperScope].short})
                      </th>
                      <th className="px-4 py-2.5 font-semibold whitespace-nowrap min-w-[140px]">
                        Peratus (%)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {gradeRows.map((r) => {
                      const isSelected = selectedGrade === r.gred;
                      return (
                        <tr
                          key={r.gred}
                          onClick={() =>
                            setSelectedGrade((prev) => (prev === r.gred ? null : r.gred))
                          }
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-blue-50/80 dark:bg-blue-950/40'
                              : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <td
                            className={`px-4 py-2 font-mono-tabular font-bold whitespace-nowrap ${getGradeTextClass(r.gred)}`}
                          >
                            {r.gred}
                          </td>
                          <td className="px-3 py-2 font-mono-tabular text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {r.julat}
                          </td>
                          <td className="px-3 py-2 text-right font-mono-tabular tabular-nums text-slate-700 dark:text-slate-200">
                            {r.gred === 'TH' ? '-' : r.ngmp.toFixed(2)}
                          </td>
                          <td className="px-3 py-2 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {r.taraf}
                          </td>
                          <td className="px-3 py-2 text-right font-mono-tabular tabular-nums text-slate-600 dark:text-slate-300">
                            {r.p1}
                          </td>
                          <td className="px-3 py-2 text-right font-mono-tabular tabular-nums text-slate-600 dark:text-slate-300">
                            {r.p2}
                          </td>
                          <td className="px-3 py-2 text-right font-mono-tabular tabular-nums text-slate-600 dark:text-slate-300">
                            {r.p3}
                          </td>
                          <td className="px-3 py-2 text-right font-mono-tabular tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                            {r.bil}
                          </td>
                          <td className="px-4 py-2">
                            <div className="flex items-center gap-2.5">
                              <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all duration-300"
                                  style={{
                                    width: `${Math.min(100, r.pct)}%`,
                                    backgroundColor: r.color,
                                  }}
                                />
                              </div>
                              <span className="font-mono-tabular tabular-nums text-[11px] text-slate-600 dark:text-slate-300 w-11 text-right">
                                {r.pct.toFixed(1)}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50/90 dark:bg-slate-900/70 border-t border-slate-200 dark:border-slate-700 font-semibold text-slate-900 dark:text-slate-100">
                      <td colSpan={4} className="px-4 py-2.5">
                        Jumlah Calon Dinilai · GPMP Semasa:{' '}
                        <span className="font-mono-tabular text-fuchsia-700 dark:text-fuchsia-400">
                          {summary.dinilai > 0 ? summary.gpmp.toFixed(2) : '-'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums">
                        {paperStats[0].count}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums">
                        {paperStats[1].count}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums">
                        {paperStats[2].count}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums">
                        {summary.dinilai}
                      </td>
                      <td className="px-4 py-2.5 font-mono-tabular tabular-nums text-emerald-700 dark:text-emerald-400">
                        Lulus ≥ C: {summary.dinilai > 0 ? `${summary.lulusPenuhPct.toFixed(1)}%` : '-'}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}

            {matrixTab === 'kelas' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                      <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Kelas</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Calon</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Dinilai</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Min 970/1</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Min 970/2</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Min 970/3</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">
                        Purata ({PAPER_META[paperScope].short})
                      </th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">GPMP</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Beza ETR</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Lulus ≥ C</th>
                      <th className="px-4 py-2.5 font-semibold text-right whitespace-nowrap">A / A-</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {classStats.map((c) => (
                      <tr
                        key={c.kelas}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {c.kelas}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums">
                          {c.total}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums">
                          {c.dinilai}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums text-slate-600 dark:text-slate-300">
                          {c.avgP1 !== null ? `${c.avgP1.toFixed(1)}%` : '-'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums text-slate-600 dark:text-slate-300">
                          {c.avgP2 !== null ? `${c.avgP2.toFixed(1)}%` : '-'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums text-slate-600 dark:text-slate-300">
                          {c.avgP3 !== null ? `${c.avgP3.toFixed(1)}%` : '-'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {c.avgFocus !== null ? `${c.avgFocus.toFixed(1)}%` : '-'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums font-bold text-fuchsia-700 dark:text-fuchsia-400">
                          {c.gpmp !== null ? c.gpmp.toFixed(2) : '-'}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-mono-tabular tabular-nums font-semibold ${
                            c.deltaEtr === null
                              ? 'text-slate-400'
                              : c.deltaEtr >= 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {c.deltaEtr === null
                            ? '-'
                            : c.deltaEtr > 0
                              ? `+${c.deltaEtr.toFixed(2)}`
                              : c.deltaEtr.toFixed(2)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums text-emerald-700 dark:text-emerald-400">
                          {c.lulusPct !== null ? `${c.lulusPct.toFixed(1)}%` : '-'}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono-tabular tabular-nums">
                          {c.cemerlang}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {matrixTab === 'kertas' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                      <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Komponen Kertas</th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Wajaran</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Diduduki</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">TH</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Purata (%)</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Median (%)</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Sisihan Piawai</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Min</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Maks</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">GPMP</th>
                      <th className="px-4 py-2.5 font-semibold text-right whitespace-nowrap">Lulus ≥ C</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {paperStats.map((p) => (
                      <tr
                        key={p.scope}
                        className={`transition-colors ${
                          p.scope === 'overall'
                            ? 'bg-slate-50/90 dark:bg-slate-900/60 font-semibold'
                            : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="px-4 py-2.5 text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {p.label}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {p.weight}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums">
                          {p.count}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums text-slate-500">
                          {p.th}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums text-slate-900 dark:text-slate-100">
                          {p.mean !== null ? `${p.mean.toFixed(1)}%` : '-'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums text-slate-600 dark:text-slate-300">
                          {p.median !== null ? `${p.median.toFixed(1)}%` : '-'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums text-slate-600 dark:text-slate-300">
                          {p.sd !== null ? p.sd.toFixed(1) : '-'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums text-slate-600 dark:text-slate-300">
                          {p.min !== null ? formatMark(p.min) : '-'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums text-slate-600 dark:text-slate-300">
                          {p.max !== null ? formatMark(p.max) : '-'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums font-bold text-fuchsia-700 dark:text-fuchsia-400">
                          {p.gpmp !== null ? p.gpmp.toFixed(2) : '-'}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono-tabular tabular-nums text-emerald-700 dark:text-emerald-400">
                          {p.lulusPct !== null ? `${p.lulusPct.toFixed(1)}%` : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </StudioPanel>

          {/* Student Ranking & Intervention List */}
          <StudioPanel delay={0.2} className="overflow-hidden print-table-wrap">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Kedudukan Calon &amp; Fokus Intervensi ({displayedStudents.length})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Disusun mengikut markah tertinggi bagi {PAPER_META[paperScope].short}
                  </p>
                </div>

                <div className="relative w-full lg:w-64 no-print">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <label htmlFor="analisis-student-search" className="sr-only">
                    Cari nama pelajar, kelas atau gred
                  </label>
                  <input
                    id="analisis-student-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama, kelas atau gred..."
                    className="glass-control w-full min-h-[38px] pl-9 pr-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900/90 overflow-x-auto max-w-full no-print">
                {(
                  [
                    { id: 'semua', label: `Semua (${tierCounts.semua})` },
                    { id: 'cemerlang', label: `Cemerlang A/A- (${tierCounts.cemerlang})` },
                    { id: 'sempadan', label: `Garis Sempadan C-/D (${tierCounts.sempadan})` },
                    { id: 'intervensi', label: `Kritikal F (${tierCounts.intervensi})` },
                    { id: 'th', label: `Belum Dinilai (${tierCounts.th})` },
                  ] as { id: StudentTierTab; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTierTab(tab.id)}
                    className={`relative px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      tierTab === tab.id
                        ? 'text-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {tierTab === tab.id && (
                      <motion.span
                        layoutId="analisis-tier-tab"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 bg-white dark:bg-slate-800 rounded-md shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {displayedStudents.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                Tiada calon sepadan dengan kategori atau carian dipilih.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                      <th className="px-4 py-2.5 font-semibold text-center whitespace-nowrap w-14">
                        Ked.
                      </th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Nama Pelajar</th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Penggal &amp; Kelas</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">970/1</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">970/2</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">970/3</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">
                        Skor {PAPER_META[paperScope].short}
                      </th>
                      <th className="px-3 py-2.5 font-semibold text-center whitespace-nowrap">
                        Gred / NGMP
                      </th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Taraf / Fokus</th>
                      {userRole !== 'lihat' && (
                        <th className="px-4 py-2.5 font-semibold text-right whitespace-nowrap no-print">
                          Sunting
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {displayedStudents.map(({ record, score, gred, ngmp, taraf, rank }) => {
                      const editable = canEditRow(record);
                      return (
                        <tr
                          key={record.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="px-4 py-2.5 text-center font-mono-tabular tabular-nums font-semibold text-slate-600 dark:text-slate-300">
                            {rank === null ? '-' : `#${rank}`}
                          </td>
                          <td className="px-3 py-2.5 min-w-[170px]">
                            <p className="font-medium text-slate-900 dark:text-slate-100">
                              {record.nama}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {record.jantina} · {record.status} · PBS {record.statusPBS}
                            </p>
                          </td>
                          <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap font-mono-tabular">
                            P{record.penggal} · {record.kelas}
                          </td>
                          <td
                            className={`px-3 py-2.5 text-right font-mono-tabular tabular-nums ${
                              paperScope === 'p1'
                                ? 'font-semibold text-slate-900 dark:text-white'
                                : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {formatMark(record.markahP1)}
                          </td>
                          <td
                            className={`px-3 py-2.5 text-right font-mono-tabular tabular-nums ${
                              paperScope === 'p2'
                                ? 'font-semibold text-slate-900 dark:text-white'
                                : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {formatMark(record.markahP2)}
                          </td>
                          <td
                            className={`px-3 py-2.5 text-right font-mono-tabular tabular-nums ${
                              paperScope === 'p3'
                                ? 'font-semibold text-slate-900 dark:text-white'
                                : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {formatMark(record.markahP3)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono-tabular tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                            {score === null ? '-' : `${score.toFixed(1)}%`}
                          </td>
                          <td
                            className={`px-3 py-2.5 text-center font-mono-tabular tabular-nums font-bold whitespace-nowrap ${getGradeTextClass(gred)}`}
                          >
                            {gred === 'TH' ? 'TH' : `${gred} (${ngmp.toFixed(2)})`}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <span className={`font-medium ${getGradeTextClass(gred)}`}>
                              {gred === 'F'
                                ? 'Intervensi Kritikal'
                                : isLulusSebahagian(gred)
                                  ? 'Bimbingan Sempadan'
                                  : taraf}
                            </span>
                          </td>
                          {userRole !== 'lihat' && (
                            <td className="px-4 py-2.5 text-right no-print">
                              {editable ? (
                                <button
                                  type="button"
                                  onClick={() => onEditMurid(record)}
                                  aria-label={`Sunting markah ${record.nama}`}
                                  title="Sunting markah pelajar"
                                  className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                                  -
                                </span>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </StudioPanel>
        </>
      )}
    </div>
  );
}
