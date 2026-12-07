import { useMemo, useState, type FormEvent } from 'react';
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
  CheckCircle2,
  Clock,
  Compass,
  FileSpreadsheet,
  Pencil,
  Plus,
  Printer,
  Search,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import {
  buildStrategikTemplate,
  buildSwotTemplate,
  downloadCsvFile,
} from '../data/stpmTemplates';
import {
  AnimatedNumber,
  SpotlightCard,
  StudioPanel,
  StudioTooltipContainer,
} from './MotionPrimitives';
import { SchoolBadge } from './SchoolBadge';
import { UnitSyncNotice } from './UnitSyncNotice';
import type {
  MuridRecord,
  ProgramRecord,
  StrategikRecord,
  StrategikStatus,
  StrategikTeras,
  SwotKuadran,
  SwotRecord,
  UnitStorageMode,
  UserRole,
} from '../types/panitia';

interface PelanStrategikViewProps {
  items: StrategikRecord[];
  swotItems: SwotRecord[];
  murid: MuridRecord[];
  programs: ProgramRecord[];
  loading: boolean;
  userRole: UserRole;
  currentUid: string;
  defaultYear: number;
  academicYearLabel: string;
  storageMode: UnitStorageMode;
  hasPendingLocalRows: boolean;
  localRowCount: number;
  onCreateStrategik: (data: Record<string, unknown>) => Promise<void>;
  onUpdateStrategik: (id: string, data: Record<string, unknown>) => Promise<void>;
  onDeleteStrategik: (id: string, label: string) => Promise<void>;
  onLoadStrategikTemplate: (rows: Record<string, unknown>[]) => Promise<void>;
  onCreateSwot: (data: Record<string, unknown>) => Promise<void>;
  onUpdateSwot: (id: string, data: Record<string, unknown>) => Promise<void>;
  onDeleteSwot: (id: string, label: string) => Promise<void>;
  onLoadSwotTemplate: (rows: Record<string, unknown>[]) => Promise<void>;
  onSyncLocal: () => Promise<void>;
  onRefresh: () => Promise<void>;
}

const TERAS_OPTIONS: StrategikTeras[] = [
  'Kurikulum & Peperiksaan',
  'PBS 970/3 & Studio',
  'Kemenjadian & Pameran',
  'Kompetensi Guru',
];

const STATUS_OPTIONS: StrategikStatus[] = [
  'Belum Mula',
  'Di Landasan',
  'Perlu Perhatian',
  'Capai',
];

const TERAS_COLOR: Record<StrategikTeras, string> = {
  'Kurikulum & Peperiksaan': '#2563EB',
  'PBS 970/3 & Studio': '#C026D3',
  'Kemenjadian & Pameran': '#059669',
  'Kompetensi Guru': '#D97706',
};

const SWOT_META: Record<
  SwotKuadran,
  { title: string; subtitle: string; codeClass: string }
> = {
  S: {
    title: 'Kekuatan (Strengths)',
    subtitle: 'Faktor dalaman positif unit & sekolah',
    codeClass: 'text-emerald-700 dark:text-emerald-400',
  },
  W: {
    title: 'Kelemahan (Weaknesses)',
    subtitle: 'Kekangan dalaman yang perlu ditangani',
    codeClass: 'text-amber-700 dark:text-amber-400',
  },
  O: {
    title: 'Peluang (Opportunities)',
    subtitle: 'Sokongan & jaringan luaran yang boleh dimanfaatkan',
    codeClass: 'text-blue-700 dark:text-blue-400',
  },
  T: {
    title: 'Ancaman (Threats)',
    subtitle: 'Risiko atau cabaran persekitaran luaran',
    codeClass: 'text-rose-700 dark:text-rose-400',
  },
};

function renderStatusText(st: StrategikStatus) {
  if (st === 'Capai') {
    return (
      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Capai
      </span>
    );
  }
  if (st === 'Di Landasan') {
    return (
      <span className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 font-medium whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Di Landasan
      </span>
    );
  }
  if (st === 'Perlu Perhatian') {
    return (
      <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400 font-medium whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Perlu Perhatian
      </span>
    );
  }
  return (
    <span className="text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap">
      Belum Mula
    </span>
  );
}

type ActiveTab = 'strategik' | 'taktikal' | 'swot';

export function PelanStrategikView({
  items,
  swotItems,
  murid,
  programs,
  loading,
  userRole,
  currentUid,
  defaultYear,
  academicYearLabel,
  storageMode,
  hasPendingLocalRows,
  localRowCount,
  onCreateStrategik,
  onUpdateStrategik,
  onDeleteStrategik,
  onLoadStrategikTemplate,
  onCreateSwot,
  onUpdateSwot,
  onDeleteSwot,
  onLoadSwotTemplate,
  onSyncLocal,
  onRefresh,
}: PelanStrategikViewProps) {
  const canCreate = userRole === 'admin' || userRole === 'guru';
  const [activeTab, setActiveTab] = useState<ActiveTab>('strategik');
  const [terasFilter, setTerasFilter] = useState<'all' | StrategikTeras>('all');
  const [search, setSearch] = useState('');
  const [busyTemplate, setBusyTemplate] = useState(false);

  // Modal Strategik
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StrategikRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const defaultSpan = `${defaultYear}–${defaultYear + 2}`;
  const [formState, setFormState] = useState({
    kod: 'ST-01',
    tempohPelan: defaultSpan,
    teras: 'Kurikulum & Peperiksaan' as StrategikTeras,
    isuStrategik: '',
    matlamat: '',
    objektif: '',
    kpi: '',
    tov: '',
    etr1: '',
    etr2: '',
    etr3: '',
    semasa: '',
    peratusCapai: 0,
    status: 'Belum Mula' as StrategikStatus,
    programTaktikal: '',
    kumpulanSasaran: '',
    tempohLaksana: '',
    kosSumber: '',
    pelanKontingensi: '',
    penyelaras: '',
    turutan: 1,
    tahunAkademik: defaultYear,
  });

  // Modal SWOT
  const [swotModalOpen, setSwotModalOpen] = useState(false);
  const [editingSwot, setEditingSwot] = useState<SwotRecord | null>(null);
  const [savingSwot, setSavingSwot] = useState(false);
  const [swotForm, setSwotForm] = useState({
    kuadran: 'S' as SwotKuadran,
    kod: 'S1',
    pernyataan: '',
    impak: 'Tinggi' as 'Tinggi' | 'Sederhana',
    turutan: 1,
    tahunAkademik: defaultYear,
  });

  const [confirmDelete, setConfirmDelete] = useState<{
    kind: 'strategik' | 'swot';
    id: string;
    label: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((r) => {
      if (terasFilter !== 'all' && r.teras !== terasFilter) return false;
      if (q) {
        const hay = `${r.kod} ${r.teras} ${r.isuStrategik} ${r.matlamat} ${r.kpi} ${r.programTaktikal} ${r.penyelaras}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, terasFilter, search]);

  const liveStats = useMemo(() => {
    const graded = murid.filter((m) => m.gredSTPM !== 'TH');
    const liveGpmp =
      graded.length > 0
        ? Math.round(
            (graded.reduce((sum, m) => sum + (Number(m.ngmp) || 0), 0) / graded.length) * 100
          ) / 100
        : null;
    const avgPct =
      items.length > 0
        ? Math.round(items.reduce((sum, r) => sum + (Number(r.peratusCapai) || 0), 0) / items.length)
        : 0;
    const onTrack = items.filter((r) => r.status === 'Capai' || r.status === 'Di Landasan').length;
    const alertCount = items.filter((r) => r.status === 'Perlu Perhatian').length;
    const programDone = programs.filter((p) => p.status === 'Selesai').length;
    return {
      liveGpmp,
      gradedCount: graded.length,
      avgPct,
      onTrack,
      alertCount,
      programTotal: programs.length,
      programDone,
    };
  }, [items, murid, programs]);

  const chartData = useMemo(
    () =>
      items.map((r) => ({
        kod: r.kod,
        nama: r.kpi || r.matlamat,
        teras: r.teras,
        capai: r.peratusCapai,
        status: r.status,
        color: TERAS_COLOR[r.teras],
      })),
    [items]
  );

  const canModifyStrategik = (rec: StrategikRecord) =>
    userRole === 'admin' || (userRole === 'guru' && rec.createdBy === currentUid);

  const canModifySwot = (rec: SwotRecord) =>
    userRole === 'admin' || (userRole === 'guru' && rec.createdBy === currentUid);

  const openAddStrategik = () => {
    const nextIdx = items.length + 1;
    setEditing(null);
    setFormState({
      kod: `ST-${String(nextIdx).padStart(2, '0')}`,
      tempohPelan: defaultSpan,
      teras: terasFilter === 'all' ? 'Kurikulum & Peperiksaan' : terasFilter,
      isuStrategik: '',
      matlamat: '',
      objektif: '',
      kpi: '',
      tov: '',
      etr1: '',
      etr2: '',
      etr3: '',
      semasa: '',
      peratusCapai: 0,
      status: 'Belum Mula',
      programTaktikal: '',
      kumpulanSasaran: '',
      tempohLaksana: '',
      kosSumber: '',
      pelanKontingensi: '',
      penyelaras: '',
      turutan: nextIdx,
      tahunAkademik: defaultYear,
    });
    setModalOpen(true);
  };

  const openEditStrategik = (rec: StrategikRecord) => {
    setEditing(rec);
    setFormState({
      kod: rec.kod,
      tempohPelan: rec.tempohPelan,
      teras: rec.teras,
      isuStrategik: rec.isuStrategik,
      matlamat: rec.matlamat,
      objektif: rec.objektif,
      kpi: rec.kpi,
      tov: rec.tov,
      etr1: rec.etr1,
      etr2: rec.etr2,
      etr3: rec.etr3,
      semasa: rec.semasa,
      peratusCapai: rec.peratusCapai,
      status: rec.status,
      programTaktikal: rec.programTaktikal,
      kumpulanSasaran: rec.kumpulanSasaran,
      tempohLaksana: rec.tempohLaksana,
      kosSumber: rec.kosSumber,
      pelanKontingensi: rec.pelanKontingensi,
      penyelaras: rec.penyelaras,
      turutan: rec.turutan,
      tahunAkademik: rec.tahunAkademik,
    });
    setModalOpen(true);
  };

  const handleSubmitStrategik = async (e: FormEvent) => {
    e.preventDefault();
    if (!formState.matlamat.trim()) return;
    setSaving(true);
    try {
      if (editing) {
        await onUpdateStrategik(editing.id, formState);
      } else {
        await onCreateStrategik(formState);
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const openAddSwot = (q: SwotKuadran) => {
    const count = swotItems.filter((s) => s.kuadran === q).length;
    setEditingSwot(null);
    setSwotForm({
      kuadran: q,
      kod: `${q}${count + 1}`,
      pernyataan: '',
      impak: 'Tinggi',
      turutan: count + 1,
      tahunAkademik: defaultYear,
    });
    setSwotModalOpen(true);
  };

  const openEditSwot = (rec: SwotRecord) => {
    setEditingSwot(rec);
    setSwotForm({
      kuadran: rec.kuadran,
      kod: rec.kod,
      pernyataan: rec.pernyataan,
      impak: rec.impak,
      turutan: rec.turutan,
      tahunAkademik: rec.tahunAkademik,
    });
    setSwotModalOpen(true);
  };

  const handleSubmitSwot = async (e: FormEvent) => {
    e.preventDefault();
    if (!swotForm.pernyataan.trim()) return;
    setSavingSwot(true);
    try {
      if (editingSwot) {
        await onUpdateSwot(editingSwot.id, swotForm);
      } else {
        await onCreateSwot(swotForm);
      }
      setSwotModalOpen(false);
    } finally {
      setSavingSwot(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      if (confirmDelete.kind === 'strategik') {
        await onDeleteStrategik(confirmDelete.id, confirmDelete.label);
      } else {
        await onDeleteSwot(confirmDelete.id, confirmDelete.label);
      }
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleLoadFullTemplate = async () => {
    setBusyTemplate(true);
    try {
      if (items.length === 0) {
        await onLoadStrategikTemplate(
          buildStrategikTemplate(defaultYear) as unknown as Record<string, unknown>[]
        );
      }
      if (swotItems.length === 0) {
        await onLoadSwotTemplate(
          buildSwotTemplate(defaultYear) as unknown as Record<string, unknown>[]
        );
      }
    } finally {
      setBusyTemplate(false);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Kod',
      'Tempoh',
      'Teras Strategik',
      'Isu Strategik',
      'Matlamat',
      'Objektif',
      'KPI',
      'TOV',
      'ETR T1',
      'ETR T2',
      'ETR T3',
      'Semasa',
      'Pencapaian (%)',
      'Status',
      'Program Taktikal',
      'Sasaran',
      'Tempoh Laksana',
      'Kos / Sumber',
      'Penyelaras',
      'Pelan Kontingensi',
    ];
    const rows = items.map((r) => [
      r.kod,
      r.tempohPelan,
      r.teras,
      r.isuStrategik,
      r.matlamat,
      r.objektif,
      r.kpi,
      r.tov,
      r.etr1,
      r.etr2,
      r.etr3,
      r.semasa,
      `${r.peratusCapai}%`,
      r.status,
      r.programTaktikal,
      r.kumpulanSasaran,
      r.tempohLaksana,
      r.kosSumber,
      r.penyelaras,
      r.pelanKontingensi,
    ]);
    downloadCsvFile(`pelan-strategik-psv-970-${academicYearLabel.replace(/\s+/g, '-')}.csv`, [
      header,
      ...rows,
    ]);
  };

  const horizonLabel = items[0]?.tempohPelan || defaultSpan;

  return (
    <div className="space-y-6">
      {/* Official Print Header */}
      <div className="hidden print:flex items-center justify-between border-b-2 border-slate-900 pb-4 mb-4">
        <div className="flex items-center gap-3">
          <SchoolBadge className="w-14 h-14" />
          <div>
            <p className="text-xs font-semibold text-slate-600">
              PTE SMK SALAPING, KOTA MARUDU, SABAH
            </p>
            <h1 className="text-lg font-bold text-slate-900">
              Pelan Strategik, Taktikal &amp; Operasi (PSO) · Unit Seni Visual (STPM 970)
            </h1>
            <p className="text-xs text-slate-600">
              Tempoh Pelan: {horizonLabel} · Sesi {academicYearLabel}
            </p>
          </div>
        </div>
        <p className="text-xs text-slate-600 font-mono-tabular">
          Dicetak: {new Date().toLocaleDateString('ms-MY')}
        </p>
      </div>

      {/* Header */}
      <div className="no-print flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Pelan Strategik Organisasi (PSO)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Perancangan strategik 3 tahun ({horizonLabel}), sasaran TOV/ETR, pelan taktikal &amp;
            analisis SWOT · Unit Seni Visual STPM 970
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={items.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white/90 dark:bg-[#131A26] border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            Eksport CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white/90 dark:bg-[#131A26] border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Cetak PSO
          </button>
          {canCreate && activeTab !== 'swot' && (
            <button
              type="button"
              onClick={openAddStrategik}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Tambah Inisiatif
            </button>
          )}
          {canCreate && activeTab === 'swot' && (
            <button
              type="button"
              onClick={() => openAddSwot('S')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Tambah Faktor SWOT
            </button>
          )}
        </div>
      </div>

      <UnitSyncNotice
        storageMode={storageMode}
        hasPendingLocalRows={hasPendingLocalRows}
        localRowCount={localRowCount}
        userRole={userRole}
        onSyncLocal={onSyncLocal}
        onRefresh={onRefresh}
      />

      {/* 4 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SpotlightCard tone="blue" className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Purata Pencapaian KPI
          </p>
          <p className="text-2xl font-bold font-mono-tabular tabular-nums text-slate-900 dark:text-slate-100 mt-1.5">
            <AnimatedNumber value={liveStats.avgPct} format={(v) => `${Math.round(v)}%`} />
          </p>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-300"
              style={{ width: `${liveStats.avgPct}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
            Merentasi {items.length} sasaran strategik
          </p>
        </SpotlightCard>

        <SpotlightCard tone="emerald" delay={0.04} className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Capai / Di Landasan
          </p>
          <p className="text-2xl font-bold font-mono-tabular tabular-nums text-emerald-700 dark:text-emerald-400 mt-1.5">
            <AnimatedNumber value={liveStats.onTrack} />
            <span className="text-sm font-medium text-slate-400 dark:text-slate-500">
              {' '}
              / {items.length}
            </span>
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
            {liveStats.alertCount > 0 ? (
              <span className="text-rose-700 dark:text-rose-400 font-medium">
                {liveStats.alertCount} perlu perhatian segera
              </span>
            ) : (
              'Tiada isu kritikal tertunggak'
            )}
          </p>
        </SpotlightCard>

        <SpotlightCard tone="magenta" delay={0.08} className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            GPMP Semasa (Data Langsung)
          </p>
          <p className="text-2xl font-bold font-mono-tabular tabular-nums text-fuchsia-700 dark:text-fuchsia-400 mt-1.5">
            {liveStats.liveGpmp !== null ? liveStats.liveGpmp.toFixed(2) : '-'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
            {liveStats.gradedCount > 0
              ? `Daripada ${liveStats.gradedCount} calon 970 dinilai`
              : 'Belum ada markah calon dinilai'}
          </p>
        </SpotlightCard>

        <SpotlightCard tone="amber" delay={0.12} className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Pelaksanaan Program Unit
          </p>
          <p className="text-2xl font-bold font-mono-tabular tabular-nums text-amber-700 dark:text-amber-400 mt-1.5">
            {liveStats.programDone} / {liveStats.programTotal}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
            Selesai daripada modul Program · {swotItems.length} faktor SWOT
          </p>
        </SpotlightCard>
      </div>

      {/* Bar Chart Summary (visible when strategik rows exist) */}
      {items.length > 0 && activeTab !== 'swot' && (
        <StudioPanel className="p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Graf Peratus Pencapaian Inisiatif Strategik (%)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Garis rujukan 75% menandakan tahap sasaran memuaskan bagi semakan penggal
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
              {TERAS_OPTIONS.map((t) => (
                <span key={t} className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: TERAS_COLOR[t] }}
                  />
                  {t}
                </span>
              ))}
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="currentColor"
                  className="text-slate-200 dark:text-slate-800"
                  vertical={false}
                />
                <XAxis
                  dataKey="kod"
                  tick={{ fontSize: 11, fill: 'currentColor' }}
                  className="text-slate-600 dark:text-slate-400"
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: 'currentColor' }}
                  className="text-slate-500 dark:text-slate-400"
                  axisLine={false}
                  tickLine={false}
                />
                <ReferenceLine
                  y={75}
                  stroke="#059669"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload as (typeof chartData)[number];
                    return (
                      <StudioTooltipContainer
                        label={`${d.kod} · ${d.teras}`}
                        rows={[
                          { name: 'KPI', value: d.nama.slice(0, 28) },
                          { name: 'Pencapaian', value: `${d.capai}%`, color: d.color },
                          { name: 'Status', value: d.status },
                        ]}
                      />
                    );
                  }}
                />
                <Bar dataKey="capai" radius={[6, 6, 0, 0]} maxBarSize={52}>
                  {chartData.map((entry) => (
                    <Cell key={entry.kod} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </StudioPanel>
      )}

      {/* Tabs & Filters */}
      <StudioPanel className="no-print p-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100/90 dark:bg-slate-900/90 rounded-lg border border-slate-200/70 dark:border-slate-800 overflow-x-auto">
            {(
              [
                { id: 'strategik', label: 'Pelan Strategik & KPI', icon: Target },
                { id: 'taktikal', label: 'Pelan Taktikal & Operasi', icon: Compass },
                { id: 'swot', label: `Analisis SWOT (${swotItems.length})`, icon: CheckCircle2 },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === tab.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {activeTab !== 'swot' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px] sm:w-56">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari kod, isu, KPI, program..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <select
                aria-label="Tapis teras strategik"
                value={terasFilter}
                onChange={(e) => setTerasFilter(e.target.value as 'all' | StrategikTeras)}
                className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="all">Semua Teras</option>
                {TERAS_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </StudioPanel>

      {/* Main Content */}
      {loading ? (
        <StudioPanel className="p-6 space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-16 rounded-lg bg-slate-100 dark:bg-slate-800/70 animate-pulse"
            />
          ))}
        </StudioPanel>
      ) : items.length === 0 && swotItems.length === 0 ? (
        <StudioPanel className="p-10 text-center">
          <Target className="w-10 h-10 text-slate-400 dark:text-slate-500 mx-auto" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
            Pelan Strategik belum disediakan
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Bina sasaran 3 tahun (TOV &amp; ETR), pelan taktikal dan analisis SWOT sendiri, atau
            muatkan templat lengkap PSO Unit Seni Visual STPM 970 (5 inisiatif + 10 faktor SWOT).
          </p>
          {canCreate && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={openAddStrategik}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Tambah Inisiatif Pertama
              </button>
              <button
                type="button"
                disabled={busyTemplate}
                onClick={() => void handleLoadFullTemplate()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                {busyTemplate ? 'Memuatkan...' : 'Muat Templat PSO & SWOT STPM 970'}
              </button>
            </div>
          )}
        </StudioPanel>
      ) : activeTab === 'strategik' ? (
        <StudioPanel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Kod / Teras</th>
                  <th className="py-3 px-4 font-semibold min-w-[240px]">
                    Matlamat &amp; Isu Strategik
                  </th>
                  <th className="py-3 px-4 font-semibold min-w-[160px]">KPI Utama</th>
                  <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">TOV</th>
                  <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">
                    ETR {defaultYear}
                  </th>
                  <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">
                    ETR {defaultYear + 1}
                  </th>
                  <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">
                    ETR {defaultYear + 2}
                  </th>
                  <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">Semasa</th>
                  <th className="py-3 px-4 font-semibold min-w-[130px]">Kemajuan</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Status</th>
                  <th className="no-print py-3 px-4 font-semibold text-right whitespace-nowrap">
                    Urus
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filtered.map((rec) => (
                  <tr
                    key={rec.id}
                    className="align-top hover:bg-slate-50/70 dark:hover:bg-slate-800/35 transition-colors"
                  >
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-mono-tabular font-bold text-slate-900 dark:text-slate-100">
                        {rec.kod}
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {rec.teras}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-slate-900 dark:text-slate-100 leading-snug">
                        {rec.matlamat}
                      </p>
                      {rec.isuStrategik && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                          Isu: {rec.isuStrategik}
                        </p>
                      )}
                      {rec.objektif && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          Objektif: {rec.objektif}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 dark:text-slate-200 font-medium">
                      {rec.kpi || '-'}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-tabular text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {rec.tov || '-'}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-tabular text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      {rec.etr1 || '-'}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-tabular text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      {rec.etr2 || '-'}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-tabular font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">
                      {rec.etr3 || '-'}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono-tabular font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {rec.semasa || '-'}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${rec.peratusCapai}%`,
                              backgroundColor: TERAS_COLOR[rec.teras],
                            }}
                          />
                        </div>
                        <span className="font-mono-tabular text-[11px] font-semibold text-slate-700 dark:text-slate-200 w-8 text-right">
                          {rec.peratusCapai}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {renderStatusText(rec.status)}
                    </td>
                    <td className="no-print py-3.5 px-4 text-right whitespace-nowrap">
                      {canModifyStrategik(rec) ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditStrategik(rec)}
                            aria-label={`Sunting ${rec.kod}`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({
                                kind: 'strategik',
                                id: rec.id,
                                label: `${rec.kod} — ${rec.matlamat}`,
                              })
                            }
                            aria-label={`Padam ${rec.kod}`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </StudioPanel>
      ) : activeTab === 'taktikal' ? (
        <StudioPanel className="overflow-hidden">
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {filtered.map((rec) => (
              <div
                key={rec.id}
                className="p-5 hover:bg-slate-50/60 dark:hover:bg-slate-800/25 transition-colors space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                      <span className="font-semibold text-blue-700 dark:text-blue-400">
                        {rec.kod}
                      </span>{' '}
                      · <span className="font-sans">{rec.teras}</span> · {rec.tempohLaksana || 'Sepanjang Tahun'}
                    </p>
                    <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                      {rec.programTaktikal || rec.matlamat}
                    </h3>
                  </div>
                  <div className="flex items-center gap-3 text-xs shrink-0">
                    {renderStatusText(rec.status)}
                    {canModifyStrategik(rec) && (
                      <button
                        type="button"
                        onClick={() => openEditStrategik(rec)}
                        className="no-print text-blue-700 dark:text-blue-400 hover:underline font-medium"
                      >
                        Sunting
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs pt-1">
                  <div>
                    <span className="text-slate-400 dark:text-slate-500 block">
                      Kumpulan Sasaran
                    </span>
                    <span className="text-slate-700 dark:text-slate-200">
                      {rec.kumpulanSasaran || '-'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 dark:text-slate-500 block">
                      Kos &amp; Sumber Peruntukan
                    </span>
                    <span className="text-slate-700 dark:text-slate-200 font-mono-tabular">
                      {rec.kosSumber || '-'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 dark:text-slate-500 block">
                      Tanggungjawab / Penyelaras
                    </span>
                    <span className="text-slate-700 dark:text-slate-200">
                      {rec.penyelaras || '-'}
                    </span>
                  </div>
                </div>

                {rec.pelanKontingensi && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Pelan Kontingensi:
                    </span>{' '}
                    {rec.pelanKontingensi}
                  </p>
                )}
              </div>
            ))}
          </div>
        </StudioPanel>
      ) : (
        <div className="space-y-4">
          {swotItems.length === 0 && canCreate && (
            <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 rounded-xl border border-slate-200/80 dark:border-slate-700/60 bg-white/75 dark:bg-[#0C1322]/70 text-xs text-slate-600 dark:text-slate-300">
              <span>Tiada faktor SWOT direkodkan lagi.</span>
              <button
                type="button"
                disabled={busyTemplate}
                onClick={() => void handleLoadFullTemplate()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 rounded-lg hover:bg-blue-100/70 whitespace-nowrap"
              >
                {busyTemplate ? 'Memuatkan...' : 'Muat Templat SWOT PTE SMK Salaping'}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(['S', 'W', 'O', 'T'] as SwotKuadran[]).map((q) => {
              const meta = SWOT_META[q];
              const list = swotItems.filter((s) => s.kuadran === q);
              return (
                <StudioPanel key={q} className="overflow-hidden flex flex-col">
                  <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
                    <div>
                      <h2 className={`text-sm font-semibold ${meta.codeClass}`}>{meta.title}</h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {meta.subtitle}
                      </p>
                    </div>
                    {canCreate && (
                      <button
                        type="button"
                        onClick={() => openAddSwot(q)}
                        aria-label={`Tambah ${meta.title}`}
                        className="no-print p-1.5 rounded-lg text-slate-500 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {list.length === 0 ? (
                    <p className="px-5 py-6 text-xs text-slate-400 dark:text-slate-500">
                      Belum ada faktor {meta.title.toLowerCase()}.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800/80 flex-1">
                      {list.map((row) => (
                        <div
                          key={row.id}
                          className="px-5 py-3 flex items-start justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                        >
                          <div className="text-xs leading-relaxed min-w-0">
                            <span
                              className={`font-mono-tabular font-bold mr-2 ${meta.codeClass}`}
                            >
                              {row.kod}
                            </span>
                            <span className="text-slate-800 dark:text-slate-100">
                              {row.pernyataan}
                            </span>
                            <span className="block text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                              Impak: {row.impak}
                            </span>
                          </div>
                          {canModifySwot(row) && (
                            <div className="no-print flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => openEditSwot(row)}
                                aria-label={`Sunting ${row.kod}`}
                                className="p-1 rounded text-slate-400 hover:text-blue-700 dark:hover:text-blue-300"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDelete({
                                    kind: 'swot',
                                    id: row.id,
                                    label: `${row.kod}: ${row.pernyataan}`,
                                  })
                                }
                                aria-label={`Padam ${row.kod}`}
                                className="p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </StudioPanel>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal Strategik */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editing ? 'Sunting Inisiatif Strategik' : 'Tambah Inisiatif Strategik'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSubmitStrategik(e)} className="p-5 space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Kod *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={20}
                    value={formState.kod}
                    onChange={(e) => setFormState((s) => ({ ...s, kod: e.target.value }))}
                    placeholder="ST-01"
                    className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Teras Strategik
                  </label>
                  <select
                    value={formState.teras}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, teras: e.target.value as StrategikTeras }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {TERAS_OPTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Tempoh Pelan
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={formState.tempohPelan}
                    onChange={(e) => setFormState((s) => ({ ...s, tempohPelan: e.target.value }))}
                    placeholder={defaultSpan}
                    className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Matlamat Strategik *
                </label>
                <input
                  type="text"
                  required
                  maxLength={250}
                  value={formState.matlamat}
                  onChange={(e) => setFormState((s) => ({ ...s, matlamat: e.target.value }))}
                  placeholder="Meningkatkan pencapaian GPMP STPM Seni Visual (970)..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Isu Strategik
                  </label>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={formState.isuStrategik}
                    onChange={(e) => setFormState((s) => ({ ...s, isuStrategik: e.target.value }))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Objektif
                  </label>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={formState.objektif}
                    onChange={(e) => setFormState((s) => ({ ...s, objektif: e.target.value }))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Petunjuk Prestasi Utama (KPI)
                  </label>
                  <input
                    type="text"
                    maxLength={180}
                    value={formState.kpi}
                    onChange={(e) => setFormState((s) => ({ ...s, kpi: e.target.value }))}
                    placeholder="Contoh: Purata GPMP STPM 970 / % Lulus Penuh (≥ C)"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Status
                  </label>
                  <select
                    value={formState.status}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, status: e.target.value as StrategikStatus }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    TOV
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={formState.tov}
                    onChange={(e) => setFormState((s) => ({ ...s, tov: e.target.value }))}
                    placeholder="2.48"
                    className="w-full px-2.5 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    ETR {defaultYear}
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={formState.etr1}
                    onChange={(e) => setFormState((s) => ({ ...s, etr1: e.target.value }))}
                    placeholder="2.70"
                    className="w-full px-2.5 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    ETR {defaultYear + 1}
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={formState.etr2}
                    onChange={(e) => setFormState((s) => ({ ...s, etr2: e.target.value }))}
                    placeholder="2.82"
                    className="w-full px-2.5 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    ETR {defaultYear + 2}
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={formState.etr3}
                    onChange={(e) => setFormState((s) => ({ ...s, etr3: e.target.value }))}
                    placeholder="2.95"
                    className="w-full px-2.5 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Semasa
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={formState.semasa}
                    onChange={(e) => setFormState((s) => ({ ...s, semasa: e.target.value }))}
                    placeholder="2.65"
                    className="w-full px-2.5 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Capai (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={formState.peratusCapai}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        peratusCapai: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                      }))
                    }
                    className="w-full px-2.5 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Butiran Pelan Taktikal &amp; Operasi
                </p>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Program / Projek Taktikal
                  </label>
                  <input
                    type="text"
                    maxLength={250}
                    value={formState.programTaktikal}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, programTaktikal: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Kumpulan Sasaran
                    </label>
                    <input
                      type="text"
                      maxLength={160}
                      value={formState.kumpulanSasaran}
                      onChange={(e) =>
                        setFormState((s) => ({ ...s, kumpulanSasaran: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Penyelaras / Tanggungjawab
                    </label>
                    <input
                      type="text"
                      maxLength={140}
                      value={formState.penyelaras}
                      onChange={(e) => setFormState((s) => ({ ...s, penyelaras: e.target.value }))}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Tempoh Pelaksanaan
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={formState.tempohLaksana}
                      onChange={(e) =>
                        setFormState((s) => ({ ...s, tempohLaksana: e.target.value }))
                      }
                      placeholder="Contoh: Februari – April"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Kos &amp; Sumber
                    </label>
                    <input
                      type="text"
                      maxLength={140}
                      value={formState.kosSumber}
                      onChange={(e) => setFormState((s) => ({ ...s, kosSumber: e.target.value }))}
                      placeholder="RM 500 · PCG T6"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Pelan Kontingensi
                  </label>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={formState.pelanKontingensi}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, pelanKontingensi: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg"
                >
                  {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Tambah Inisiatif'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal SWOT */}
      {swotModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingSwot ? 'Sunting Faktor SWOT' : 'Tambah Faktor SWOT'}
              </h2>
              <button
                type="button"
                onClick={() => setSwotModalOpen(false)}
                aria-label="Tutup"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSubmitSwot(e)} className="p-5 space-y-4 text-sm">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Kuadran
                  </label>
                  <select
                    value={swotForm.kuadran}
                    onChange={(e) => {
                      const q = e.target.value as SwotKuadran;
                      setSwotForm((s) => ({
                        ...s,
                        kuadran: q,
                        kod: editingSwot ? s.kod : `${q}${swotItems.filter((x) => x.kuadran === q).length + 1}`,
                      }));
                    }}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="S">S — Kekuatan</option>
                    <option value="W">W — Kelemahan</option>
                    <option value="O">O — Peluang</option>
                    <option value="T">T — Ancaman</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Kod
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={12}
                    value={swotForm.kod}
                    onChange={(e) => setSwotForm((s) => ({ ...s, kod: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Tahap Impak
                  </label>
                  <select
                    value={swotForm.impak}
                    onChange={(e) =>
                      setSwotForm((s) => ({
                        ...s,
                        impak: e.target.value as 'Tinggi' | 'Sederhana',
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="Tinggi">Tinggi</option>
                    <option value="Sederhana">Sederhana</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Pernyataan Faktor *
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={250}
                  value={swotForm.pernyataan}
                  onChange={(e) => setSwotForm((s) => ({ ...s, pernyataan: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setSwotModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingSwot}
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg"
                >
                  {savingSwot ? 'Menyimpan...' : editingSwot ? 'Simpan Perubahan' : 'Tambah Faktor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Padam Rekod {confirmDelete.kind === 'strategik' ? 'Pelan Strategik' : 'SWOT'}?
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Padam{' '}
              <span className="font-semibold text-slate-900 dark:text-white">
                {confirmDelete.label}
              </span>
              ?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 text-xs font-medium text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-60 rounded-lg"
              >
                {deleting ? 'Memadam...' : 'Padam'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
