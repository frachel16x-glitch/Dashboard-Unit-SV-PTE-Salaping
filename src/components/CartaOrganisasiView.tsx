import { useMemo, useState, type FormEvent } from 'react';
import {
  FileSpreadsheet,
  List,
  Mail,
  Network,
  Pencil,
  Phone,
  Plus,
  Printer,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { buildCartaTemplate, downloadCsvFile } from '../data/stpmTemplates';
import {
  sanitizeHttpUrl,
  type CartaNodeRecord,
  type CartaPeringkat,
  type GuruRecord,
  type UnitStorageMode,
  type UserRole,
} from '../types/panitia';
import { StudioPanel } from './MotionPrimitives';
import { SchoolBadge } from './SchoolBadge';
import { UnitSyncNotice } from './UnitSyncNotice';

interface CartaOrganisasiViewProps {
  nodes: CartaNodeRecord[];
  guruList: GuruRecord[];
  loading: boolean;
  userRole: UserRole;
  currentUid: string;
  defaultYear: number;
  academicYearLabel: string;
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

const TIER_INFO: Record<CartaPeringkat, { label: string; accent: string }> = {
  1: { label: 'Peringkat 1 · Penaung / Pengurusan Tertinggi', accent: 'border-slate-400/80 dark:border-slate-500/70' },
  2: { label: 'Peringkat 2 · Penasihat (PK Tingkatan 6)', accent: 'border-blue-400/70 dark:border-blue-500/60' },
  3: { label: 'Peringkat 3 · Ketua Unit / Ketua Panitia', accent: 'border-fuchsia-400/70 dark:border-fuchsia-500/60' },
  4: { label: 'Peringkat 4 · Setiausaha & Penyelaras', accent: 'border-emerald-400/60 dark:border-emerald-500/50' },
  5: { label: 'Peringkat 5 · Guru Akademik T6 / AJK', accent: 'border-slate-300/80 dark:border-slate-700' },
};

function getInitials(name: string): string {
  const cleaned = name
    .replace(/^(cikgu|en\.?|encik|pn\.?|puan|dr\.?|tn\.?|tuan|ustaz|ustazah)\s+/i, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function guessTierFromJawatan(jawatan: string): CartaPeringkat {
  const j = jawatan.toLowerCase();
  if (j.includes('pengetua') || j.includes('penaung')) return 1;
  if (j.includes('penolong kanan') || j.includes('pk ') || j.includes('penasihat')) return 2;
  if (j.includes('ketua unit') || j.includes('ketua panitia')) return 3;
  if (j.includes('setiausaha') || j.includes('penyelaras')) return 4;
  return 5;
}

export function CartaOrganisasiView({
  nodes,
  guruList,
  loading,
  userRole,
  currentUid,
  defaultYear,
  academicYearLabel,
  storageMode,
  hasPendingLocalRows,
  localRowCount,
  onCreate,
  onUpdate,
  onDelete,
  onLoadTemplate,
  onSyncLocal,
  onRefresh,
}: CartaOrganisasiViewProps) {
  const canCreate = userRole === 'admin' || userRole === 'guru';
  const [viewMode, setViewMode] = useState<'carta' | 'senarai'>('carta');
  const [busyBatch, setBusyBatch] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CartaNodeRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<CartaNodeRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [formState, setFormState] = useState({
    nama: '',
    jawatan: '',
    gredJawatan: '',
    unitPortfolio: '',
    peringkat: 4 as CartaPeringkat,
    turutan: 1,
    emel: '',
    noTelefon: '',
    bidangTugas: '',
    fotoUrl: '',
    tahunAkademik: defaultYear,
  });

  const tiers = useMemo(() => {
    return ([1, 2, 3, 4, 5] as CartaPeringkat[])
      .map((level) => ({
        level,
        ...TIER_INFO[level],
        members: nodes
          .filter((n) => n.peringkat === level)
          .sort((a, b) => a.turutan - b.turutan || a.nama.localeCompare(b.nama)),
      }))
      .filter((t) => t.members.length > 0);
  }, [nodes]);

  const unimportedGuru = useMemo(() => {
    const existingNames = new Set(nodes.map((n) => n.nama.trim().toLowerCase()));
    return guruList.filter((g) => !existingNames.has(g.nama.trim().toLowerCase()));
  }, [nodes, guruList]);

  const canModify = (rec: CartaNodeRecord) =>
    userRole === 'admin' || (userRole === 'guru' && rec.createdBy === currentUid);

  const openAdd = (presetLevel: CartaPeringkat = 4) => {
    const countInLevel = nodes.filter((n) => n.peringkat === presetLevel).length;
    setEditing(null);
    setFormState({
      nama: '',
      jawatan: '',
      gredJawatan: '',
      unitPortfolio: '',
      peringkat: presetLevel,
      turutan: countInLevel + 1,
      emel: '',
      noTelefon: '',
      bidangTugas: '',
      fotoUrl: '',
      tahunAkademik: defaultYear,
    });
    setModalOpen(true);
  };

  const openEdit = (rec: CartaNodeRecord) => {
    setEditing(rec);
    setFormState({
      nama: rec.nama,
      jawatan: rec.jawatan,
      gredJawatan: rec.gredJawatan,
      unitPortfolio: rec.unitPortfolio,
      peringkat: rec.peringkat,
      turutan: rec.turutan,
      emel: rec.emel,
      noTelefon: rec.noTelefon,
      bidangTugas: rec.bidangTugas,
      fotoUrl: rec.fotoUrl,
      tahunAkademik: rec.tahunAkademik,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!formState.nama.trim() || !formState.jawatan.trim()) return;
    setSaving(true);
    try {
      const payload = {
        ...formState,
        fotoUrl: sanitizeHttpUrl(formState.fotoUrl, 500),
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
      await onDelete(confirmDelete.id, `${confirmDelete.jawatan} — ${confirmDelete.nama}`);
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleLoadTemplateClick = async () => {
    setBusyBatch(true);
    try {
      const rows = buildCartaTemplate(defaultYear) as unknown as Record<string, unknown>[];
      await onLoadTemplate(rows);
    } finally {
      setBusyBatch(false);
    }
  };

  const handleImportFromGuru = async () => {
    if (unimportedGuru.length === 0) return;
    setBusyBatch(true);
    try {
      const rows = unimportedGuru.map((g, idx) => ({
        nama: g.nama,
        jawatan: g.jawatan || 'Guru Akademik Tingkatan 6',
        gredJawatan: '',
        unitPortfolio: g.kelasDiajar ? `Kelas: ${g.kelasDiajar}` : g.opsyen,
        peringkat: guessTierFromJawatan(g.jawatan),
        turutan: idx + 1,
        emel: g.emel,
        noTelefon: g.noTelefon,
        bidangTugas: `Opsyen ${g.opsyen || 'Seni Visual'} · Mengajar ${g.kelasDiajar || 'Tingkatan 6'}.`,
        fotoUrl: '',
        tahunAkademik: defaultYear,
      }));
      await onLoadTemplate(rows);
    } finally {
      setBusyBatch(false);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Peringkat',
      'Turutan',
      'Jawatan',
      'Nama Pegawai / Guru',
      'Gred',
      'Unit / Portfolio',
      'No. Telefon',
      'E-mel',
      'Bidang Tugas',
    ];
    const rows = nodes.map((n) => [
      `Peringkat ${n.peringkat}`,
      n.turutan,
      n.jawatan,
      n.nama,
      n.gredJawatan || '-',
      n.unitPortfolio || '-',
      n.noTelefon || '-',
      n.emel || '-',
      n.bidangTugas || '-',
    ]);
    downloadCsvFile(`carta-organisasi-psv-${academicYearLabel.replace(/\s+/g, '-')}.csv`, [
      header,
      ...rows,
    ]);
  };

  return (
    <div className="space-y-6">
      {/* Official Print Header */}
      <div className="hidden print:flex items-center justify-between border-b-2 border-slate-900 pb-4 mb-4">
        <div className="flex items-center gap-3">
          <SchoolBadge className="w-14 h-14" />
          <div>
            <p className="text-xs font-semibold text-slate-600">
              PUSAT TINGKATAN ENAM (PTE) SMK SALAPING, KOTA MARUDU, SABAH
            </p>
            <h1 className="text-lg font-bold text-slate-900">
              Carta Organisasi Jawatankuasa Unit Seni Visual (STPM 970)
            </h1>
            <p className="text-xs text-slate-600">Sesi Akademik {academicYearLabel}</p>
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
            Carta Organisasi Unit Seni Visual
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Struktur jawatankuasa, portfolio PBS 970/3 dan bidang tugas PTE SMK Salaping · Sesi{' '}
            <span className="font-mono-tabular font-medium text-slate-700 dark:text-slate-300">
              {academicYearLabel}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100/90 dark:bg-slate-900/90 rounded-lg border border-slate-200/70 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('carta')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'carta'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Network className="w-3.5 h-3.5" aria-hidden="true" />
              Carta Hierarki
            </button>
            <button
              type="button"
              onClick={() => setViewMode('senarai')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'senarai'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <List className="w-3.5 h-3.5" aria-hidden="true" />
              Bidang Tugas
            </button>
          </div>

          {canCreate && unimportedGuru.length > 0 && (
            <button
              type="button"
              disabled={busyBatch}
              onClick={() => void handleImportFromGuru()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border border-blue-200/80 dark:border-blue-800/60 hover:bg-blue-100/70 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              Import Guru ({unimportedGuru.length})
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={nodes.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white/90 dark:bg-[#131A26] border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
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
            Cetak Carta
          </button>
          {canCreate && (
            <button
              type="button"
              onClick={() => openAdd(4)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Tambah Jawatan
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

      {/* Content */}
      {loading ? (
        <StudioPanel className="p-8 space-y-4">
          <div className="h-24 max-w-xs mx-auto rounded-xl bg-slate-100 dark:bg-slate-800/70 animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-4xl mx-auto">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-28 rounded-xl bg-slate-100 dark:bg-slate-800/70 animate-pulse"
              />
            ))}
          </div>
        </StudioPanel>
      ) : nodes.length === 0 ? (
        <StudioPanel className="p-10 text-center">
          <Network className="w-10 h-10 text-slate-400 dark:text-slate-500 mx-auto" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
            Carta organisasi belum disediakan
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Bina carta organisasi Unit Seni Visual PTE SMK Salaping dengan menambah jawatan, import
            daripada direktori guru sedia ada, atau muatkan templat rasmi 5 peringkat.
          </p>
          {canCreate && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => openAdd(1)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Tambah Jawatan
              </button>
              <button
                type="button"
                disabled={busyBatch}
                onClick={() => void handleLoadTemplateClick()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                <Network className="w-3.5 h-3.5" aria-hidden="true" />
                {busyBatch ? 'Memuatkan...' : 'Muat Templat Carta PTE'}
              </button>
              {unimportedGuru.length > 0 && (
                <button
                  type="button"
                  disabled={busyBatch}
                  onClick={() => void handleImportFromGuru()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 rounded-lg hover:bg-blue-100/70 whitespace-nowrap"
                >
                  <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  Import Direktori Guru ({unimportedGuru.length})
                </button>
              )}
            </div>
          )}
        </StudioPanel>
      ) : viewMode === 'carta' ? (
        <StudioPanel className="p-6 sm:p-8 overflow-x-auto">
          {/* Official crest header inside org chart canvas */}
          <div className="text-center mb-8">
            <div className="flex justify-center mb-2">
              <SchoolBadge className="w-12 h-12" />
            </div>
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
              Jawatankuasa Unit Seni Visual (STPM 970)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              PTE SMK Salaping, Kota Marudu · Sesi Akademik {academicYearLabel} · {nodes.length}{' '}
              jawatan
            </p>
          </div>

          <div className="flex flex-col items-center min-w-[300px]">
            {tiers.map((tier, tierIdx) => {
              const multi = tier.members.length > 1;
              return (
                <div key={tier.level} className="w-full flex flex-col items-center">
                  {/* Vertical connector from previous tier */}
                  {tierIdx > 0 && (
                    <div
                      className="w-px h-7 bg-slate-300 dark:bg-slate-700"
                      aria-hidden="true"
                    />
                  )}

                  {/* Horizontal branch bar for multi-member tiers */}
                  {tierIdx > 0 && multi && (
                    <div
                      className="hidden md:block h-px bg-slate-300 dark:bg-slate-700 mb-0"
                      style={{
                        width:
                          tier.members.length === 2
                            ? '44%'
                            : tier.members.length === 3
                              ? '68%'
                              : '82%',
                      }}
                      aria-hidden="true"
                    />
                  )}

                  <div
                    className={`w-full flex flex-wrap justify-center gap-4 ${
                      tier.members.length === 1 ? 'max-w-sm' : 'max-w-5xl'
                    }`}
                  >
                    {tier.members.map((member) => {
                      const editable = canModify(member);
                      const safeFoto = sanitizeHttpUrl(member.fotoUrl);
                      const showImg = Boolean(safeFoto) && !failedImages[member.id];
                      return (
                        <div
                          key={member.id}
                          className="flex flex-col items-center w-full sm:w-[260px]"
                        >
                          {tierIdx > 0 && multi && (
                            <div
                              className="hidden md:block w-px h-5 bg-slate-300 dark:bg-slate-700"
                              aria-hidden="true"
                            />
                          )}
                          <div
                            className={`group relative w-full rounded-xl bg-white dark:bg-[#0F172A] border ${tier.accent} p-4 text-center transition-colors`}
                          >
                            {editable && (
                              <div className="no-print absolute top-2.5 right-2.5 flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                                <button
                                  type="button"
                                  onClick={() => openEdit(member)}
                                  aria-label={`Sunting ${member.nama}`}
                                  className="p-1 rounded-md text-slate-400 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDelete(member)}
                                  aria-label={`Padam ${member.nama}`}
                                  className="p-1 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}

                            <div className="mx-auto mb-2.5 w-12 h-12 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-sm font-bold text-slate-700 dark:text-slate-200">
                              {showImg ? (
                                <img
                                  src={safeFoto}
                                  alt={member.nama}
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setFailedImages((prev) => ({ ...prev, [member.id]: true }))
                                  }
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                getInitials(member.nama)
                              )}
                            </div>

                            <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                              {member.jawatan}
                            </p>
                            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5 leading-snug">
                              {member.nama}
                            </h3>

                            {(member.gredJawatan || member.unitPortfolio) && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                                {[member.gredJawatan, member.unitPortfolio]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            )}

                            {member.bidangTugas && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 leading-relaxed line-clamp-3">
                                {member.bidangTugas}
                              </p>
                            )}

                            {(member.emel || member.noTelefon) && (
                              <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                                {member.noTelefon && (
                                  <span className="inline-flex items-center gap-1">
                                    <Phone className="w-3 h-3" aria-hidden="true" />
                                    {member.noTelefon}
                                  </span>
                                )}
                                {member.emel && (
                                  <span className="inline-flex items-center gap-1 truncate max-w-[200px]">
                                    <Mail className="w-3 h-3 shrink-0" aria-hidden="true" />
                                    <span className="truncate">{member.emel}</span>
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </StudioPanel>
      ) : (
        <StudioPanel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Peringkat</th>
                  <th className="py-3 px-4 font-semibold">Jawatan</th>
                  <th className="py-3 px-4 font-semibold">Nama Pegawai / Guru</th>
                  <th className="py-3 px-4 font-semibold">Portfolio / Gred</th>
                  <th className="py-3 px-4 font-semibold min-w-[260px]">Bidang Tugas Utama</th>
                  <th className="py-3 px-4 font-semibold">Perhubungan</th>
                  <th className="no-print py-3 px-4 font-semibold text-right whitespace-nowrap">
                    Urus
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {nodes.map((member) => {
                  const editable = canModify(member);
                  return (
                    <tr
                      key={member.id}
                      className="align-top hover:bg-slate-50/70 dark:hover:bg-slate-800/35 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono-tabular whitespace-nowrap text-slate-600 dark:text-slate-300">
                        Aras {member.peringkat}.{member.turutan}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-blue-700 dark:text-blue-400">
                        {member.jawatan}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                        {member.nama}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                        {[member.gredJawatan, member.unitPortfolio].filter(Boolean).join(' · ') ||
                          '-'}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 leading-relaxed">
                        {member.bidangTugas || '-'}
                      </td>
                      <td className="py-3.5 px-4 font-mono-tabular text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {member.noTelefon && <span className="block">{member.noTelefon}</span>}
                        {member.emel && <span className="block">{member.emel}</span>}
                        {!member.noTelefon && !member.emel && '-'}
                      </td>
                      <td className="no-print py-3.5 px-4 text-right whitespace-nowrap">
                        {editable ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(member)}
                              aria-label={`Sunting ${member.nama}`}
                              className="p-1.5 rounded-md text-slate-500 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(member)}
                              aria-label={`Padam ${member.nama}`}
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
                  );
                })}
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
        >
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editing ? 'Sunting Jawatan Carta' : 'Tambah Jawatan Carta'}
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nama Penuh Pegawai / Guru *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={150}
                    value={formState.nama}
                    onChange={(e) => setFormState((s) => ({ ...s, nama: e.target.value }))}
                    placeholder="Contoh: Cikgu Norazlina binti Osman"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Jawatan dalam Carta *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={formState.jawatan}
                    onChange={(e) => setFormState((s) => ({ ...s, jawatan: e.target.value }))}
                    placeholder="Contoh: Penyelaras PBS 970/3"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Peringkat Hierarki
                  </label>
                  <select
                    value={formState.peringkat}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        peringkat: Number(e.target.value) as CartaPeringkat,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value={1}>Aras 1 — Penaung / Pengetua</option>
                    <option value={2}>Aras 2 — Penasihat / PK Tingkatan 6</option>
                    <option value={3}>Aras 3 — Ketua Unit / Panitia</option>
                    <option value={4}>Aras 4 — Setiausaha &amp; Penyelaras</option>
                    <option value={5}>Aras 5 — Guru Akademik T6 / AJK</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Turutan (Kiri ke Kanan)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={formState.turutan}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, turutan: Number(e.target.value) || 1 }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Gred Jawatan
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={formState.gredJawatan}
                    onChange={(e) => setFormState((s) => ({ ...s, gredJawatan: e.target.value }))}
                    placeholder="Contoh: DG48 / DG44"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Unit / Portfolio
                  </label>
                  <input
                    type="text"
                    maxLength={150}
                    value={formState.unitPortfolio}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, unitPortfolio: e.target.value }))
                    }
                    placeholder="Contoh: Pentaksiran 970/3 MPM"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    No. Telefon
                  </label>
                  <input
                    type="tel"
                    maxLength={30}
                    value={formState.noTelefon}
                    onChange={(e) => setFormState((s) => ({ ...s, noTelefon: e.target.value }))}
                    placeholder="013-8812450"
                    className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    E-mel
                  </label>
                  <input
                    type="email"
                    maxLength={150}
                    value={formState.emel}
                    onChange={(e) => setFormState((s) => ({ ...s, emel: e.target.value }))}
                    placeholder="nama@gmail.com"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Bidang Tugas Utama
                </label>
                <textarea
                  rows={3}
                  maxLength={600}
                  value={formState.bidangTugas}
                  onChange={(e) => setFormState((s) => ({ ...s, bidangTugas: e.target.value }))}
                  placeholder="Ringkasan peranan dan tanggungjawab dalam Unit Seni Visual..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Pautan Gambar Profil (Pilihan, https://...)
                </label>
                <input
                  type="url"
                  maxLength={500}
                  value={formState.fotoUrl}
                  onChange={(e) => setFormState((s) => ({ ...s, fotoUrl: e.target.value }))}
                  placeholder="Biarkan kosong untuk paparan huruf awal nama"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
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
                  {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Tambah Jawatan'}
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
              Padam Jawatan daripada Carta?
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Padam{' '}
              <span className="font-semibold text-slate-900 dark:text-white">
                {confirmDelete.jawatan} ({confirmDelete.nama})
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
