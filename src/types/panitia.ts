export type UserRole = 'admin' | 'guru' | 'lihat';

export type ModuleId =
  | 'ringkasan'
  | 'murid'
  | 'analisis'
  | 'takwim'
  | 'rpt'
  | 'sukatan'
  | 'carta'
  | 'strategik'
  | 'guru'
  | 'program'
  | 'kewangan'
  | 'pengguna';

export const SCHOOL_CODE = 'SMK_SALAPING' as const;
export const BOOTSTRAP_ADMIN_EMAIL = 'frachel16x@gmail.com';

export function normalizeEmail(email: string | null | undefined): string {
  return (email ?? '').trim().toLowerCase();
}

export function isValidEmail(email: string | null | undefined): boolean {
  const cleaned = normalizeEmail(email);
  return cleaned.length >= 5 && cleaned.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned);
}

export function isBootstrapAdminEmail(email: string | null | undefined): boolean {
  return normalizeEmail(email) === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
}

export function isAllowedPortalEmail(email: string | null | undefined): boolean {
  return isValidEmail(email);
}

/**
 * Sahkan URL supaya hanya skim http:// atau https:// dibenarkan (elak javascript: / data:).
 */
export function sanitizeHttpUrl(raw: unknown, maxLen = 500): string {
  const trimmed = String(raw ?? '').trim().slice(0, maxLen);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, maxLen);
    }
    return '';
  } catch {
    return '';
  }
}

// ============================================================================
// Standard Pemarkahan & Penggal STPM Seni Visual (Kod 970 — MPM Tingkatan 6)
// ============================================================================

export type PenggalSTPM = 1 | 2 | 3;

export type PenggalRekod = 'Penggal 1' | 'Penggal 2' | 'Penggal 3' | 'Sepanjang Tahun';

export type MuridStatus = 'Aktif' | 'Calon Ulangan' | 'Berpindah';

export type StatusPBS = 'Belum Mula' | 'Dalam Proses' | 'Selesai' | 'Disahkan';

export type GredSTPM =
  | 'A'
  | 'A-'
  | 'B+'
  | 'B'
  | 'B-'
  | 'C+'
  | 'C'
  | 'C-'
  | 'D+'
  | 'D'
  | 'F'
  | 'TH';

export const STPM_PAPER_WEIGHTS = {
  p1: 0.4, // 970/1 Apresiasi Seni Visual (40%)
  p2: 0.3, // 970/2 Lukisan (30%)
  p3: 0.3, // 970/3 Penghasilan Karya / PBS (30%)
} as const;

export const STPM_GRADE_SCALE: {
  gred: Exclude<GredSTPM, 'TH'>;
  minMarkah: number;
  ngmp: number;
  taraf: 'Cemerlang' | 'Kepujian' | 'Lulus Penuh' | 'Lulus Sebahagian' | 'Gagal';
}[] = [
  { gred: 'A', minMarkah: 80, ngmp: 4.0, taraf: 'Cemerlang' },
  { gred: 'A-', minMarkah: 75, ngmp: 3.67, taraf: 'Cemerlang' },
  { gred: 'B+', minMarkah: 70, ngmp: 3.33, taraf: 'Kepujian' },
  { gred: 'B', minMarkah: 65, ngmp: 3.0, taraf: 'Kepujian' },
  { gred: 'B-', minMarkah: 60, ngmp: 2.67, taraf: 'Kepujian' },
  { gred: 'C+', minMarkah: 55, ngmp: 2.33, taraf: 'Lulus Penuh' },
  { gred: 'C', minMarkah: 50, ngmp: 2.0, taraf: 'Lulus Penuh' },
  { gred: 'C-', minMarkah: 45, ngmp: 1.67, taraf: 'Lulus Sebahagian' },
  { gred: 'D+', minMarkah: 40, ngmp: 1.33, taraf: 'Lulus Sebahagian' },
  { gred: 'D', minMarkah: 35, ngmp: 1.0, taraf: 'Lulus Sebahagian' },
  { gred: 'F', minMarkah: 0, ngmp: 0.0, taraf: 'Gagal' },
];

export const VALID_GRED_STPM: GredSTPM[] = [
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

export const VALID_STATUS_PBS: StatusPBS[] = [
  'Belum Mula',
  'Dalam Proses',
  'Selesai',
  'Disahkan',
];

export const VALID_PENGGAL_REKOD: PenggalRekod[] = [
  'Penggal 1',
  'Penggal 2',
  'Penggal 3',
  'Sepanjang Tahun',
];

export function parseNullableMark(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  const str = String(raw).trim();
  if (str === '' || str === '-' || str.toUpperCase() === 'TH') return null;
  const num = Number(str);
  if (!Number.isFinite(num)) return null;
  const clamped = Math.min(100, Math.max(0, num));
  return Math.round(clamped * 10) / 10;
}

export interface StpmComputedResult {
  markahKeseluruhan: number | null;
  gredSTPM: GredSTPM;
  ngmp: number;
  taraf: string;
  bilKertasDiisi: number;
  isLengkap: boolean;
}

export function scoreToStpmGrade(score: number): {
  gredSTPM: Exclude<GredSTPM, 'TH'>;
  ngmp: number;
  taraf: string;
} {
  for (const band of STPM_GRADE_SCALE) {
    if (score >= band.minMarkah) {
      return { gredSTPM: band.gred, ngmp: band.ngmp, taraf: band.taraf };
    }
  }
  return { gredSTPM: 'F', ngmp: 0.0, taraf: 'Gagal' };
}

/**
 * Kira markah berwajaran STPM Seni Visual (970):
 * - 970/1 Apresiasi Seni Visual: 40%
 * - 970/2 Lukisan: 30%
 * - 970/3 Penghasilan Karya (PBS): 30%
 * Jika hanya 1 atau 2 kertas diisi (Penggal 1 / Penggal 2), markah dinormalkan
 * mengikut jumlah wajaran kertas yang telah diduduki supaya guru dapat melihat
 * anggaran gred & NGMP semasa.
 */
export function computeStpmResult(
  markahP1: number | null,
  markahP2: number | null,
  markahP3: number | null
): StpmComputedResult {
  const entries: { score: number; weight: number }[] = [];
  if (markahP1 !== null && Number.isFinite(markahP1)) {
    entries.push({ score: Math.min(100, Math.max(0, markahP1)), weight: STPM_PAPER_WEIGHTS.p1 });
  }
  if (markahP2 !== null && Number.isFinite(markahP2)) {
    entries.push({ score: Math.min(100, Math.max(0, markahP2)), weight: STPM_PAPER_WEIGHTS.p2 });
  }
  if (markahP3 !== null && Number.isFinite(markahP3)) {
    entries.push({ score: Math.min(100, Math.max(0, markahP3)), weight: STPM_PAPER_WEIGHTS.p3 });
  }

  if (entries.length === 0) {
    return {
      markahKeseluruhan: null,
      gredSTPM: 'TH',
      ngmp: 0,
      taraf: 'Belum Dinilai',
      bilKertasDiisi: 0,
      isLengkap: false,
    };
  }

  const totalWeight = entries.reduce((sum, e) => sum + e.weight, 0);
  const weighted = entries.reduce((sum, e) => sum + e.score * e.weight, 0) / totalWeight;
  const rounded = Math.round(weighted * 10) / 10;
  const { gredSTPM, ngmp, taraf } = scoreToStpmGrade(rounded);

  return {
    markahKeseluruhan: rounded,
    gredSTPM,
    ngmp,
    taraf,
    bilKertasDiisi: entries.length,
    isLengkap: entries.length === 3,
  };
}

export type StpmGradeBand =
  | 'A / A-'
  | 'B+ / B / B-'
  | 'C+ / C'
  | 'C- / D+ / D'
  | 'F'
  | 'TH';

export function getStpmGradeBand(gred: GredSTPM): StpmGradeBand {
  if (gred === 'A' || gred === 'A-') return 'A / A-';
  if (gred === 'B+' || gred === 'B' || gred === 'B-') return 'B+ / B / B-';
  if (gred === 'C+' || gred === 'C') return 'C+ / C';
  if (gred === 'C-' || gred === 'D+' || gred === 'D') return 'C- / D+ / D';
  if (gred === 'F') return 'F';
  return 'TH';
}

export function isLulusPenuhStpm(gred: GredSTPM): boolean {
  return ['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C'].includes(gred);
}

export function isCemerlangStpm(gred: GredSTPM): boolean {
  return gred === 'A' || gred === 'A-';
}

export interface PortalUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  photoURL: string;
}

export interface UserProfile {
  id: string;
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  role: UserRole;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface BaseAuditFields {
  id: string;
  tahunAkademik: number;
  schoolCode: typeof SCHOOL_CODE;
  isSample: boolean;
  createdBy: string;
  createdByName: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface MuridRecord extends BaseAuditFields {
  nama: string;
  penggal: PenggalSTPM;
  kelas: string;
  jantina: 'Lelaki' | 'Perempuan';
  status: MuridStatus;
  markahP1: number | null; // 970/1 Apresiasi Seni Visual (40%)
  markahP2: number | null; // 970/2 Lukisan (30%)
  markahP3: number | null; // 970/3 Penghasilan Karya / PBS (30%)
  markahKeseluruhan: number | null;
  gredSTPM: GredSTPM;
  ngmp: number;
  statusPBS: StatusPBS;
  catatan: string;
}

export interface GuruRecord extends BaseAuditFields {
  nama: string;
  jawatan: string;
  kelasDiajar: string;
  opsyen: string;
  noTelefon: string;
  emel: string;
}

export type ProgramStatus = 'Dirancang' | 'Sedang berjalan' | 'Selesai' | 'Ditunda';

export interface ProgramRecord extends BaseAuditFields {
  nama: string;
  penggal: PenggalRekod;
  tarikhMula: string;
  tarikhTamat: string;
  tempat: string;
  penganjur: string;
  bajet: number;
  perbelanjaanSebenar: number;
  status: ProgramStatus;
  guruBertanggungjawab: string;
  kertasKerjaUrl: string;
}

export type KewanganJenis = 'Terimaan' | 'Belanja';
export type KewanganKategori = 'Bahan seni' | 'Program' | 'Peralatan' | 'Lain-lain';

export interface KewanganRecord extends BaseAuditFields {
  tarikh: string;
  penggal: PenggalRekod;
  butiran: string;
  jenis: KewanganJenis;
  kategori: KewanganKategori;
  amaun: number;
  noResit: string;
}

export type TindakanLog = 'Tambah' | 'Sunting' | 'Padam' | 'Import' | 'Sandaran' | 'Data Contoh';

export interface AktivitiLogRecord {
  id: string;
  tindakan: TindakanLog;
  modul: string;
  butiran: string;
  schoolCode: typeof SCHOOL_CODE;
  userId: string;
  userName: string;
  createdAt?: string | null;
}

export type DomainCollectionName = 'murid' | 'guru' | 'program' | 'kewangan';

// ============================================================================
// Modul Pengurusan Akademik & Strategik (Takwim, RPT, Sukatan, Carta, PSO)
// ============================================================================

export type UnitRecordKind =
  | 'takwim'
  | 'rpt'
  | 'sukatan'
  | 'sukatan_dokumen'
  | 'carta'
  | 'strategik'
  | 'swot';

export type KertasSTPM = '970/1' | '970/2' | '970/3';

export type TakwimKategori =
  | 'Peperiksaan MPM'
  | 'Pentaksiran PBS'
  | 'Mesyuarat Unit'
  | 'Bengkel & Program'
  | 'Cuti & Semakan';

export type TakwimStatus = 'Dirancang' | 'Sedang berjalan' | 'Selesai' | 'Ditunda';

export interface TakwimRecord extends BaseAuditFields {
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
}

export type RptStatus = 'Belum Mula' | 'Sedang Diajar' | 'Selesai' | 'Ditangguh';

export interface RptRecord extends BaseAuditFields {
  minggu: number;
  tarikhMula: string;
  tarikhTamat: string;
  penggal: PenggalSTPM;
  kertas: KertasSTPM;
  tajuk: string;
  subtopik: string;
  hasilPembelajaran: string;
  aktivitiBbm: string;
  status: RptStatus;
  pautanBahan: string;
  catatan: string;
}

export interface SukatanSubtopik {
  id: string;
  kod: string;
  tajuk: string;
  hasilPembelajaran: string;
  selesai: boolean;
}

export interface SukatanTopicRecord extends BaseAuditFields {
  kod: string;
  kertas: KertasSTPM;
  penggal: PenggalSTPM;
  tajuk: string;
  jamCadangan: number;
  ringkasan: string;
  subtopik: SukatanSubtopik[];
  turutan: number;
  catatan: string;
}

export interface SukatanDokumenRecord extends BaseAuditFields {
  tajuk: string;
  kertas: KertasSTPM | 'Semua';
  jenis: 'Sukatan MPM' | 'Panduan PBS' | 'Soalan Contoh' | 'Rujukan Lain';
  pautanUrl: string;
  catatan: string;
}

export type CartaPeringkat = 1 | 2 | 3 | 4 | 5;

export interface CartaNodeRecord extends BaseAuditFields {
  nama: string;
  jawatan: string;
  gredJawatan: string;
  unitPortfolio: string;
  peringkat: CartaPeringkat;
  turutan: number;
  emel: string;
  noTelefon: string;
  bidangTugas: string;
  fotoUrl: string;
}

export type StrategikTeras =
  | 'Kurikulum & Peperiksaan'
  | 'PBS 970/3 & Studio'
  | 'Kemenjadian & Pameran'
  | 'Kompetensi Guru';

export type StrategikStatus = 'Belum Mula' | 'Di Landasan' | 'Perlu Perhatian' | 'Capai';

export interface StrategikRecord extends BaseAuditFields {
  kod: string;
  tempohPelan: string;
  teras: StrategikTeras;
  isuStrategik: string;
  matlamat: string;
  objektif: string;
  kpi: string;
  tov: string;
  etr1: string;
  etr2: string;
  etr3: string;
  semasa: string;
  peratusCapai: number;
  status: StrategikStatus;
  programTaktikal: string;
  kumpulanSasaran: string;
  tempohLaksana: string;
  kosSumber: string;
  pelanKontingensi: string;
  penyelaras: string;
  turutan: number;
}

export type SwotKuadran = 'S' | 'W' | 'O' | 'T';

export interface SwotRecord extends BaseAuditFields {
  kuadran: SwotKuadran;
  kod: string;
  pernyataan: string;
  impak: 'Tinggi' | 'Sederhana';
  turutan: number;
}

export type UnitStorageMode = 'supabase' | 'local';

