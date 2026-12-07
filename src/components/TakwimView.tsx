import { useMemo, useState, type FormEvent } from 'react';
import {
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileSpreadsheet,
  List,
  MapPin,
  PauseCircle,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { formatDateMY } from '../config/modules';
import { buildTakwimTemplate, downloadCsvFile } from '../data/stpmTemplates';
import { AnimatedNumber, SpotlightCard, StudioPanel } from './MotionPrimitives';
import { SchoolBadge } from './SchoolBadge';
import { UnitSyncNotice } from './UnitSyncNotice';
import type {
  PenggalRekod,
  ProgramRecord,
  TakwimKategori,
  TakwimRecord,
  TakwimStatus,
  UnitStorageMode,
  UserRole,
} from '../types/panitia';

interface TakwimViewProps {
  items: TakwimRecord[];
  programs: ProgramRecord[];
  loading: boolean;
  userRole: UserRole;
  currentUid: string;
  defaultYear: number;
  academicYearLabel: string;
  penggalLabel?: string;
  storageMode: UnitStorageMode;
  hasPendingLocalRows: boolean;
  localRowCount: number;
  onCreate: (data: Record<string, unknown>) => Promise<void>;
  onUpdate: (id: string, data: Record<string, unknown>) => Promise<void>;
  onDelete: (id: string, label: string) => Promise<void>;
  onLoadTemplate: (rows: Record<string, unknown>[]) => Promise<void>;
  onEditProgram: (prog: ProgramRecord) => void;
  onSyncLocal: () => Promise<void>;
  onRefresh: () => Promise<void>;
}

interface UnifiedEvent {
  id: string;
  source: 'takwim' | 'program';
  tajuk: string;
  kategori: TakwimKategori;
  penggal: PenggalRekod;
  tarikhMula: string;
  tarikhTamat: string;
  masa: string;
  lokasi: string;
  tindakan: string;
  status: TakwimStatus;
  catatan: string;
  createdBy: string;
  rawTakwim?: TakwimRecord;
  rawProgram?: ProgramRecord;
}

const MONTH_NAMES_MY = [
  'Januari',
  'Februari',
  'Mac',
  'April',
  'Mei',
  'Jun',
  'Julai',
  'Ogos',
  'September',
  'Oktober',
  'November',
  'Disember',
];

const WEEKDAY_SHORT = ['Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab', 'Ahd'];

const KATEGORI_OPTIONS: TakwimKategori[] = [
  'Peperiksaan MPM',
  'Pentaksiran PBS',
  'Mesyuarat Unit',
  'Bengkel & Program',
  'Cuti & Semakan',
];

const PENGGAL_OPTIONS: PenggalRekod[] = [
  'Penggal 1',
  'Penggal 2',
  'Penggal 3',
  'Sepanjang Tahun',
];

const STATUS_OPTIONS: TakwimStatus[] = ['Dirancang', 'Sedang berjalan', 'Selesai', 'Ditunda'];

function kategoriTextTone(kat: TakwimKategori): string {
  switch (kat) {
    case 'Peperiksaan MPM':
      return 'text-rose-700 dark:text-rose-400';
    case 'Pentaksiran PBS':
      return 'text-fuchsia-700 dark:text-fuchsia-400';
    case 'Mesyuarat Unit':
      return 'text-blue-700 dark:text-blue-400';
    case 'Bengkel & Program':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'Cuti & Semakan':
      return 'text-amber-700 dark:text-amber-400';
  }
}

function kategoriBarTone(kat: TakwimKategori): string {
  switch (kat) {
    case 'Peperiksaan MPM':
      return 'bg-rose-500/15 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200 hover:bg-rose-500/25';
    case 'Pentaksiran PBS':
      return 'bg-fuchsia-500/15 text-fuchsia-800 dark:bg-fuchsia-500/20 dark:text-fuchsia-200 hover:bg-fuchsia-500/25';
    case 'Mesyuarat Unit':
      return 'bg-blue-500/15 text-blue-800 dark:bg-blue-500/20 dark:text-blue-200 hover:bg-blue-500/25';
    case 'Bengkel & Program':
      return 'bg-emerald-500/15 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200 hover:bg-emerald-500/25';
    case 'Cuti & Semakan':
      return 'bg-amber-500/15 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200 hover:bg-amber-500/25';
  }
}

function renderStatusInline(status: TakwimStatus) {
  if (status === 'Selesai') {
    return (
      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Selesai
      </span>
    );
  }
  if (status === 'Sedang berjalan') {
    return (
      <span className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 font-medium whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Sedang berjalan
      </span>
    );
  }
  if (status === 'Ditunda') {
    return (
      <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap">
        <PauseCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Ditunda
      </span>
    );
  }
  return (
    <span className="text-amber-700 dark:text-amber-400 font-medium whitespace-nowrap">
      Dirancang
    </span>
  );
}

function escapeIcsText(val: string): string {
  return val
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function toIcsDate(iso: string, addDay = 0): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, (d || 1) + addDay));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}${mm}${dd}`;
}

type ViewMode = 'kalendar' | 'penggal' | 'senarai';

export function TakwimView({
  items,
  programs,
  loading,
  userRole,
  currentUid,
  defaultYear,
  academicYearLabel,
  penggalLabel,
  storageMode,
  hasPendingLocalRows,
  localRowCount,
  onCreate,
  onUpdate,
  onDelete,
  onLoadTemplate,
  onEditProgram,
  onSyncLocal,
  onRefresh,
}: TakwimViewProps) {
  const canCreate = userRole === 'admin' || userRole === 'guru';
  const now = new Date();
  const [viewMode, setViewMode] = useState<ViewMode>('penggal');
  const [calYear, setCalYear] = useState<number>(defaultYear);
  const [calMonth, setCalMonth] = useState<number>(now.getMonth());
  const [selectedDayIso, setSelectedDayIso] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [kategoriFilter, setKategoriFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [includePrograms, setIncludePrograms] = useState<boolean>(true);
  const [busyTemplate, setBusyTemplate] = useState(false);

  // Modal tambah/sunting
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TakwimRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [formState, setFormState] = useState({
    tajuk: '',
    kategori: 'Mesyuarat Unit' as TakwimKategori,
    penggal: 'Penggal 1' as PenggalRekod,
    tarikhMula: `${defaultYear}-01-15`,
    tarikhTamat: `${defaultYear}-01-15`,
    masa: '08:00 – 12:00',
    lokasi: 'Studio Seni PTE SMK Salaping',
    tindakan: '',
    status: 'Dirancang' as TakwimStatus,
    catatan: '',
    tahunAkademik: defaultYear,
  });

  // Padam pengesahan
  const [confirmDelete, setConfirmDelete] = useState<TakwimRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const unified = useMemo<UnifiedEvent[]>(() => {
    const out: UnifiedEvent[] = items.map((t) => ({
      id: t.id,
      source: 'takwim',
      tajuk: t.tajuk,
      kategori: t.kategori,
      penggal: t.penggal,
      tarikhMula: t.tarikhMula,
      tarikhTamat: t.tarikhTamat || t.tarikhMula,
      masa: t.masa,
      lokasi: t.lokasi,
      tindakan: t.tindakan,
      status: t.status,
      catatan: t.catatan,
      createdBy: t.createdBy,
      rawTakwim: t,
    }));

    if (includePrograms) {
      for (const p of programs) {
        out.push({
          id: `prog_${p.id}`,
          source: 'program',
          tajuk: p.nama,
          kategori: 'Bengkel & Program',
          penggal: p.penggal,
          tarikhMula: p.tarikhMula,
          tarikhTamat: p.tarikhTamat || p.tarikhMula,
          masa: '',
          lokasi: p.tempat,
          tindakan: p.guruBertanggungjawab,
          status: p.status,
          catatan: `Daripada modul Program · Penganjur: ${p.penganjur}`,
          createdBy: p.createdBy,
          rawProgram: p,
        });
      }
    }

    return out.sort((a, b) => a.tarikhMula.localeCompare(b.tarikhMula));
  }, [items, programs, includePrograms]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unified.filter((ev) => {
      if (kategoriFilter !== 'all' && ev.kategori !== kategoriFilter) return false;
      if (statusFilter !== 'all' && ev.status !== statusFilter) return false;
      if (q) {
        const hay = `${ev.tajuk} ${ev.lokasi} ${ev.tindakan} ${ev.kategori} ${ev.penggal} ${ev.catatan}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [unified, kategoriFilter, statusFilter, search]);

  const stats = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const total = unified.length;
    const peperiksaan = unified.filter(
      (e) => e.kategori === 'Peperiksaan MPM' || e.kategori === 'Pentaksiran PBS'
    ).length;
    const selesai = unified.filter((e) => e.status === 'Selesai').length;
    const akanDatang = unified.find(
      (e) => e.tarikhTamat >= todayIso && e.status !== 'Selesai' && e.status !== 'Ditunda'
    );
    return { total, peperiksaan, selesai, akanDatang };
  }, [unified]);

  // Grid kalendar bulanan (Isnin–Ahad)
  const calendarDays = useMemo(() => {
    const first = new Date(calYear, calMonth, 1);
    const startWeekday = (first.getDay() + 6) % 7; // 0 = Isnin
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: { iso: string; day: number; inMonth: boolean; events: UnifiedEvent[] }[] = [];

    const prevMonthDays = new Date(calYear, calMonth, 0).getDate();
    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const dt = new Date(calYear, calMonth - 1, d);
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ iso, day: d, inMonth: false, events: [] });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayEvents = filtered.filter((ev) => ev.tarikhMula <= iso && ev.tarikhTamat >= iso);
      cells.push({ iso, day: d, inMonth: true, events: dayEvents });
    }
    while (cells.length % 7 !== 0) {
      const nextIdx = cells.length - (startWeekday + daysInMonth) + 1;
      const dt = new Date(calYear, calMonth + 1, nextIdx);
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(nextIdx).padStart(2, '0')}`;
      cells.push({ iso, day: nextIdx, inMonth: false, events: [] });
    }
    return cells;
  }, [calYear, calMonth, filtered]);

  const groupedByPenggal = useMemo(() => {
    const order: PenggalRekod[] = ['Penggal 1', 'Penggal 2', 'Penggal 3', 'Sepanjang Tahun'];
    const labels: Record<PenggalRekod, { title: string; subtitle: string }> = {
      'Penggal 1': {
        title: 'Penggal 1 · Apresiasi Seni Visual (970/1)',
        subtitle: 'Wajaran 40% · Ujian Bertulis & Mesyuarat Awal Tahun',
      },
      'Penggal 2': {
        title: 'Penggal 2 · Lukisan (970/2)',
        subtitle: 'Wajaran 30% · Ujian Amali 3 Jam & Pemilihan Tajuk PBS',
      },
      'Penggal 3': {
        title: 'Penggal 3 · Penghasilan Karya / PBS (970/3)',
        subtitle: 'Wajaran 30% · Semakan Portfolio, Pameran & Moderasi MPM',
      },
      'Sepanjang Tahun': {
        title: 'Aktiviti Sepanjang Tahun',
        subtitle: 'Pemantauan berterusan, PLC & pengurusan studio seni',
      },
    };
    return order.map((key) => ({
      key,
      ...labels[key],
      events: filtered.filter((e) => e.penggal === key),
    }));
  }, [filtered]);

  const canModify = (ev: UnifiedEvent) => {
    if (userRole === 'admin') return true;
    if (userRole === 'guru' && ev.createdBy === currentUid) {
      if (ev.source === 'program' && ev.status === 'Selesai') return false;
      return true;
    }
    return false;
  };

  const openAdd = (presetDate?: string) => {
    const dt = presetDate || `${defaultYear}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    setEditing(null);
    setFormState({
      tajuk: '',
      kategori: 'Mesyuarat Unit',
      penggal: 'Penggal 1',
      tarikhMula: dt,
      tarikhTamat: dt,
      masa: '08:00 – 12:00',
      lokasi: 'Studio Seni PTE SMK Salaping',
      tindakan: '',
      status: 'Dirancang',
      catatan: '',
      tahunAkademik: defaultYear,
    });
    setModalOpen(true);
  };

  const openEdit = (rec: TakwimRecord) => {
    setEditing(rec);
    setFormState({
      tajuk: rec.tajuk,
      kategori: rec.kategori,
      penggal: rec.penggal,
      tarikhMula: rec.tarikhMula,
      tarikhTamat: rec.tarikhTamat,
      masa: rec.masa,
      lokasi: rec.lokasi,
      tindakan: rec.tindakan,
      status: rec.status,
      catatan: rec.catatan,
      tahunAkademik: rec.tahunAkademik,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!formState.tajuk.trim()) return;
    setSaving(true);
    try {
      const payload = {
        ...formState,
        tarikhTamat:
          formState.tarikhTamat < formState.tarikhMula
            ? formState.tarikhMula
            : formState.tarikhTamat,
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
      await onDelete(confirmDelete.id, confirmDelete.tajuk);
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleLoadTemplateClick = async () => {
    setBusyTemplate(true);
    try {
      const rows = buildTakwimTemplate(defaultYear) as unknown as Record<string, unknown>[];
      await onLoadTemplate(rows);
    } finally {
      setBusyTemplate(false);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Sumber',
      'Penggal',
      'Kategori',
      'Tarikh Mula',
      'Tarikh Tamat',
      'Masa',
      'Aktiviti / Peristiwa',
      'Lokasi',
      'Tindakan',
      'Status',
      'Catatan',
    ];
    const rows = filtered.map((ev) => [
      ev.source === 'program' ? 'Program' : 'Takwim',
      ev.penggal,
      ev.kategori,
      ev.tarikhMula,
      ev.tarikhTamat,
      ev.masa || '-',
      ev.tajuk,
      ev.lokasi || '-',
      ev.tindakan || '-',
      ev.status,
      ev.catatan || '',
    ]);
    downloadCsvFile(`takwim-stpm-970-${academicYearLabel.replace(/\s+/g, '-')}.csv`, [
      header,
      ...rows,
    ]);
  };

  const handleExportIcs = () => {
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//PTE SMK Salaping//Unit Seni Visual STPM 970//MS',
      'CALSCALE:GREGORIAN',
      'X-WR-CALNAME:Takwim Unit Seni Visual STPM 970',
    ];
    for (const ev of filtered) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(ev.tarikhMula)) continue;
      lines.push(
        'BEGIN:VEVENT',
        `UID:${ev.id}@smksalaping.edu.my`,
        `DTSTART;VALUE=DATE:${toIcsDate(ev.tarikhMula)}`,
        `DTEND;VALUE=DATE:${toIcsDate(ev.tarikhTamat || ev.tarikhMula, 1)}`,
        `SUMMARY:${escapeIcsText(`[${ev.kategori}] ${ev.tajuk}`)}`,
        `LOCATION:${escapeIcsText(ev.lokasi || 'PTE SMK Salaping')}`,
        `DESCRIPTION:${escapeIcsText(`${ev.penggal} | Tindakan: ${ev.tindakan || '-'} | ${ev.catatan || ''}`)}`,
        'END:VEVENT'
      );
    }
    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `takwim-psv-970-${academicYearLabel.replace(/\s+/g, '-')}.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const todayIso = new Date().toISOString().slice(0, 10);
  const selectedDayEvents = useMemo(
    () =>
      selectedDayIso
        ? filtered.filter((ev) => ev.tarikhMula <= selectedDayIso && ev.tarikhTamat >= selectedDayIso)
        : [],
    [selectedDayIso, filtered]
  );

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
              Takwim Tahunan Unit Seni Visual (STPM Kod 970)
            </h1>
            <p className="text-xs text-slate-600">
              Sesi Akademik {academicYearLabel}
              {penggalLabel ? ` · ${penggalLabel}` : ''}
            </p>
          </div>
        </div>
        <p className="text-xs text-slate-600 font-mono-tabular">
          Dicetak: {new Date().toLocaleDateString('ms-MY')}
        </p>
      </div>

      {/* Page Header */}
      <div className="no-print flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Takwim Unit Seni Visual (STPM 970)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Jadual peperiksaan MPM, tarikh penting PBS 970/3, mesyuarat unit dan program aktif · Sesi{' '}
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
            CSV
          </button>
          <button
            type="button"
            onClick={handleExportIcs}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white/90 dark:bg-[#131A26] border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Kalendar (.ics)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white/90 dark:bg-[#131A26] border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Cetak
          </button>
          {canCreate && (
            <button
              type="button"
              onClick={() => openAdd()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Tambah Takwim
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

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SpotlightCard tone="blue" className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Jumlah Aktiviti Takwim
          </p>
          <p className="text-2xl font-bold font-mono-tabular tabular-nums text-slate-900 dark:text-slate-100 mt-1.5">
            <AnimatedNumber value={stats.total} />
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {items.length} takwim · {includePrograms ? programs.length : 0} program aktif
          </p>
        </SpotlightCard>

        <SpotlightCard tone="rose" delay={0.04} className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Peperiksaan &amp; PBS 970
          </p>
          <p className="text-2xl font-bold font-mono-tabular tabular-nums text-rose-700 dark:text-rose-400 mt-1.5">
            <AnimatedNumber value={stats.peperiksaan} />
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Tarikh kritikal MPM &amp; moderasi
          </p>
        </SpotlightCard>

        <SpotlightCard tone="emerald" delay={0.08} className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Selesai Dilaksanakan
          </p>
          <p className="text-2xl font-bold font-mono-tabular tabular-nums text-emerald-700 dark:text-emerald-400 mt-1.5">
            <AnimatedNumber value={stats.selesai} />
            <span className="text-sm font-medium text-slate-400 dark:text-slate-500">
              {' '}
              / {stats.total}
            </span>
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {stats.total > 0 ? `${Math.round((stats.selesai / stats.total) * 100)}% siap` : 'Belum ada rekod'}
          </p>
        </SpotlightCard>

        <SpotlightCard tone="amber" delay={0.12} className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Agenda Terdekat
          </p>
          {stats.akanDatang ? (
            <>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1.5 truncate">
                {stats.akanDatang.tajuk}
              </p>
              <p className="text-[11px] text-amber-700 dark:text-amber-400 font-mono-tabular mt-1">
                {formatDateMY(stats.akanDatang.tarikhMula)} · {stats.akanDatang.penggal}
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-slate-500 dark:text-slate-400 mt-1.5">
                Tiada agenda akan datang
              </p>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                Tambah tarikh atau muat templat
              </p>
            </>
          )}
        </SpotlightCard>
      </div>

      {/* Filter & View Switcher Bar */}
      <StudioPanel className="no-print p-3.5">
        <div className="flex flex-col xl:flex-row xl:items-center gap-3 justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {/* Segmented View Mode */}
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100/90 dark:bg-slate-900/90 rounded-lg border border-slate-200/70 dark:border-slate-800">
              {(
                [
                  { id: 'penggal', label: 'Mengikut Penggal', icon: CalendarDays },
                  { id: 'kalendar', label: 'Kalendar Bulanan', icon: Calendar },
                  { id: 'senarai', label: 'Jadual Senarai', icon: List },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = viewMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setViewMode(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      active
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

            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 px-2.5 py-1.5 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={includePrograms}
                onChange={(e) => setIncludePrograms(e.target.checked)}
                className="rounded border-slate-300 dark:border-slate-600 text-blue-700 focus:ring-blue-600"
              />
              Sertakan modul Program ({programs.length})
            </label>
          </div>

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
                placeholder="Cari aktiviti, lokasi, guru..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <select
              aria-label="Tapis kategori takwim"
              value={kategoriFilter}
              onChange={(e) => setKategoriFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="all">Semua Kategori</option>
              {KATEGORI_OPTIONS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>

            <select
              aria-label="Tapis status takwim"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="all">Semua Status</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>
      </StudioPanel>

      {/* Main Content */}
      {loading ? (
        <StudioPanel className="p-6 space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-12 rounded-lg bg-slate-100 dark:bg-slate-800/70 animate-pulse"
            />
          ))}
        </StudioPanel>
      ) : unified.length === 0 ? (
        <StudioPanel className="p-10 text-center">
          <CalendarDays className="w-10 h-10 text-slate-400 dark:text-slate-500 mx-auto" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
            Belum ada rekod takwim bagi sesi {academicYearLabel}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Tambahkan tarikh mesyuarat, ujian percubaan dan semakan PBS 970/3, atau muatkan templat
            takwim standard STPM Seni Visual (11 aktiviti Penggal 1–3).
          </p>
          {canCreate && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => openAdd()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Tambah Aktiviti Pertama
              </button>
              <button
                type="button"
                disabled={busyTemplate}
                onClick={() => void handleLoadTemplateClick()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                {busyTemplate ? 'Memuatkan...' : 'Muat Templat Takwim STPM 970'}
              </button>
            </div>
          )}
        </StudioPanel>
      ) : viewMode === 'penggal' ? (
        <div className="space-y-4">
          {items.length === 0 && canCreate && (
            <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 rounded-xl border border-slate-200/80 dark:border-slate-700/60 bg-white/70 dark:bg-[#0C1322]/60 text-xs text-slate-600 dark:text-slate-300">
              <span>
                Paparan kini menunjukkan aktiviti daripada modul Program. Anda boleh memuatkan 11
                tarikh teras STPM 970 (mesyuarat, percubaan &amp; moderasi PBS).
              </span>
              <button
                type="button"
                disabled={busyTemplate}
                onClick={() => void handleLoadTemplateClick()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border border-blue-200/80 dark:border-blue-800/60 hover:bg-blue-100/70 rounded-lg whitespace-nowrap shrink-0"
              >
                {busyTemplate ? 'Memuatkan...' : 'Muat Templat Takwim STPM'}
              </button>
            </div>
          )}

          {groupedByPenggal.map((grp) => (
            <StudioPanel key={grp.key} className="overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {grp.title}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{grp.subtitle}</p>
                </div>
                <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {grp.events.length} aktiviti
                </span>
              </div>

              {grp.events.length === 0 ? (
                <p className="px-5 py-4 text-xs text-slate-400 dark:text-slate-500">
                  Tiada aktiviti dijadualkan untuk {grp.key.toLowerCase()} mengikut tapisan semasa.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {grp.events.map((ev) => (
                    <div
                      key={ev.id}
                      className="px-5 py-3.5 flex flex-col md:flex-row md:items-center gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/35 transition-colors"
                    >
                      <div className="md:w-44 shrink-0">
                        <p className="text-xs font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                          {formatDateMY(ev.tarikhMula)}
                          {ev.tarikhTamat && ev.tarikhTamat !== ev.tarikhMula
                            ? ` – ${formatDateMY(ev.tarikhTamat)}`
                            : ''}
                        </p>
                        {ev.masa && (
                          <p className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 mt-0.5">
                            {ev.masa}
                          </p>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {ev.tajuk}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          <span className={`font-medium ${kategoriTextTone(ev.kategori)}`}>
                            {ev.kategori}
                          </span>
                          {ev.lokasi && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                                {ev.lokasi}
                              </span>
                            </>
                          )}
                          {ev.tindakan && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>Tindakan: {ev.tindakan}</span>
                            </>
                          )}
                          {ev.source === 'program' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-blue-700 dark:text-blue-400">Modul Program</span>
                            </>
                          )}
                        </div>
                        {ev.catatan && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                            {ev.catatan}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between md:justify-end gap-3 shrink-0 text-xs">
                        {renderStatusInline(ev.status)}
                        {canModify(ev) && (
                          <div className="no-print flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                if (ev.source === 'takwim' && ev.rawTakwim) {
                                  openEdit(ev.rawTakwim);
                                } else if (ev.source === 'program' && ev.rawProgram) {
                                  onEditProgram(ev.rawProgram);
                                }
                              }}
                              title="Sunting"
                              aria-label={`Sunting ${ev.tajuk}`}
                              className="p-1.5 rounded-md text-slate-500 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {ev.source === 'takwim' && ev.rawTakwim && (
                              <button
                                type="button"
                                onClick={() => setConfirmDelete(ev.rawTakwim!)}
                                title="Padam"
                                aria-label={`Padam ${ev.tajuk}`}
                                className="p-1.5 rounded-md text-slate-500 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </StudioPanel>
          ))}
        </div>
      ) : viewMode === 'kalendar' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          <StudioPanel className="xl:col-span-8 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display">
                {MONTH_NAMES_MY[calMonth]} {calYear}
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (calMonth === 0) {
                      setCalMonth(11);
                      setCalYear((y) => y - 1);
                    } else {
                      setCalMonth((m) => m - 1);
                    }
                  }}
                  aria-label="Bulan sebelumnya"
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCalYear(now.getFullYear());
                    setCalMonth(now.getMonth());
                    setSelectedDayIso(todayIso);
                  }}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  Hari Ini
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (calMonth === 11) {
                      setCalMonth(0);
                      setCalYear((y) => y + 1);
                    } else {
                      setCalMonth((m) => m + 1);
                    }
                  }}
                  aria-label="Bulan berikutnya"
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 border-t border-l border-slate-200/80 dark:border-slate-800 rounded-lg overflow-hidden">
              {WEEKDAY_SHORT.map((d) => (
                <div
                  key={d}
                  className="px-2 py-2 text-center text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/90 dark:bg-slate-900/70 border-r border-b border-slate-200/80 dark:border-slate-800"
                >
                  {d}
                </div>
              ))}
              {calendarDays.map((cell) => {
                const isToday = cell.iso === todayIso;
                const isSelected = cell.iso === selectedDayIso;
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDayIso(cell.iso)}
                    className={`min-h-[82px] sm:min-h-[96px] p-1.5 text-left align-top border-r border-b border-slate-200/80 dark:border-slate-800 transition-colors flex flex-col gap-1 ${
                      cell.inMonth
                        ? 'bg-white/60 dark:bg-slate-950/30 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        : 'bg-slate-50/60 dark:bg-slate-900/40 text-slate-400 dark:text-slate-600'
                    } ${isSelected ? 'ring-2 ring-inset ring-blue-600' : ''}`}
                  >
                    <span
                      className={`text-[11px] font-mono-tabular font-semibold inline-flex items-center justify-center w-6 h-6 rounded-md ${
                        isToday
                          ? 'bg-blue-700 text-white'
                          : cell.inMonth
                            ? 'text-slate-700 dark:text-slate-200'
                            : 'text-slate-400 dark:text-slate-600'
                      }`}
                    >
                      {cell.day}
                    </span>
                    <div className="space-y-0.5 w-full overflow-hidden">
                      {cell.events.slice(0, 2).map((ev) => (
                        <div
                          key={ev.id}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-medium truncate ${kategoriBarTone(ev.kategori)}`}
                        >
                          {ev.tajuk}
                        </div>
                      ))}
                      {cell.events.length > 2 && (
                        <p className="text-[10px] font-mono-tabular text-slate-500 dark:text-slate-400 px-1">
                          +{cell.events.length - 2} lagi
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </StudioPanel>

          <StudioPanel className="xl:col-span-4 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {selectedDayIso ? formatDateMY(selectedDayIso) : 'Pilih Tarikh'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedDayIso
                    ? `${selectedDayEvents.length} aktiviti pada tarikh ini`
                    : 'Klik mana-mana petak tarikh untuk butiran'}
                </p>
              </div>
              {selectedDayIso && canCreate && (
                <button
                  type="button"
                  onClick={() => openAdd(selectedDayIso)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 rounded-lg hover:bg-blue-100/70 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Tambah
                </button>
              )}
            </div>

            {selectedDayIso && selectedDayEvents.length > 0 ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {selectedDayEvents.map((ev) => (
                  <div key={ev.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {ev.tajuk}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      <span className={`font-medium ${kategoriTextTone(ev.kategori)}`}>
                        {ev.kategori}
                      </span>{' '}
                      · {ev.penggal}
                    </p>
                    {ev.lokasi && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Lokasi: {ev.lokasi}
                      </p>
                    )}
                    {ev.tindakan && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Tindakan: {ev.tindakan}
                      </p>
                    )}
                    <div className="flex items-center justify-between pt-1.5 text-xs">
                      {renderStatusInline(ev.status)}
                      {canModify(ev) && (
                        <button
                          type="button"
                          onClick={() => {
                            if (ev.source === 'takwim' && ev.rawTakwim) openEdit(ev.rawTakwim);
                            else if (ev.source === 'program' && ev.rawProgram)
                              onEditProgram(ev.rawProgram);
                          }}
                          className="text-blue-700 dark:text-blue-400 hover:underline font-medium"
                        >
                          Sunting
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                {selectedDayIso
                  ? 'Tiada aktiviti dijadualkan pada tarikh ini.'
                  : 'Petunjuk kategori: Peperiksaan MPM (merah), Pentaksiran PBS (magenta), Mesyuarat Unit (biru), Bengkel & Program (hijau), Cuti & Semakan (kuning).'}
              </p>
            )}
          </StudioPanel>
        </div>
      ) : (
        <StudioPanel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Tarikh</th>
                  <th className="py-3 px-4 font-semibold">Aktiviti / Peristiwa</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Penggal</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Kategori</th>
                  <th className="py-3 px-4 font-semibold">Lokasi</th>
                  <th className="py-3 px-4 font-semibold">Tindakan</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Status</th>
                  <th className="no-print py-3 px-4 font-semibold text-right whitespace-nowrap">
                    Urus
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filtered.map((ev) => (
                  <tr
                    key={ev.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/35 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono-tabular whitespace-nowrap text-slate-700 dark:text-slate-200">
                      {formatDateMY(ev.tarikhMula)}
                      {ev.tarikhTamat !== ev.tarikhMula && (
                        <span className="block text-[11px] text-slate-400">
                          hingga {formatDateMY(ev.tarikhTamat)}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 min-w-[200px]">
                      <p className="font-medium text-slate-900 dark:text-slate-100">{ev.tajuk}</p>
                      {ev.masa && (
                        <p className="text-[11px] text-slate-400 font-mono-tabular">{ev.masa}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {ev.penggal}
                    </td>
                    <td
                      className={`py-3 px-4 whitespace-nowrap font-medium ${kategoriTextTone(ev.kategori)}`}
                    >
                      {ev.kategori}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {ev.lokasi || '-'}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {ev.tindakan || '-'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">{renderStatusInline(ev.status)}</td>
                    <td className="no-print py-3 px-4 text-right whitespace-nowrap">
                      {canModify(ev) ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              if (ev.source === 'takwim' && ev.rawTakwim) openEdit(ev.rawTakwim);
                              else if (ev.source === 'program' && ev.rawProgram)
                                onEditProgram(ev.rawProgram);
                            }}
                            aria-label={`Sunting ${ev.tajuk}`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {ev.source === 'takwim' && ev.rawTakwim && (
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(ev.rawTakwim!)}
                              aria-label={`Padam ${ev.tajuk}`}
                              className="p-1.5 rounded-md text-slate-500 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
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
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={editing ? 'Sunting Rekod Takwim' : 'Tambah Rekod Takwim'}
        >
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editing ? 'Sunting Aktiviti Takwim' : 'Tambah Aktiviti Takwim'}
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
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Tajuk Aktiviti / Peristiwa *
                </label>
                <input
                  type="text"
                  required
                  maxLength={250}
                  value={formState.tajuk}
                  onChange={(e) => setFormState((s) => ({ ...s, tajuk: e.target.value }))}
                  placeholder="Contoh: Peperiksaan Percubaan Penggal 1 (970/1)"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Kategori
                  </label>
                  <select
                    value={formState.kategori}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, kategori: e.target.value as TakwimKategori }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {KATEGORI_OPTIONS.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Penggal STPM
                  </label>
                  <select
                    value={formState.penggal}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, penggal: e.target.value as PenggalRekod }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {PENGGAL_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Tarikh Mula *
                  </label>
                  <input
                    type="date"
                    required
                    value={formState.tarikhMula}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        tarikhMula: e.target.value,
                        tarikhTamat:
                          s.tarikhTamat < e.target.value ? e.target.value : s.tarikhTamat,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Tarikh Tamat *
                  </label>
                  <input
                    type="date"
                    required
                    min={formState.tarikhMula}
                    value={formState.tarikhTamat}
                    onChange={(e) => setFormState((s) => ({ ...s, tarikhTamat: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Masa
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={formState.masa}
                    onChange={(e) => setFormState((s) => ({ ...s, masa: e.target.value }))}
                    placeholder="Contoh: 08:00 – 11:00"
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
                      setFormState((s) => ({ ...s, status: e.target.value as TakwimStatus }))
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

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Lokasi
                  </label>
                  <input
                    type="text"
                    maxLength={150}
                    value={formState.lokasi}
                    onChange={(e) => setFormState((s) => ({ ...s, lokasi: e.target.value }))}
                    placeholder="Studio Seni PTE"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Tindakan / Penyelaras
                  </label>
                  <input
                    type="text"
                    maxLength={150}
                    value={formState.tindakan}
                    onChange={(e) => setFormState((s) => ({ ...s, tindakan: e.target.value }))}
                    placeholder="Ketua Unit / Guru 970/1"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Catatan
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={formState.catatan}
                  onChange={(e) => setFormState((s) => ({ ...s, catatan: e.target.value }))}
                  placeholder="Nota persediaan bahan, bilik atau arahan MPM..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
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
                  {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Tambah Aktiviti'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Padam Rekod Takwim?
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Adakah anda pasti mahu memadam{' '}
              <span className="font-semibold text-slate-900 dark:text-white">
                {confirmDelete.tajuk}
              </span>
              ? Tindakan ini tidak boleh dibatalkan.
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
