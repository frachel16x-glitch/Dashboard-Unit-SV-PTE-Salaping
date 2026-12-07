import { useMemo, useState, type FormEvent } from 'react';
import {
  BookMarked,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileSpreadsheet,
  PauseCircle,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { formatDateMY } from '../config/modules';
import { buildRptTemplate, downloadCsvFile } from '../data/stpmTemplates';
import { sanitizeHttpUrl } from '../types/panitia';
import { AnimatedNumber, SpotlightCard, StudioPanel } from './MotionPrimitives';
import { SchoolBadge } from './SchoolBadge';
import { UnitSyncNotice } from './UnitSyncNotice';
import type {
  KertasSTPM,
  PenggalSTPM,
  RptRecord,
  RptStatus,
  UnitStorageMode,
  UserRole,
} from '../types/panitia';

interface RptViewProps {
  items: RptRecord[];
  loading: boolean;
  userRole: UserRole;
  currentUid: string;
  defaultYear: number;
  defaultPenggal: PenggalSTPM;
  academicYearLabel: string;
  penggalLabel?: string;
  storageMode: UnitStorageMode;
  hasPendingLocalRows: boolean;
  localRowCount: number;
  onCreate: (data: Record<string, unknown>) => Promise<void>;
  onUpdate: (id: string, data: Record<string, unknown>) => Promise<void>;
  onDelete: (id: string, label: string) => Promise<void>;
  onLoadTemplate: (rows: Record<string, unknown>[]) => Promise<void>;
  onSyncLocal: () => Promise<void>;
  onRefresh: () => Promise<void>;
}

const STATUS_CYCLE: RptStatus[] = ['Belum Mula', 'Sedang Diajar', 'Selesai', 'Ditangguh'];

const PAPER_INFO: Record<KertasSTPM, string> = {
  '970/1': 'Apresiasi Seni Visual (40%)',
  '970/2': 'Lukisan Amali (30%)',
  '970/3': 'Penghasilan Karya / PBS (30%)',
};

function statusLabelClass(st: RptStatus): string {
  switch (st) {
    case 'Selesai':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'Sedang Diajar':
      return 'text-blue-700 dark:text-blue-400';
    case 'Ditangguh':
      return 'text-amber-700 dark:text-amber-400';
    default:
      return 'text-slate-500 dark:text-slate-400';
  }
}

export function RptView({
  items,
  loading,
  userRole,
  currentUid,
  defaultYear,
  defaultPenggal,
  academicYearLabel,
  penggalLabel,
  storageMode,
  hasPendingLocalRows,
  localRowCount,
  onCreate,
  onUpdate,
  onDelete,
  onLoadTemplate,
  onSyncLocal,
  onRefresh,
}: RptViewProps) {
  const canCreate = userRole === 'admin' || userRole === 'guru';
  const [tabPenggal, setTabPenggal] = useState<'all' | PenggalSTPM>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | RptStatus>('all');
  const [search, setSearch] = useState('');
  const [busyTemplate, setBusyTemplate] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RptRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<RptRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [formState, setFormState] = useState({
    minggu: 1,
    penggal: defaultPenggal,
    kertas: `970/${defaultPenggal}` as KertasSTPM,
    tarikhMula: '',
    tarikhTamat: '',
    tajuk: '',
    subtopik: '',
    hasilPembelajaran: '',
    aktivitiBbm: '',
    status: 'Belum Mula' as RptStatus,
    pautanBahan: '',
    catatan: '',
    tahunAkademik: defaultYear,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((r) => {
        if (tabPenggal !== 'all' && r.penggal !== tabPenggal) return false;
        if (statusFilter !== 'all' && r.status !== statusFilter) return false;
        if (q) {
          const hay = `m${r.minggu} ${r.kertas} ${r.tajuk} ${r.subtopik} ${r.hasilPembelajaran} ${r.aktivitiBbm}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.penggal - b.penggal || a.minggu - b.minggu);
  }, [items, tabPenggal, statusFilter, search]);

  const summary = useMemo(() => {
    const total = items.length;
    const selesai = items.filter((r) => r.status === 'Selesai').length;
    const sedang = items.filter((r) => r.status === 'Sedang Diajar').length;
    const pct = total > 0 ? Math.round((selesai / total) * 100) : 0;
    const perPenggal = ([1, 2, 3] as PenggalSTPM[]).map((p) => {
      const sub = items.filter((r) => r.penggal === p);
      const done = sub.filter((r) => r.status === 'Selesai').length;
      return {
        penggal: p,
        kertas: `970/${p}` as KertasSTPM,
        total: sub.length,
        done,
        pct: sub.length > 0 ? Math.round((done / sub.length) * 100) : 0,
      };
    });
    return { total, selesai, sedang, pct, perPenggal };
  }, [items]);

  const canModify = (rec: RptRecord) =>
    userRole === 'admin' || (userRole === 'guru' && rec.createdBy === currentUid);

  const openAdd = () => {
    const targetP: PenggalSTPM = tabPenggal === 'all' ? defaultPenggal : tabPenggal;
    const maxMinggu = items
      .filter((r) => r.penggal === targetP)
      .reduce((m, r) => Math.max(m, r.minggu), 0);
    setEditing(null);
    setFormState({
      minggu: Math.min(52, maxMinggu + 1),
      penggal: targetP,
      kertas: `970/${targetP}` as KertasSTPM,
      tarikhMula: '',
      tarikhTamat: '',
      tajuk: '',
      subtopik: '',
      hasilPembelajaran: '',
      aktivitiBbm: '',
      status: 'Belum Mula',
      pautanBahan: '',
      catatan: '',
      tahunAkademik: defaultYear,
    });
    setModalOpen(true);
  };

  const openEdit = (rec: RptRecord) => {
    setEditing(rec);
    setFormState({
      minggu: rec.minggu,
      penggal: rec.penggal,
      kertas: rec.kertas,
      tarikhMula: rec.tarikhMula,
      tarikhTamat: rec.tarikhTamat,
      tajuk: rec.tajuk,
      subtopik: rec.subtopik,
      hasilPembelajaran: rec.hasilPembelajaran,
      aktivitiBbm: rec.aktivitiBbm,
      status: rec.status,
      pautanBahan: rec.pautanBahan,
      catatan: rec.catatan,
      tahunAkademik: rec.tahunAkademik,
    });
    setModalOpen(true);
  };

  const handleCycleStatus = async (rec: RptRecord) => {
    if (!canModify(rec)) return;
    const idx = STATUS_CYCLE.indexOf(rec.status);
    const nextStatus = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
    setTogglingId(rec.id);
    try {
      await onUpdate(rec.id, {
        ...rec,
        status: nextStatus,
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!formState.tajuk.trim()) return;
    setSaving(true);
    try {
      const payload = {
        ...formState,
        pautanBahan: sanitizeHttpUrl(formState.pautanBahan, 500),
      };
      if (editing) {
        await onUpdate(editing.id, payload);
      } else {
        await onCreate(payload);
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await onDelete(confirmDelete.id, `M${confirmDelete.minggu} ${confirmDelete.tajuk}`);
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleLoadTemplateClick = async () => {
    setBusyTemplate(true);
    try {
      const rows = buildRptTemplate(defaultYear) as unknown as Record<string, unknown>[];
      await onLoadTemplate(rows);
    } finally {
      setBusyTemplate(false);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Penggal',
      'Kertas',
      'Minggu',
      'Tarikh Mula',
      'Tarikh Tamat',
      'Tajuk Utama',
      'Subtopik',
      'Hasil Pembelajaran',
      'Aktiviti & BBM',
      'Status',
      'Pautan Bahan',
      'Catatan',
    ];
    const rows = filtered.map((r) => [
      `Penggal ${r.penggal}`,
      r.kertas,
      `M${r.minggu}`,
      r.tarikhMula || '-',
      r.tarikhTamat || '-',
      r.tajuk,
      r.subtopik,
      r.hasilPembelajaran,
      r.aktivitiBbm,
      r.status,
      r.pautanBahan,
      r.catatan,
    ]);
    downloadCsvFile(`rpt-stpm-970-${academicYearLabel.replace(/\s+/g, '-')}.csv`, [header, ...rows]);
  };

  return (
    <div className="space-y-6">
      {/* Print Header */}
      <div className="hidden print:flex items-center justify-between border-b-2 border-slate-900 pb-4 mb-4">
        <div className="flex items-center gap-3">
          <SchoolBadge className="w-14 h-14" />
          <div>
            <p className="text-xs font-semibold text-slate-600">
              PTE SMK SALAPING, KOTA MARUDU, SABAH
            </p>
            <h1 className="text-lg font-bold text-slate-900">
              Rancangan Pengajaran Tahunan (RPT) · STPM Seni Visual (970)
            </h1>
            <p className="text-xs text-slate-600">
              Sesi Akademik {academicYearLabel}
              {penggalLabel ? ` · ${penggalLabel}` : ''}
              {tabPenggal !== 'all' ? ` · Penggal ${tabPenggal} (970/${tabPenggal})` : ''}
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
            Rancangan Pengajaran Tahunan (RPT)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Pemetaan mingguan PdP STPM Seni Visual (970) mengikut penggal, hasil pembelajaran &amp;
            status pelaksanaan · Sesi{' '}
            <span className="font-mono-tabular font-medium text-slate-700 dark:text-slate-300">
              {academicYearLabel}
            </span>
            {penggalLabel ? ` · ${penggalLabel}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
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
            Cetak RPT
          </button>
          {canCreate && (
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Tambah Minggu RPT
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

      {/* 4 Progress KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SpotlightCard tone="blue" className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Kemajuan Keseluruhan RPT
          </p>
          <p className="text-2xl font-bold font-mono-tabular tabular-nums text-slate-900 dark:text-slate-100 mt-1.5">
            <AnimatedNumber value={summary.pct} format={(v) => `${Math.round(v)}%`} />
          </p>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-300"
              style={{ width: `${summary.pct}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
            {summary.selesai} selesai · {summary.sedang} sedang diajar · {summary.total} unit
          </p>
        </SpotlightCard>

        {summary.perPenggal.map((p, idx) => (
          <SpotlightCard
            key={p.penggal}
            tone={p.penggal === 1 ? 'blue' : p.penggal === 2 ? 'magenta' : 'emerald'}
            delay={(idx + 1) * 0.04}
            onClick={() => setTabPenggal((cur) => (cur === p.penggal ? 'all' : p.penggal))}
            className="p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Penggal {p.penggal} · {p.kertas}
              </p>
              <span className="text-xs font-mono-tabular font-semibold text-slate-700 dark:text-slate-200">
                {p.pct}%
              </span>
            </div>
            <p className="text-xl font-bold font-mono-tabular tabular-nums text-slate-900 dark:text-slate-100 mt-1.5">
              {p.done} / {p.total}{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">minggu</span>
            </p>
            <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  p.penggal === 1
                    ? 'bg-blue-600'
                    : p.penggal === 2
                      ? 'bg-fuchsia-600'
                      : 'bg-emerald-600'
                }`}
                style={{ width: `${p.pct}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 truncate">
              {PAPER_INFO[p.kertas]}
            </p>
          </SpotlightCard>
        ))}
      </div>

      {/* Filters */}
      <StudioPanel className="no-print p-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100/90 dark:bg-slate-900/90 rounded-lg border border-slate-200/70 dark:border-slate-800 overflow-x-auto">
            {(
              [
                { id: 'all', label: 'Semua Penggal' },
                { id: 1, label: 'Penggal 1 (970/1)' },
                { id: 2, label: 'Penggal 2 (970/2)' },
                { id: 3, label: 'Penggal 3 (970/3 PBS)' },
              ] as const
            ).map((t) => (
              <button
                key={String(t.id)}
                type="button"
                onClick={() => setTabPenggal(t.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  tabPenggal === t.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px] sm:w-60">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari minggu, tajuk atau hasil..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <select
              aria-label="Tapis status RPT"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | RptStatus)}
              className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="all">Semua Status</option>
              {STATUS_CYCLE.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>
      </StudioPanel>

      {/* Content */}
      {loading ? (
        <StudioPanel className="p-6 space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-14 rounded-lg bg-slate-100 dark:bg-slate-800/70 animate-pulse"
            />
          ))}
        </StudioPanel>
      ) : items.length === 0 ? (
        <StudioPanel className="p-10 text-center">
          <BookMarked className="w-10 h-10 text-slate-400 dark:text-slate-500 mx-auto" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
            Rancangan Pengajaran Tahunan belum diisi
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Bina jadual minggu PdP sendiri atau muatkan templat rasmi RPT STPM Seni Visual 970 (18
            unit meliputi Penggal 1, Penggal 2 dan Penggal 3 PBS).
          </p>
          {canCreate && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={openAdd}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Tambah Minggu Pertama
              </button>
              <button
                type="button"
                disabled={busyTemplate}
                onClick={() => void handleLoadTemplateClick()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
                {busyTemplate ? 'Memuatkan...' : 'Muat Templat RPT STPM 970'}
              </button>
            </div>
          )}
        </StudioPanel>
      ) : (
        <StudioPanel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Minggu &amp; Tarikh</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Penggal / Kertas</th>
                  <th className="py-3 px-4 font-semibold min-w-[220px]">Tajuk &amp; Subtopik</th>
                  <th className="py-3 px-4 font-semibold min-w-[220px]">Hasil Pembelajaran</th>
                  <th className="py-3 px-4 font-semibold min-w-[190px]">Aktiviti &amp; BBM</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Status</th>
                  <th className="no-print py-3 px-4 font-semibold text-right whitespace-nowrap">
                    Bahan / Urus
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filtered.map((rec) => {
                  const editable = canModify(rec);
                  const safeUrl = sanitizeHttpUrl(rec.pautanBahan);
                  return (
                    <tr
                      key={rec.id}
                      className="align-top hover:bg-slate-50/70 dark:hover:bg-slate-800/35 transition-colors"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-mono-tabular font-bold text-slate-900 dark:text-slate-100">
                          Minggu {rec.minggu}
                        </span>
                        {(rec.tarikhMula || rec.tarikhTamat) && (
                          <span className="block text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 mt-0.5">
                            {rec.tarikhMula ? formatDateMY(rec.tarikhMula) : ''}
                            {rec.tarikhTamat && rec.tarikhTamat !== rec.tarikhMula
                              ? ` – ${formatDateMY(rec.tarikhTamat)}`
                              : ''}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-200">
                          P{rec.penggal} · {rec.kertas}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-slate-900 dark:text-slate-100 leading-snug">
                          {rec.tajuk}
                        </p>
                        {rec.subtopik && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                            {rec.subtopik}
                          </p>
                        )}
                        {rec.catatan && (
                          <p className="text-[11px] text-blue-700/85 dark:text-blue-400/90 mt-1">
                            Nota: {rec.catatan}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 leading-relaxed">
                        {rec.hasilPembelajaran || '-'}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 leading-relaxed">
                        {rec.aktivitiBbm || '-'}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {editable ? (
                          <button
                            type="button"
                            disabled={togglingId === rec.id}
                            onClick={() => void handleCycleStatus(rec)}
                            title="Klik untuk tukar status pelaksanaan"
                            className={`inline-flex items-center gap-1.5 text-xs font-medium hover:underline disabled:opacity-50 ${statusLabelClass(rec.status)}`}
                          >
                            {rec.status === 'Selesai' && (
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            )}
                            {rec.status === 'Sedang Diajar' && (
                              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            )}
                            {rec.status === 'Ditangguh' && (
                              <PauseCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            )}
                            {rec.status}
                          </button>
                        ) : (
                          <span className={`font-medium ${statusLabelClass(rec.status)}`}>
                            {rec.status}
                          </span>
                        )}
                      </td>
                      <td className="no-print py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {safeUrl && (
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Buka pautan bahan / PDF"
                              aria-label={`Buka bahan ${rec.tajuk}`}
                              className="p-1.5 rounded-md text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                          {editable && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(rec)}
                                aria-label={`Sunting ${rec.tajuk}`}
                                className="p-1.5 rounded-md text-slate-500 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDelete(rec)}
                                aria-label={`Padam ${rec.tajuk}`}
                                className="p-1.5 rounded-md text-slate-500 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                    >
                      Tiada rekod RPT sepadan dengan carian atau tapisan semasa.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {canCreate && (
            <div className="no-print px-4 py-2.5 border-t border-slate-100 dark:border-slate-800/80 text-[11px] text-slate-500 dark:text-slate-400">
              Tip: Klik terus pada label status dalam jadual untuk mengemas kini kemajuan
              (Belum Mula → Sedang Diajar → Selesai → Ditangguh).
            </div>
          )}
        </StudioPanel>
      )}

      {/* Modal Tambah / Sunting */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editing ? 'Sunting Minggu RPT' : 'Tambah Minggu RPT'}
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
            <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Penggal *
                  </label>
                  <select
                    value={formState.penggal}
                    onChange={(e) => {
                      const p = Number(e.target.value) as PenggalSTPM;
                      setFormState((s) => ({
                        ...s,
                        penggal: p,
                        kertas: `970/${p}` as KertasSTPM,
                      }));
                    }}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value={1}>Penggal 1</option>
                    <option value={2}>Penggal 2</option>
                    <option value={3}>Penggal 3</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Kertas STPM
                  </label>
                  <select
                    value={formState.kertas}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, kertas: e.target.value as KertasSTPM }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="970/1">970/1 Apresiasi</option>
                    <option value="970/2">970/2 Lukisan</option>
                    <option value="970/3">970/3 PBS</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Minggu (1–52) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={52}
                    value={formState.minggu}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, minggu: Number(e.target.value) || 1 }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Tarikh Mula
                  </label>
                  <input
                    type="date"
                    value={formState.tarikhMula}
                    onChange={(e) => setFormState((s) => ({ ...s, tarikhMula: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Tarikh Tamat
                  </label>
                  <input
                    type="date"
                    value={formState.tarikhTamat}
                    onChange={(e) => setFormState((s) => ({ ...s, tarikhTamat: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Status Pelaksanaan
                  </label>
                  <select
                    value={formState.status}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, status: e.target.value as RptStatus }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {STATUS_CYCLE.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Tajuk Utama *
                </label>
                <input
                  type="text"
                  required
                  maxLength={250}
                  value={formState.tajuk}
                  onChange={(e) => setFormState((s) => ({ ...s, tajuk: e.target.value }))}
                  placeholder="Contoh: Strategi & Pendekatan Kritikan Seni Visual"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Subtopik / Kandungan
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={formState.subtopik}
                  onChange={(e) => setFormState((s) => ({ ...s, subtopik: e.target.value }))}
                  placeholder="Senarai subtopik utama..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Hasil Pembelajaran (HP)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={600}
                    value={formState.hasilPembelajaran}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, hasilPembelajaran: e.target.value }))
                    }
                    placeholder="Calon dapat menghuraikan / menganalisis..."
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Aktiviti PdP &amp; BBM
                  </label>
                  <textarea
                    rows={3}
                    maxLength={600}
                    value={formState.aktivitiBbm}
                    onChange={(e) => setFormState((s) => ({ ...s, aktivitiBbm: e.target.value }))}
                    placeholder="Slaid visual, kritik karya, kertas katrij A3..."
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Pautan Bahan / PDF RPT (Google Drive)
                  </label>
                  <input
                    type="url"
                    maxLength={500}
                    value={formState.pautanBahan}
                    onChange={(e) => setFormState((s) => ({ ...s, pautanBahan: e.target.value }))}
                    placeholder="https://drive.google.com/..."
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Catatan / Refleksi
                  </label>
                  <input
                    type="text"
                    maxLength={500}
                    value={formState.catatan}
                    onChange={(e) => setFormState((s) => ({ ...s, catatan: e.target.value }))}
                    placeholder="Cuti umum, ganti kelas, dll."
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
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
                  {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Tambah Minggu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Padam Confirm */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Padam Rekod RPT?
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Padam{' '}
              <span className="font-semibold text-slate-900 dark:text-white">
                Minggu {confirmDelete.minggu}: {confirmDelete.tajuk}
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
