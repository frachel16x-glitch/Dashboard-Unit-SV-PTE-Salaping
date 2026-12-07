import { useMemo, useState, type FormEvent } from 'react';
import {
  BookOpen,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  Printer,
  Search,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { buildSukatanTemplate, downloadCsvFile } from '../data/stpmTemplates';
import {
  sanitizeHttpUrl,
  STPM_GRADE_SCALE,
  type KertasSTPM,
  type PenggalSTPM,
  type SukatanDokumenRecord,
  type SukatanSubtopik,
  type SukatanTopicRecord,
  type UnitStorageMode,
  type UserRole,
} from '../types/panitia';
import { AnimatedNumber, SpotlightCard, StudioPanel } from './MotionPrimitives';
import { SchoolBadge } from './SchoolBadge';
import { UnitSyncNotice } from './UnitSyncNotice';

interface SukatanPelajaranViewProps {
  topics: SukatanTopicRecord[];
  dokumen: SukatanDokumenRecord[];
  loading: boolean;
  userRole: UserRole;
  currentUid: string;
  defaultYear: number;
  academicYearLabel: string;
  storageMode: UnitStorageMode;
  hasPendingLocalRows: boolean;
  localRowCount: number;
  onCreateTopic: (data: Record<string, unknown>) => Promise<void>;
  onUpdateTopic: (id: string, data: Record<string, unknown>) => Promise<void>;
  onDeleteTopic: (id: string, label: string) => Promise<void>;
  onLoadTemplate: (rows: Record<string, unknown>[]) => Promise<void>;
  onCreateDokumen: (data: Record<string, unknown>) => Promise<void>;
  onDeleteDokumen: (id: string, label: string) => Promise<void>;
  onSyncLocal: () => Promise<void>;
  onRefresh: () => Promise<void>;
}

const PAPER_META: {
  kertas: KertasSTPM;
  penggal: PenggalSTPM;
  nama: string;
  wajaran: string;
  format: string;
  masa: string;
  tone: 'blue' | 'magenta' | 'emerald';
  barClass: string;
}[] = [
  {
    kertas: '970/1',
    penggal: 1,
    nama: 'Apresiasi Seni Visual',
    wajaran: '40%',
    format: 'Ujian Bertulis (Bhg. A Struktur, B & C Esei)',
    masa: '2 jam',
    tone: 'blue',
    barClass: 'bg-blue-600',
  },
  {
    kertas: '970/2',
    penggal: 2,
    nama: 'Lukisan',
    wajaran: '30%',
    format: 'Ujian Amali (Pemerhatian Langsung / Seting)',
    masa: '3 jam',
    tone: 'magenta',
    barClass: 'bg-fuchsia-600',
  },
  {
    kertas: '970/3',
    penggal: 3,
    nama: 'Penghasilan Karya (PBS)',
    wajaran: '30%',
    format: 'Kerja Kursus Berasaskan Sekolah (Portfolio + Karya)',
    masa: 'Sepanjang Penggal 3',
    tone: 'emerald',
    barClass: 'bg-emerald-600',
  },
];

export function SukatanPelajaranView({
  topics,
  dokumen,
  loading,
  userRole,
  currentUid,
  defaultYear,
  academicYearLabel,
  storageMode,
  hasPendingLocalRows,
  localRowCount,
  onCreateTopic,
  onUpdateTopic,
  onDeleteTopic,
  onLoadTemplate,
  onCreateDokumen,
  onDeleteDokumen,
  onSyncLocal,
  onRefresh,
}: SukatanPelajaranViewProps) {
  const canCreate = userRole === 'admin' || userRole === 'guru';
  const [paperFilter, setPaperFilter] = useState<'all' | KertasSTPM>('all');
  const [search, setSearch] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [showGradeScale, setShowGradeScale] = useState(false);
  const [busyTemplate, setBusyTemplate] = useState(false);
  const [busyToggle, setBusyToggle] = useState<string | null>(null);

  // Jika pengguna belum menyimpan sukatan ke DB/localStorage, paparkan rujukan rasmi MPM 970
  // dan simpan automatik apabila mereka menekan "Aktifkan Penjejakan" atau menanda subtopik.
  const isReferenceMode = topics.length === 0;
  const referenceTopics = useMemo<SukatanTopicRecord[]>(
    () =>
      buildSukatanTemplate(defaultYear).map((t, idx) => ({
        ...t,
        id: `ref_${idx + 1}`,
        schoolCode: 'SMK_SALAPING',
        isSample: false,
        createdBy: '',
        createdByName: 'Rujukan Rasmi MPM',
      })),
    [defaultYear]
  );

  const activeTopics = isReferenceMode ? referenceTopics : topics;

  // Topic modal
  const [topicModalOpen, setTopicModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<SukatanTopicRecord | null>(null);
  const [savingTopic, setSavingTopic] = useState(false);
  const [topicForm, setTopicForm] = useState({
    kod: '1.6',
    kertas: '970/1' as KertasSTPM,
    penggal: 1 as PenggalSTPM,
    tajuk: '',
    jamCadangan: 12,
    ringkasan: '',
    catatan: '',
    subtopikText: '',
    turutan: 12,
  });

  // Dokumen modal
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [savingDoc, setSavingDoc] = useState(false);
  const [docForm, setDocForm] = useState({
    tajuk: '',
    kertas: 'Semua' as KertasSTPM | 'Semua',
    jenis: 'Sukatan MPM' as SukatanDokumenRecord['jenis'],
    pautanUrl: '',
    catatan: '',
  });

  const [confirmDelete, setConfirmDelete] = useState<{
    type: 'topic' | 'doc';
    id: string;
    label: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredTopics = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeTopics.filter((t) => {
      if (paperFilter !== 'all' && t.kertas !== paperFilter) return false;
      if (q) {
        const subText = t.subtopik
          .map((s) => `${s.kod} ${s.tajuk} ${s.hasilPembelajaran}`)
          .join(' ');
        const hay = `${t.kod} ${t.kertas} ${t.tajuk} ${t.ringkasan} ${subText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeTopics, paperFilter, search]);

  const coverageStats = useMemo(() => {
    const allSubs = activeTopics.flatMap((t) => t.subtopik);
    const doneSubs = allSubs.filter((s) => s.selesai).length;
    const totalHours = activeTopics.reduce((sum, t) => sum + (Number(t.jamCadangan) || 0), 0);
    const byPaper = PAPER_META.map((pm) => {
      const list = activeTopics.filter((t) => t.kertas === pm.kertas);
      const subs = list.flatMap((t) => t.subtopik);
      const done = subs.filter((s) => s.selesai).length;
      const hours = list.reduce((s, t) => s + (Number(t.jamCadangan) || 0), 0);
      return {
        ...pm,
        topicCount: list.length,
        subCount: subs.length,
        doneCount: done,
        hours,
        pct: subs.length > 0 ? Math.round((done / subs.length) * 100) : 0,
      };
    });
    return {
      totalTopics: activeTopics.length,
      totalSubs: allSubs.length,
      doneSubs,
      totalHours,
      pct: allSubs.length > 0 ? Math.round((doneSubs / allSubs.length) * 100) : 0,
      byPaper,
    };
  }, [activeTopics]);

  const canModifyTopic = (t: SukatanTopicRecord) =>
    !isReferenceMode &&
    (userRole === 'admin' || (userRole === 'guru' && t.createdBy === currentUid));

  const isExpanded = (id: string) => expandedIds[id] !== false; // Buka secara lalai untuk rujukan pantas

  const handleActivateTracking = async () => {
    if (!canCreate) return;
    setBusyTemplate(true);
    try {
      const rows = buildSukatanTemplate(defaultYear) as unknown as Record<string, unknown>[];
      await onLoadTemplate(rows);
    } finally {
      setBusyTemplate(false);
    }
  };

  const handleToggleSubtopik = async (topic: SukatanTopicRecord, subId: string) => {
    if (!canCreate) return;
    if (isReferenceMode) {
      // Aktifkan sukatan dengan subtopik yang diklik terus ditanda selesai
      setBusyToggle(`${topic.id}:${subId}`);
      try {
        const draft = buildSukatanTemplate(defaultYear).map((t) =>
          t.kod === topic.kod && t.kertas === topic.kertas
            ? {
                ...t,
                subtopik: t.subtopik.map((s) =>
                  s.id === subId ? { ...s, selesai: !s.selesai } : s
                ),
              }
            : t
        );
        await onLoadTemplate(draft as unknown as Record<string, unknown>[]);
      } finally {
        setBusyToggle(null);
      }
      return;
    }

    if (!canModifyTopic(topic)) return;
    setBusyToggle(`${topic.id}:${subId}`);
    try {
      const updatedSubs = topic.subtopik.map((s) =>
        s.id === subId ? { ...s, selesai: !s.selesai } : s
      );
      await onUpdateTopic(topic.id, {
        ...topic,
        subtopik: updatedSubs,
      });
    } finally {
      setBusyToggle(null);
    }
  };

  const openAddTopic = () => {
    const targetPaper: KertasSTPM = paperFilter === 'all' ? '970/1' : paperFilter;
    const targetPenggal = Number(targetPaper.split('/')[1]) as PenggalSTPM;
    const sameCount = activeTopics.filter((t) => t.kertas === targetPaper).length;
    setEditingTopic(null);
    setTopicForm({
      kod: `${targetPenggal}.${sameCount + 1}`,
      kertas: targetPaper,
      penggal: targetPenggal,
      tajuk: '',
      jamCadangan: 12,
      ringkasan: '',
      catatan: '',
      subtopikText: `${targetPenggal}.${sameCount + 1}.1 | Tajuk subtopik | Hasil pembelajaran utama`,
      turutan: activeTopics.length + 1,
    });
    setTopicModalOpen(true);
  };

  const openEditTopic = (t: SukatanTopicRecord) => {
    setEditingTopic(t);
    setTopicForm({
      kod: t.kod,
      kertas: t.kertas,
      penggal: t.penggal,
      tajuk: t.tajuk,
      jamCadangan: t.jamCadangan,
      ringkasan: t.ringkasan,
      catatan: t.catatan,
      subtopikText: t.subtopik
        .map((s) => `${s.kod} | ${s.tajuk} | ${s.hasilPembelajaran}`)
        .join('\n'),
      turutan: t.turutan,
    });
    setTopicModalOpen(true);
  };

  const handleSubmitTopic = async (e: FormEvent) => {
    e.preventDefault();
    if (!topicForm.tajuk.trim()) return;
    setSavingTopic(true);
    try {
      const existingDone = new Map(
        (editingTopic?.subtopik ?? []).map((s) => [s.kod.trim(), s.selesai])
      );
      const parsedSubs: SukatanSubtopik[] = topicForm.subtopikText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line, idx) => {
          const parts = line.split('|').map((p) => p.trim());
          const kod = parts[0] || `${topicForm.kod}.${idx + 1}`;
          const tajuk = parts[1] || parts[0] || `Subtopik ${idx + 1}`;
          const hp = parts[2] || '';
          return {
            id: editingTopic?.subtopik[idx]?.id || `sub_${Date.now()}_${idx}`,
            kod,
            tajuk,
            hasilPembelajaran: hp,
            selesai: existingDone.get(kod) ?? false,
          };
        });

      const payload = {
        kod: topicForm.kod.trim(),
        kertas: topicForm.kertas,
        penggal: topicForm.penggal,
        tajuk: topicForm.tajuk.trim(),
        jamCadangan: Number(topicForm.jamCadangan) || 12,
        ringkasan: topicForm.ringkasan.trim(),
        catatan: topicForm.catatan.trim(),
        subtopik: parsedSubs,
        turutan: Number(topicForm.turutan) || 1,
        tahunAkademik: defaultYear,
      };

      if (editingTopic) {
        await onUpdateTopic(editingTopic.id, payload);
      } else {
        await onCreateTopic(payload);
      }
      setTopicModalOpen(false);
    } finally {
      setSavingTopic(false);
    }
  };

  const handleSubmitDoc = async (e: FormEvent) => {
    e.preventDefault();
    const safeUrl = sanitizeHttpUrl(docForm.pautanUrl, 500);
    if (!docForm.tajuk.trim() || !safeUrl) return;
    setSavingDoc(true);
    try {
      await onCreateDokumen({
        ...docForm,
        pautanUrl: safeUrl,
        tahunAkademik: defaultYear,
      });
      setDocForm({
        tajuk: '',
        kertas: 'Semua',
        jenis: 'Sukatan MPM',
        pautanUrl: '',
        catatan: '',
      });
      setDocModalOpen(false);
    } finally {
      setSavingDoc(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      if (confirmDelete.type === 'topic') {
        await onDeleteTopic(confirmDelete.id, confirmDelete.label);
      } else {
        await onDeleteDokumen(confirmDelete.id, confirmDelete.label);
      }
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Kertas',
      'Penggal',
      'Kod Topik',
      'Tajuk Utama',
      'Jam Cadangan',
      'Kod Subtopik',
      'Subtopik',
      'Hasil Pembelajaran',
      'Status Liputan',
    ];
    const rows: unknown[][] = [];
    for (const t of filteredTopics) {
      if (t.subtopik.length === 0) {
        rows.push([t.kertas, `Penggal ${t.penggal}`, t.kod, t.tajuk, t.jamCadangan, '-', '-', '-', '-']);
      } else {
        for (const s of t.subtopik) {
          rows.push([
            t.kertas,
            `Penggal ${t.penggal}`,
            t.kod,
            t.tajuk,
            t.jamCadangan,
            s.kod,
            s.tajuk,
            s.hasilPembelajaran,
            s.selesai ? 'Selesai' : 'Belum',
          ]);
        }
      }
    }
    downloadCsvFile(`sukatan-stpm-970-${academicYearLabel.replace(/\s+/g, '-')}.csv`, [
      header,
      ...rows,
    ]);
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
              Sukatan Pelajaran &amp; Liputan STPM Seni Visual (Kod 970 · MPM)
            </h1>
            <p className="text-xs text-slate-600">Sesi Akademik {academicYearLabel}</p>
          </div>
        </div>
        <p className="text-xs text-slate-600 font-mono-tabular">
          Liputan: {coverageStats.doneSubs}/{coverageStats.totalSubs} ({coverageStats.pct}%)
        </p>
      </div>

      {/* Header */}
      <div className="no-print flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Sukatan Pelajaran STPM Seni Visual (970)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Panduan kurikulum Majlis Peperiksaan Malaysia (MPM), wajaran kertas, senarai semak
            liputan &amp; pautan dokumen rasmi · Sesi{' '}
            <span className="font-mono-tabular font-medium text-slate-700 dark:text-slate-300">
              {academicYearLabel}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowGradeScale((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white/90 dark:bg-[#131A26] border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Skala Gred MPM
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white/90 dark:bg-[#131A26] border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            CSV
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
              onClick={openAddTopic}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Tambah Topik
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

      {isReferenceMode && canCreate && (
        <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3 rounded-xl border border-slate-200/85 dark:border-slate-700/60 bg-white/80 dark:bg-[#0C1322]/75 text-xs text-slate-600 dark:text-slate-300">
          <p>
            Memaparkan struktur rujukan rasmi <strong className="text-slate-900 dark:text-slate-100">MPM STPM 970</strong> (11 topik utama). Klik mana-mana kotak semak subtopik atau butang di sebelah untuk menyimpan &amp; menjejak liputan bagi sesi {academicYearLabel}.
          </p>
          <button
            type="button"
            disabled={busyTemplate}
            onClick={() => void handleActivateTracking()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border border-blue-200/80 dark:border-blue-800/60 hover:bg-blue-100/70 disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            {busyTemplate ? 'Menyimpan...' : 'Simpan & Aktifkan Penjejakan'}
          </button>
        </div>
      )}

      {/* 3 Paper Overview + Overall Coverage */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <SpotlightCard tone="amber" className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Jumlah Liputan Sukatan
          </p>
          <p className="text-2xl font-bold font-mono-tabular tabular-nums text-slate-900 dark:text-slate-100 mt-1.5">
            <AnimatedNumber value={coverageStats.pct} format={(v) => `${Math.round(v)}%`} />
          </p>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-amber-600 transition-all duration-300"
              style={{ width: `${coverageStats.pct}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
            {coverageStats.doneSubs}/{coverageStats.totalSubs} subtopik · {coverageStats.totalHours}{' '}
            jam cadangan
          </p>
        </SpotlightCard>

        {coverageStats.byPaper.map((pm, idx) => (
          <SpotlightCard
            key={pm.kertas}
            tone={pm.tone}
            delay={(idx + 1) * 0.04}
            onClick={() => setPaperFilter((cur) => (cur === pm.kertas ? 'all' : pm.kertas))}
            className="p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono-tabular font-semibold text-slate-700 dark:text-slate-200">
                {pm.kertas} · {pm.wajaran}
              </span>
              <span className="text-xs font-mono-tabular font-semibold text-slate-600 dark:text-slate-300">
                {pm.pct}%
              </span>
            </div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1 truncate">
              {pm.nama}
            </p>
            <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${pm.barClass}`}
                style={{ width: `${pm.pct}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 truncate">
              {pm.masa} · {pm.doneCount}/{pm.subCount} subtopik ({pm.hours}j)
            </p>
          </SpotlightCard>
        ))}
      </div>

      {/* Collapsible Official MPM Grade Scale Reference */}
      {showGradeScale && (
        <StudioPanel className="p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Skema Pemarkahan &amp; Skala Gred Rasmi STPM (MPM)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Nota: Calon persendirian / sekolah swasta tanpa PBS menduduki Kertas 970/4 (Teori
                Penghasilan Karya, 30%).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowGradeScale(false)}
              aria-label="Tutup skala gred"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 px-3 font-semibold">Gred</th>
                  <th className="py-2 px-3 font-semibold">Julat Markah (%)</th>
                  <th className="py-2 px-3 font-semibold">NGMP</th>
                  <th className="py-2 px-3 font-semibold">Taraf Pencapaian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono-tabular">
                {STPM_GRADE_SCALE.map((band, idx) => {
                  const maxMark = idx === 0 ? 100 : STPM_GRADE_SCALE[idx - 1].minMarkah - 1;
                  return (
                    <tr key={band.gred}>
                      <td className="py-1.5 px-3 font-semibold text-slate-900 dark:text-slate-100">
                        {band.gred}
                      </td>
                      <td className="py-1.5 px-3 text-slate-600 dark:text-slate-300">
                        {band.minMarkah} – {maxMark}
                      </td>
                      <td className="py-1.5 px-3 text-slate-700 dark:text-slate-200">
                        {band.ngmp.toFixed(2)}
                      </td>
                      <td className="py-1.5 px-3 font-sans text-slate-600 dark:text-slate-300">
                        {band.taraf}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </StudioPanel>
      )}

      {/* Search & Paper Filter Bar */}
      <StudioPanel className="no-print p-3.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100/90 dark:bg-slate-900/90 rounded-lg border border-slate-200/70 dark:border-slate-800 overflow-x-auto">
            {(
              [
                { id: 'all', label: 'Semua Kertas (970)' },
                { id: '970/1', label: '970/1 · Penggal 1' },
                { id: '970/2', label: '970/2 · Penggal 2' },
                { id: '970/3', label: '970/3 · PBS Penggal 3' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPaperFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  paperFilter === tab.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kod topik, subtopik, hasil..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>
      </StudioPanel>

      {/* Main Split: Syllabus Topics (8 cols) + Official Documents Repository (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 space-y-3">
          {loading ? (
            <StudioPanel className="p-6 space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-20 rounded-lg bg-slate-100 dark:bg-slate-800/70 animate-pulse"
                />
              ))}
            </StudioPanel>
          ) : filteredTopics.length === 0 ? (
            <StudioPanel className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Tiada topik sukatan sepadan dengan carian anda.
            </StudioPanel>
          ) : (
            filteredTopics.map((topic) => {
              const open = isExpanded(topic.id);
              const done = topic.subtopik.filter((s) => s.selesai).length;
              const total = topic.subtopik.length;
              const pct = total > 0 ? Math.round((done / total) * 100) : 0;
              const editable = canModifyTopic(topic);
              return (
                <StudioPanel key={topic.id} className="overflow-hidden">
                  <div className="px-5 py-4 flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedIds((prev) => ({ ...prev, [topic.id]: !open }))
                      }
                      className="flex items-start gap-2.5 text-left flex-1 min-w-0"
                    >
                      {open ? (
                        <ChevronDown className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                          <span className="font-semibold text-blue-700 dark:text-blue-400">
                            {topic.kertas}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>Penggal {topic.penggal}</span>
                          <span aria-hidden="true">·</span>
                          <span>Topik {topic.kod}</span>
                          <span aria-hidden="true">·</span>
                          <span>{topic.jamCadangan} jam</span>
                        </div>
                        <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                          {topic.kod}. {topic.tajuk}
                        </h2>
                        {topic.ringkasan && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                            {topic.ringkasan}
                          </p>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-mono-tabular font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {done}/{total} ({pct}%)
                      </span>
                      {editable && (
                        <div className="no-print flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => openEditTopic(topic)}
                            aria-label={`Sunting ${topic.tajuk}`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({
                                type: 'topic',
                                id: topic.id,
                                label: `${topic.kod} ${topic.tajuk}`,
                              })
                            }
                            aria-label={`Padam ${topic.tajuk}`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {open && topic.subtopik.length > 0 && (
                    <div className="border-t border-slate-100 dark:border-slate-800/80 divide-y divide-slate-100 dark:divide-slate-800/70">
                      {topic.subtopik.map((sub) => {
                        const toggleKey = `${topic.id}:${sub.id}`;
                        const canCheck = canCreate && (isReferenceMode || editable);
                        return (
                          <div
                            key={sub.id}
                            className="px-5 py-3 flex items-start gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                          >
                            <button
                              type="button"
                              disabled={!canCheck || busyToggle === toggleKey}
                              onClick={() => void handleToggleSubtopik(topic, sub.id)}
                              aria-label={`Tandakan ${sub.kod} ${sub.tajuk}`}
                              className={`mt-0.5 shrink-0 transition-colors ${
                                sub.selesai
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-slate-400 hover:text-blue-600 dark:hover:text-blue-400'
                              } disabled:opacity-50`}
                            >
                              {sub.selesai ? (
                                <CheckSquare className="w-4 h-4" />
                              ) : (
                                <Square className="w-4 h-4" />
                              )}
                            </button>
                            <div className="min-w-0 flex-1">
                              <p
                                className={`text-xs sm:text-sm font-medium ${
                                  sub.selesai
                                    ? 'line-through text-slate-400 dark:text-slate-500'
                                    : 'text-slate-800 dark:text-slate-100'
                                }`}
                              >
                                <span className="font-mono-tabular mr-1.5 text-slate-500 dark:text-slate-400">
                                  {sub.kod}
                                </span>
                                {sub.tajuk}
                              </p>
                              {sub.hasilPembelajaran && (
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                                  {sub.hasilPembelajaran}
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      {topic.catatan && (
                        <div className="px-5 py-2.5 bg-slate-50/60 dark:bg-slate-900/40 text-[11px] text-slate-500 dark:text-slate-400">
                          Catatan peperiksaan: {topic.catatan}
                        </div>
                      )}
                    </div>
                  )}
                </StudioPanel>
              );
            })
          )}
        </div>

        {/* Right Sidebar: Official MPM / Drive PDF Documents */}
        <div className="xl:col-span-4 space-y-4">
          <StudioPanel className="p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Pautan Dokumen Rasmi
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  PDF Sukatan MPM, Manual PBS &amp; soalan contoh
                </p>
              </div>
              {canCreate && (
                <button
                  type="button"
                  onClick={() => setDocModalOpen(true)}
                  className="no-print inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100/70 rounded-lg whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Pautan
                </button>
              )}
            </div>

            {dokumen.length === 0 ? (
              <div className="py-4 text-center space-y-1.5">
                <FileText className="w-7 h-7 text-slate-400 mx-auto" aria-hidden="true" />
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Belum ada pautan PDF disimpan. Tambah pautan Google Drive bagi Sukatan MPM 970,
                  Manual PBS atau koleksi soalan lepas.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {dokumen.map((doc) => {
                  const safeUrl = sanitizeHttpUrl(doc.pautanUrl);
                  const canDel =
                    userRole === 'admin' || (userRole === 'guru' && doc.createdBy === currentUid);
                  return (
                    <div key={doc.id} className="py-3 first:pt-0 last:pb-0 flex items-start gap-2.5">
                      <div className="min-w-0 flex-1">
                        {safeUrl ? (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                          >
                            <span className="truncate">{doc.tajuk}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          </a>
                        ) : (
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                            {doc.tajuk}
                          </p>
                        )}
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {doc.jenis} · <span className="font-mono-tabular">{doc.kertas}</span>
                        </p>
                        {doc.catatan && (
                          <p className="text-[11px] text-slate-400 mt-0.5">{doc.catatan}</p>
                        )}
                      </div>
                      {canDel && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDelete({ type: 'doc', id: doc.id, label: doc.tajuk })
                          }
                          aria-label={`Padam ${doc.tajuk}`}
                          className="no-print p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </StudioPanel>

          <StudioPanel className="p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Ringkasan Format Kertas 970
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {PAPER_META.map((pm) => (
                <div key={pm.kertas} className="py-2.5 first:pt-0 last:pb-0 space-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                      {pm.kertas} · {pm.nama}
                    </span>
                    <span className="font-mono-tabular font-semibold text-blue-700 dark:text-blue-400">
                      {pm.wajaran}
                    </span>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400">{pm.format}</p>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500">
                    Tempoh: {pm.masa}
                  </p>
                </div>
              ))}
            </div>
          </StudioPanel>
        </div>
      </div>

      {/* Add/Edit Topic Modal */}
      {topicModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingTopic ? 'Sunting Topik Sukatan' : 'Tambah Topik Sukatan'}
              </h2>
              <button
                type="button"
                onClick={() => setTopicModalOpen(false)}
                aria-label="Tutup"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSubmitTopic(e)} className="p-5 space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Kertas STPM
                  </label>
                  <select
                    value={topicForm.kertas}
                    onChange={(e) => {
                      const k = e.target.value as KertasSTPM;
                      const p = Number(k.split('/')[1]) as PenggalSTPM;
                      setTopicForm((s) => ({ ...s, kertas: k, penggal: p }));
                    }}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="970/1">970/1 (Penggal 1)</option>
                    <option value="970/2">970/2 (Penggal 2)</option>
                    <option value="970/3">970/3 PBS (Penggal 3)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Kod Topik *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={20}
                    value={topicForm.kod}
                    onChange={(e) => setTopicForm((s) => ({ ...s, kod: e.target.value }))}
                    placeholder="1.6"
                    className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Jam Cadangan
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={topicForm.jamCadangan}
                    onChange={(e) =>
                      setTopicForm((s) => ({ ...s, jamCadangan: Number(e.target.value) || 12 }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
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
                  value={topicForm.tajuk}
                  onChange={(e) => setTopicForm((s) => ({ ...s, tajuk: e.target.value }))}
                  placeholder="Contoh: Seni Visual Kontemporari & Media Baharu"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Ringkasan Skop
                </label>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={topicForm.ringkasan}
                  onChange={(e) => setTopicForm((s) => ({ ...s, ringkasan: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Senarai Subtopik (satu baris setiap subtopik: Kod | Tajuk | Hasil Pembelajaran)
                </label>
                <textarea
                  rows={5}
                  value={topicForm.subtopikText}
                  onChange={(e) => setTopicForm((s) => ({ ...s, subtopikText: e.target.value }))}
                  className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Catatan Peperiksaan / Guru
                </label>
                <input
                  type="text"
                  maxLength={500}
                  value={topicForm.catatan}
                  onChange={(e) => setTopicForm((s) => ({ ...s, catatan: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setTopicModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingTopic}
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg"
                >
                  {savingTopic ? 'Menyimpan...' : editingTopic ? 'Simpan Perubahan' : 'Tambah Topik'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Document Link Modal */}
      {docModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Tambah Pautan Dokumen Rasmi
              </h2>
              <button
                type="button"
                onClick={() => setDocModalOpen(false)}
                aria-label="Tutup"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSubmitDoc(e)} className="p-5 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nama Dokumen *
                </label>
                <input
                  type="text"
                  required
                  maxLength={250}
                  value={docForm.tajuk}
                  onChange={(e) => setDocForm((s) => ({ ...s, tajuk: e.target.value }))}
                  placeholder="Contoh: Sukatan Pelajaran STPM 970 (MPM Semakan)"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Jenis
                  </label>
                  <select
                    value={docForm.jenis}
                    onChange={(e) =>
                      setDocForm((s) => ({
                        ...s,
                        jenis: e.target.value as SukatanDokumenRecord['jenis'],
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="Sukatan MPM">Sukatan MPM</option>
                    <option value="Panduan PBS">Panduan PBS</option>
                    <option value="Soalan Contoh">Soalan Contoh</option>
                    <option value="Rujukan Lain">Rujukan Lain</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Kertas
                  </label>
                  <select
                    value={docForm.kertas}
                    onChange={(e) =>
                      setDocForm((s) => ({
                        ...s,
                        kertas: e.target.value as KertasSTPM | 'Semua',
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="Semua">Semua Kertas</option>
                    <option value="970/1">970/1</option>
                    <option value="970/2">970/2</option>
                    <option value="970/3">970/3 PBS</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Pautan URL (https://...) *
                </label>
                <input
                  type="url"
                  required
                  maxLength={500}
                  value={docForm.pautanUrl}
                  onChange={(e) => setDocForm((s) => ({ ...s, pautanUrl: e.target.value }))}
                  placeholder="https://drive.google.com/file/..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Catatan Ringkas
                </label>
                <input
                  type="text"
                  maxLength={400}
                  value={docForm.catatan}
                  onChange={(e) => setDocForm((s) => ({ ...s, catatan: e.target.value }))}
                  placeholder="Edisi terkini / pautan portal MPM"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setDocModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingDoc}
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg"
                >
                  {savingDoc ? 'Menyimpan...' : 'Simpan Pautan'}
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
              Padam {confirmDelete.type === 'topic' ? 'Topik Sukatan' : 'Pautan Dokumen'}?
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
