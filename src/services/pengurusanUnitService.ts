import { getSupabaseClient, handleDatabaseError, OperationType } from '../lib/supabase';
import { logActivity } from './panitiaService';
import {
  sanitizeHttpUrl,
  SCHOOL_CODE,
  VALID_PENGGAL_REKOD,
  type CartaNodeRecord,
  type CartaPeringkat,
  type KertasSTPM,
  type PenggalRekod,
  type PenggalSTPM,
  type PortalUser,
  type RptRecord,
  type RptStatus,
  type StrategikRecord,
  type StrategikStatus,
  type StrategikTeras,
  type SukatanDokumenRecord,
  type SukatanSubtopik,
  type SukatanTopicRecord,
  type SwotKuadran,
  type SwotRecord,
  type TakwimKategori,
  type TakwimRecord,
  type TakwimStatus,
  type UnitRecordKind,
  type UnitStorageMode,
} from '../types/panitia';

const LOCAL_STORAGE_KEY = `panitia_psv_rekod_pengurusan_${SCHOOL_CODE}`;

interface RawUnitRow {
  id: string;
  jenis: UnitRecordKind;
  tajuk: string;
  penggal: PenggalRekod;
  status: string;
  turutan: number;
  payload: Record<string, unknown>;
  tahun_akademik: number;
  school_code: typeof SCHOOL_CODE;
  is_sample: boolean;
  created_by: string;
  created_by_name: string;
  created_at: string | null;
  updated_at: string | null;
}

export interface UnitManagementBundle {
  storageMode: UnitStorageMode;
  hasPendingLocalRows: boolean;
  localRowCount: number;
  takwim: TakwimRecord[];
  rpt: RptRecord[];
  sukatan: SukatanTopicRecord[];
  sukatanDokumen: SukatanDokumenRecord[];
  carta: CartaNodeRecord[];
  strategik: StrategikRecord[];
  swot: SwotRecord[];
}

function generateId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 10)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${random}`;
}

function clampString(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const num = Math.trunc(Number(val));
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function getSafeUserName(user: PortalUser): string {
  return (user.displayName || user.email || 'Pengguna PSV').slice(0, 120);
}

function normalizePenggalRekod(raw: unknown): PenggalRekod {
  const str = String(raw ?? '').trim();
  return VALID_PENGGAL_REKOD.includes(str as PenggalRekod)
    ? (str as PenggalRekod)
    : 'Sepanjang Tahun';
}

function normalizePenggalNum(raw: unknown): PenggalSTPM {
  const num = Math.trunc(Number(raw));
  if (num === 2) return 2;
  if (num === 3) return 3;
  return 1;
}

function normalizeKertas(raw: unknown): KertasSTPM {
  const str = String(raw ?? '').trim();
  if (str === '970/2') return '970/2';
  if (str === '970/3') return '970/3';
  return '970/1';
}

function normalizeIsoDate(raw: unknown, fallback = ''): string {
  const str = String(raw ?? '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(str) ? str : fallback;
}

function isMissingTableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string; details?: string; hint?: string };
  const code = String(e.code ?? '');
  const msg = `${e.message ?? ''} ${e.details ?? ''} ${e.hint ?? ''}`.toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    code === 'PGRST204' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('schema cache')
  );
}

// ============================================================================
// Simpanan Tempatan (Fallback Selamat jika jadual Supabase belum dicipta)
// ============================================================================

function readLocalRows(): RawUnitRow[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is RawUnitRow =>
        Boolean(item) && typeof item === 'object' && typeof item.id === 'string' && typeof item.jenis === 'string'
    );
  } catch {
    return [];
  }
}

function writeLocalRows(rows: RawUnitRow[]): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(rows));
  } catch {
    // Abaikan jika kuota storan pelayar penuh
  }
}

// ============================================================================
// Pemetaan Baris Mentah <-> Rekod Berjenis (Type-Safe)
// ============================================================================

function baseAudit(row: RawUnitRow) {
  return {
    id: String(row.id),
    tahunAkademik: clampInt(row.tahun_akademik, 2020, 2035, new Date().getFullYear()),
    schoolCode: SCHOOL_CODE,
    isSample: Boolean(row.is_sample),
    createdBy: String(row.created_by ?? ''),
    createdByName: String(row.created_by_name ?? ''),
    createdAt: typeof row.created_at === 'string' ? row.created_at : null,
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null,
  };
}

function mapTakwim(row: RawUnitRow): TakwimRecord {
  const p = row.payload ?? {};
  const validKat: TakwimKategori[] = [
    'Peperiksaan MPM',
    'Pentaksiran PBS',
    'Mesyuarat Unit',
    'Bengkel & Program',
    'Cuti & Semakan',
  ];
  const validStatus: TakwimStatus[] = ['Dirancang', 'Sedang berjalan', 'Selesai', 'Ditunda'];
  const kat = validKat.includes(String(p.kategori) as TakwimKategori)
    ? (String(p.kategori) as TakwimKategori)
    : 'Mesyuarat Unit';
  const status = validStatus.includes(String(row.status) as TakwimStatus)
    ? (String(row.status) as TakwimStatus)
    : 'Dirancang';
  const today = new Date().toISOString().slice(0, 10);
  const tarikhMula = normalizeIsoDate(p.tarikhMula, today);
  const tarikhTamat = normalizeIsoDate(p.tarikhTamat, tarikhMula);
  return {
    ...baseAudit(row),
    tajuk: clampString(row.tajuk, 250),
    kategori: kat,
    penggal: normalizePenggalRekod(row.penggal),
    tarikhMula,
    tarikhTamat,
    masa: clampString(p.masa, 60),
    lokasi: clampString(p.lokasi, 150),
    tindakan: clampString(p.tindakan, 150),
    status,
    catatan: clampString(p.catatan, 500),
  };
}

function mapRpt(row: RawUnitRow): RptRecord {
  const p = row.payload ?? {};
  const validStatus: RptStatus[] = ['Belum Mula', 'Sedang Diajar', 'Selesai', 'Ditangguh'];
  const status = validStatus.includes(String(row.status) as RptStatus)
    ? (String(row.status) as RptStatus)
    : 'Belum Mula';
  const penggalNum = normalizePenggalNum(
    p.penggal ?? (row.penggal === 'Penggal 2' ? 2 : row.penggal === 'Penggal 3' ? 3 : 1)
  );
  return {
    ...baseAudit(row),
    minggu: clampInt(p.minggu ?? row.turutan, 1, 52, 1),
    tarikhMula: normalizeIsoDate(p.tarikhMula, ''),
    tarikhTamat: normalizeIsoDate(p.tarikhTamat, ''),
    penggal: penggalNum,
    kertas: normalizeKertas(p.kertas ?? `970/${penggalNum}`),
    tajuk: clampString(row.tajuk, 250),
    subtopik: clampString(p.subtopik, 500),
    hasilPembelajaran: clampString(p.hasilPembelajaran, 600),
    aktivitiBbm: clampString(p.aktivitiBbm, 600),
    status,
    pautanBahan: sanitizeHttpUrl(p.pautanBahan, 500),
    catatan: clampString(p.catatan, 500),
  };
}

function mapSukatan(row: RawUnitRow): SukatanTopicRecord {
  const p = row.payload ?? {};
  const penggalNum = normalizePenggalNum(
    p.penggal ?? (row.penggal === 'Penggal 2' ? 2 : row.penggal === 'Penggal 3' ? 3 : 1)
  );
  const rawSubs = Array.isArray(p.subtopik) ? p.subtopik : [];
  const subtopik: SukatanSubtopik[] = rawSubs
    .filter((s): s is Record<string, unknown> => Boolean(s) && typeof s === 'object')
    .slice(0, 30)
    .map((s, idx) => ({
      id: clampString(s.id, 64) || `sub_${idx + 1}`,
      kod: clampString(s.kod, 20) || `${clampString(p.kod, 10) || '1.1'}.${idx + 1}`,
      tajuk: clampString(s.tajuk, 200),
      hasilPembelajaran: clampString(s.hasilPembelajaran, 500),
      selesai: Boolean(s.selesai),
    }));

  return {
    ...baseAudit(row),
    kod: clampString(p.kod, 20) || '1.1',
    kertas: normalizeKertas(p.kertas ?? `970/${penggalNum}`),
    penggal: penggalNum,
    tajuk: clampString(row.tajuk, 250),
    jamCadangan: clampInt(p.jamCadangan, 1, 200, 12),
    ringkasan: clampString(p.ringkasan, 600),
    subtopik,
    turutan: clampInt(row.turutan, 0, 10000, 0),
    catatan: clampString(p.catatan, 500),
  };
}

function mapSukatanDokumen(row: RawUnitRow): SukatanDokumenRecord {
  const p = row.payload ?? {};
  const rawKertas = String(p.kertas ?? 'Semua');
  const kertas: KertasSTPM | 'Semua' =
    rawKertas === '970/1' || rawKertas === '970/2' || rawKertas === '970/3'
      ? rawKertas
      : 'Semua';
  const validJenis = ['Sukatan MPM', 'Panduan PBS', 'Soalan Contoh', 'Rujukan Lain'] as const;
  const jenis = validJenis.includes(String(p.jenis) as (typeof validJenis)[number])
    ? (String(p.jenis) as SukatanDokumenRecord['jenis'])
    : 'Sukatan MPM';
  return {
    ...baseAudit(row),
    tajuk: clampString(row.tajuk, 250),
    kertas,
    jenis,
    pautanUrl: sanitizeHttpUrl(p.pautanUrl, 500),
    catatan: clampString(p.catatan, 400),
  };
}

function mapCarta(row: RawUnitRow): CartaNodeRecord {
  const p = row.payload ?? {};
  const peringkat = clampInt(p.peringkat, 1, 5, 4) as CartaPeringkat;
  return {
    ...baseAudit(row),
    nama: clampString(row.tajuk, 150),
    jawatan: clampString(p.jawatan, 120),
    gredJawatan: clampString(p.gredJawatan, 40),
    unitPortfolio: clampString(p.unitPortfolio, 150),
    peringkat,
    turutan: clampInt(row.turutan, 0, 1000, 1),
    emel: clampString(p.emel, 150),
    noTelefon: clampString(p.noTelefon, 30),
    bidangTugas: clampString(p.bidangTugas, 600),
    fotoUrl: sanitizeHttpUrl(p.fotoUrl, 500),
  };
}

function mapStrategik(row: RawUnitRow): StrategikRecord {
  const p = row.payload ?? {};
  const validTeras: StrategikTeras[] = [
    'Kurikulum & Peperiksaan',
    'PBS 970/3 & Studio',
    'Kemenjadian & Pameran',
    'Kompetensi Guru',
  ];
  const validStatus: StrategikStatus[] = [
    'Belum Mula',
    'Di Landasan',
    'Perlu Perhatian',
    'Capai',
  ];
  const teras = validTeras.includes(String(p.teras) as StrategikTeras)
    ? (String(p.teras) as StrategikTeras)
    : 'Kurikulum & Peperiksaan';
  const status = validStatus.includes(String(row.status) as StrategikStatus)
    ? (String(row.status) as StrategikStatus)
    : 'Belum Mula';
  return {
    ...baseAudit(row),
    kod: clampString(p.kod, 20) || 'ST-01',
    tempohPelan: clampString(p.tempohPelan, 40) || `${row.tahun_akademik}–${row.tahun_akademik + 2}`,
    teras,
    isuStrategik: clampString(p.isuStrategik, 500),
    matlamat: clampString(row.tajuk, 250),
    objektif: clampString(p.objektif, 400),
    kpi: clampString(p.kpi, 180),
    tov: clampString(p.tov, 40),
    etr1: clampString(p.etr1, 40),
    etr2: clampString(p.etr2, 40),
    etr3: clampString(p.etr3, 40),
    semasa: clampString(p.semasa, 40),
    peratusCapai: clampInt(p.peratusCapai, 0, 100, 0),
    status,
    programTaktikal: clampString(p.programTaktikal, 250),
    kumpulanSasaran: clampString(p.kumpulanSasaran, 160),
    tempohLaksana: clampString(p.tempohLaksana, 80),
    kosSumber: clampString(p.kosSumber, 140),
    pelanKontingensi: clampString(p.pelanKontingensi, 400),
    penyelaras: clampString(p.penyelaras, 140),
    turutan: clampInt(row.turutan, 0, 1000, 1),
  };
}

function mapSwot(row: RawUnitRow): SwotRecord {
  const p = row.payload ?? {};
  const q = String(p.kuadran ?? 'S');
  const kuadran: SwotKuadran = q === 'W' || q === 'O' || q === 'T' ? q : 'S';
  return {
    ...baseAudit(row),
    kuadran,
    kod: clampString(p.kod, 12) || `${kuadran}1`,
    pernyataan: clampString(row.tajuk, 250),
    impak: p.impak === 'Sederhana' ? 'Sederhana' : 'Tinggi',
    turutan: clampInt(row.turutan, 0, 1000, 1),
  };
}

function buildBundle(
  rows: RawUnitRow[],
  storageMode: UnitStorageMode,
  localRowCount: number
): UnitManagementBundle {
  const takwim: TakwimRecord[] = [];
  const rpt: RptRecord[] = [];
  const sukatan: SukatanTopicRecord[] = [];
  const sukatanDokumen: SukatanDokumenRecord[] = [];
  const carta: CartaNodeRecord[] = [];
  const strategik: StrategikRecord[] = [];
  const swot: SwotRecord[] = [];

  for (const row of rows) {
    switch (row.jenis) {
      case 'takwim':
        takwim.push(mapTakwim(row));
        break;
      case 'rpt':
        rpt.push(mapRpt(row));
        break;
      case 'sukatan':
        sukatan.push(mapSukatan(row));
        break;
      case 'sukatan_dokumen':
        sukatanDokumen.push(mapSukatanDokumen(row));
        break;
      case 'carta':
        carta.push(mapCarta(row));
        break;
      case 'strategik':
        strategik.push(mapStrategik(row));
        break;
      case 'swot':
        swot.push(mapSwot(row));
        break;
    }
  }

  takwim.sort((a, b) => a.tarikhMula.localeCompare(b.tarikhMula));
  rpt.sort((a, b) => a.penggal - b.penggal || a.minggu - b.minggu);
  sukatan.sort((a, b) => a.penggal - b.penggal || a.turutan - b.turutan || a.kod.localeCompare(b.kod));
  carta.sort((a, b) => a.peringkat - b.peringkat || a.turutan - b.turutan || a.nama.localeCompare(b.nama));
  strategik.sort((a, b) => a.turutan - b.turutan || a.kod.localeCompare(b.kod));
  swot.sort((a, b) => a.kuadran.localeCompare(b.kuadran) || a.turutan - b.turutan);

  return {
    storageMode,
    hasPendingLocalRows: storageMode === 'supabase' && localRowCount > 0,
    localRowCount,
    takwim,
    rpt,
    sukatan,
    sukatanDokumen,
    carta,
    strategik,
    swot,
  };
}

function serializeToRowColumns(
  jenis: UnitRecordKind,
  data: Record<string, unknown>,
  defaultYear: number
): {
  jenis: UnitRecordKind;
  tajuk: string;
  penggal: PenggalRekod;
  status: string;
  turutan: number;
  payload: Record<string, unknown>;
  tahun_akademik: number;
} {
  const tahun_akademik = clampInt(data.tahunAkademik, 2020, 2035, defaultYear);

  switch (jenis) {
    case 'takwim': {
      const today = new Date().toISOString().slice(0, 10);
      const tarikhMula = normalizeIsoDate(data.tarikhMula, today);
      const tarikhTamat = normalizeIsoDate(data.tarikhTamat, tarikhMula);
      return {
        jenis,
        tajuk: clampString(data.tajuk, 250) || 'Aktiviti Takwim',
        penggal: normalizePenggalRekod(data.penggal),
        status: clampString(data.status, 60) || 'Dirancang',
        turutan: 0,
        tahun_akademik,
        payload: {
          kategori: clampString(data.kategori, 60) || 'Mesyuarat Unit',
          tarikhMula,
          tarikhTamat: tarikhTamat < tarikhMula ? tarikhMula : tarikhTamat,
          masa: clampString(data.masa, 60),
          lokasi: clampString(data.lokasi, 150),
          tindakan: clampString(data.tindakan, 150),
          catatan: clampString(data.catatan, 500),
        },
      };
    }
    case 'rpt': {
      const penggalNum = normalizePenggalNum(data.penggal);
      const minggu = clampInt(data.minggu, 1, 52, 1);
      return {
        jenis,
        tajuk: clampString(data.tajuk, 250) || `Topik Minggu ${minggu}`,
        penggal: `Penggal ${penggalNum}` as PenggalRekod,
        status: clampString(data.status, 60) || 'Belum Mula',
        turutan: minggu,
        tahun_akademik,
        payload: {
          minggu,
          penggal: penggalNum,
          kertas: normalizeKertas(data.kertas ?? `970/${penggalNum}`),
          tarikhMula: normalizeIsoDate(data.tarikhMula, ''),
          tarikhTamat: normalizeIsoDate(data.tarikhTamat, ''),
          subtopik: clampString(data.subtopik, 500),
          hasilPembelajaran: clampString(data.hasilPembelajaran, 600),
          aktivitiBbm: clampString(data.aktivitiBbm, 600),
          pautanBahan: sanitizeHttpUrl(data.pautanBahan, 500),
          catatan: clampString(data.catatan, 500),
        },
      };
    }
    case 'sukatan': {
      const penggalNum = normalizePenggalNum(data.penggal);
      const rawSubs = Array.isArray(data.subtopik) ? data.subtopik : [];
      const subtopik = rawSubs
        .filter((s): s is Record<string, unknown> => Boolean(s) && typeof s === 'object')
        .slice(0, 30)
        .map((s, idx) => ({
          id: clampString(s.id, 64) || generateId('sub'),
          kod: clampString(s.kod, 20) || `${clampString(data.kod, 10) || '1.1'}.${idx + 1}`,
          tajuk: clampString(s.tajuk, 200),
          hasilPembelajaran: clampString(s.hasilPembelajaran, 500),
          selesai: Boolean(s.selesai),
        }));
      const doneCount = subtopik.filter((s) => s.selesai).length;
      const status =
        subtopik.length > 0 && doneCount === subtopik.length
          ? 'Selesai'
          : doneCount > 0
            ? 'Sedang Diajar'
            : 'Belum Mula';
      return {
        jenis,
        tajuk: clampString(data.tajuk, 250) || 'Topik Sukatan',
        penggal: `Penggal ${penggalNum}` as PenggalRekod,
        status,
        turutan: clampInt(data.turutan, 0, 10000, 0),
        tahun_akademik,
        payload: {
          kod: clampString(data.kod, 20) || '1.1',
          penggal: penggalNum,
          kertas: normalizeKertas(data.kertas ?? `970/${penggalNum}`),
          jamCadangan: clampInt(data.jamCadangan, 1, 200, 12),
          ringkasan: clampString(data.ringkasan, 600),
          subtopik,
          catatan: clampString(data.catatan, 500),
        },
      };
    }
    case 'sukatan_dokumen': {
      return {
        jenis,
        tajuk: clampString(data.tajuk, 250) || 'Dokumen Rujukan',
        penggal: 'Sepanjang Tahun',
        status: 'Aktif',
        turutan: 0,
        tahun_akademik,
        payload: {
          kertas: clampString(data.kertas, 12) || 'Semua',
          jenis: clampString(data.jenis, 40) || 'Sukatan MPM',
          pautanUrl: sanitizeHttpUrl(data.pautanUrl, 500),
          catatan: clampString(data.catatan, 400),
        },
      };
    }
    case 'carta': {
      const peringkat = clampInt(data.peringkat, 1, 5, 4);
      return {
        jenis,
        tajuk: clampString(data.nama, 150) || 'Nama Pegawai',
        penggal: 'Sepanjang Tahun',
        status: `Peringkat ${peringkat}`,
        turutan: clampInt(data.turutan, 0, 1000, 1),
        tahun_akademik,
        payload: {
          jawatan: clampString(data.jawatan, 120) || 'AJK Unit',
          gredJawatan: clampString(data.gredJawatan, 40),
          unitPortfolio: clampString(data.unitPortfolio, 150),
          peringkat,
          emel: clampString(data.emel, 150),
          noTelefon: clampString(data.noTelefon, 30),
          bidangTugas: clampString(data.bidangTugas, 600),
          fotoUrl: sanitizeHttpUrl(data.fotoUrl, 500),
        },
      };
    }
    case 'strategik': {
      return {
        jenis,
        tajuk: clampString(data.matlamat, 250) || 'Matlamat Strategik',
        penggal: 'Sepanjang Tahun',
        status: clampString(data.status, 60) || 'Belum Mula',
        turutan: clampInt(data.turutan, 0, 1000, 1),
        tahun_akademik,
        payload: {
          kod: clampString(data.kod, 20) || 'ST-01',
          tempohPelan: clampString(data.tempohPelan, 40) || `${tahun_akademik}–${tahun_akademik + 2}`,
          teras: clampString(data.teras, 60) || 'Kurikulum & Peperiksaan',
          isuStrategik: clampString(data.isuStrategik, 500),
          objektif: clampString(data.objektif, 400),
          kpi: clampString(data.kpi, 180),
          tov: clampString(data.tov, 40),
          etr1: clampString(data.etr1, 40),
          etr2: clampString(data.etr2, 40),
          etr3: clampString(data.etr3, 40),
          semasa: clampString(data.semasa, 40),
          peratusCapai: clampInt(data.peratusCapai, 0, 100, 0),
          programTaktikal: clampString(data.programTaktikal, 250),
          kumpulanSasaran: clampString(data.kumpulanSasaran, 160),
          tempohLaksana: clampString(data.tempohLaksana, 80),
          kosSumber: clampString(data.kosSumber, 140),
          pelanKontingensi: clampString(data.pelanKontingensi, 400),
          penyelaras: clampString(data.penyelaras, 140),
        },
      };
    }
    case 'swot': {
      const q = String(data.kuadran ?? 'S');
      const kuadran: SwotKuadran = q === 'W' || q === 'O' || q === 'T' ? q : 'S';
      return {
        jenis,
        tajuk: clampString(data.pernyataan, 250) || 'Pernyataan SWOT',
        penggal: 'Sepanjang Tahun',
        status: kuadran,
        turutan: clampInt(data.turutan, 0, 1000, 1),
        tahun_akademik,
        payload: {
          kuadran,
          kod: clampString(data.kod, 12) || `${kuadran}1`,
          impak: data.impak === 'Sederhana' ? 'Sederhana' : 'Tinggi',
        },
      };
    }
  }
}

const MODUL_LOG_LABEL: Record<UnitRecordKind, string> = {
  takwim: 'TAKWIM',
  rpt: 'RPT',
  sukatan: 'SUKATAN',
  sukatan_dokumen: 'SUKATAN',
  carta: 'CARTA ORGANISASI',
  strategik: 'PELAN STRATEGIK',
  swot: 'PELAN STRATEGIK',
};

// ============================================================================
// Operasi CRUD Awam (Supabase Utama + Fallback localStorage Automatik)
// ============================================================================

export async function fetchUnitManagementBundle(): Promise<UnitManagementBundle> {
  const localRows = readLocalRows();
  try {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from('rekod_pengurusan')
      .select('*')
      .eq('school_code', SCHOOL_CODE)
      .order('turutan', { ascending: true });

    if (error) {
      if (isMissingTableError(error)) {
        return buildBundle(localRows, 'local', localRows.length);
      }
      handleDatabaseError(error, OperationType.LIST, 'rekod_pengurusan');
    }

    const dbRows = (data ?? []) as RawUnitRow[];
    return buildBundle(dbRows, 'supabase', localRows.length);
  } catch (err) {
    if (isMissingTableError(err)) {
      return buildBundle(localRows, 'local', localRows.length);
    }
    throw err;
  }
}

export async function createUnitRecord(
  jenis: UnitRecordKind,
  data: Record<string, unknown>,
  user: PortalUser,
  defaultYear: number,
  storageMode: UnitStorageMode,
  isSample = false
): Promise<{ id: string; mode: UnitStorageMode }> {
  const id = generateId(jenis);
  const cols = serializeToRowColumns(jenis, data, defaultYear);
  const nowIso = new Date().toISOString();
  const row: RawUnitRow = {
    id,
    ...cols,
    school_code: SCHOOL_CODE,
    is_sample: isSample,
    created_by: user.uid,
    created_by_name: getSafeUserName(user),
    created_at: nowIso,
    updated_at: nowIso,
  };

  if (storageMode === 'supabase') {
    const client = getSupabaseClient();
    const { error } = await client.from('rekod_pengurusan').insert({
      id: row.id,
      jenis: row.jenis,
      tajuk: row.tajuk,
      penggal: row.penggal,
      status: row.status,
      turutan: row.turutan,
      payload: row.payload,
      tahun_akademik: row.tahun_akademik,
      school_code: row.school_code,
      is_sample: row.is_sample,
      created_by: row.created_by,
      created_by_name: row.created_by_name,
    });
    if (!error) {
      await logActivity(
        user,
        'Tambah',
        MODUL_LOG_LABEL[jenis],
        `Menambah rekod: ${row.tajuk}`
      ).catch(() => undefined);
      return { id, mode: 'supabase' };
    }
    if (!isMissingTableError(error)) {
      handleDatabaseError(error, OperationType.CREATE, `rekod_pengurusan/${id}`);
    }
  }

  const next = [...readLocalRows(), row];
  writeLocalRows(next);
  return { id, mode: 'local' };
}

export async function updateUnitRecord(
  jenis: UnitRecordKind,
  id: string,
  data: Record<string, unknown>,
  user: PortalUser,
  defaultYear: number,
  storageMode: UnitStorageMode
): Promise<UnitStorageMode> {
  const cols = serializeToRowColumns(jenis, data, defaultYear);

  if (storageMode === 'supabase') {
    const client = getSupabaseClient();
    const { error } = await client
      .from('rekod_pengurusan')
      .update({
        tajuk: cols.tajuk,
        penggal: cols.penggal,
        status: cols.status,
        turutan: cols.turutan,
        payload: cols.payload,
        tahun_akademik: cols.tahun_akademik,
      })
      .eq('id', id)
      .eq('school_code', SCHOOL_CODE);

    if (!error) {
      await logActivity(
        user,
        'Sunting',
        MODUL_LOG_LABEL[jenis],
        `Menyunting rekod: ${cols.tajuk}`
      ).catch(() => undefined);
      return 'supabase';
    }
    if (!isMissingTableError(error)) {
      handleDatabaseError(error, OperationType.UPDATE, `rekod_pengurusan/${id}`);
    }
  }

  const nowIso = new Date().toISOString();
  const rows = readLocalRows();
  const updated = rows.map((r) => (r.id === id ? { ...r, ...cols, updated_at: nowIso } : r));
  writeLocalRows(updated);
  return 'local';
}

export async function deleteUnitRecord(
  jenis: UnitRecordKind,
  id: string,
  label: string,
  user: PortalUser,
  storageMode: UnitStorageMode
): Promise<UnitStorageMode> {
  if (storageMode === 'supabase') {
    const client = getSupabaseClient();
    const { error } = await client
      .from('rekod_pengurusan')
      .delete()
      .eq('id', id)
      .eq('school_code', SCHOOL_CODE);

    if (!error) {
      await logActivity(
        user,
        'Padam',
        MODUL_LOG_LABEL[jenis],
        `Memadam rekod: ${label}`
      ).catch(() => undefined);
      return 'supabase';
    }
    if (!isMissingTableError(error)) {
      handleDatabaseError(error, OperationType.DELETE, `rekod_pengurusan/${id}`);
    }
  }

  const next = readLocalRows().filter((r) => r.id !== id);
  writeLocalRows(next);
  return 'local';
}

export async function batchCreateUnitRecords(
  jenis: UnitRecordKind,
  items: Record<string, unknown>[],
  user: PortalUser,
  defaultYear: number,
  storageMode: UnitStorageMode,
  isSample = false
): Promise<{ count: number; mode: UnitStorageMode }> {
  if (items.length === 0) return { count: 0, mode: storageMode };
  const nowIso = new Date().toISOString();
  const userName = getSafeUserName(user);
  const rows: RawUnitRow[] = items.slice(0, 120).map((item) => {
    const cols = serializeToRowColumns(jenis, item, defaultYear);
    return {
      id: generateId(jenis),
      ...cols,
      school_code: SCHOOL_CODE,
      is_sample: isSample,
      created_by: user.uid,
      created_by_name: userName,
      created_at: nowIso,
      updated_at: nowIso,
    };
  });

  if (storageMode === 'supabase') {
    const client = getSupabaseClient();
    const { error } = await client.from('rekod_pengurusan').insert(
      rows.map((r) => ({
        id: r.id,
        jenis: r.jenis,
        tajuk: r.tajuk,
        penggal: r.penggal,
        status: r.status,
        turutan: r.turutan,
        payload: r.payload,
        tahun_akademik: r.tahun_akademik,
        school_code: r.school_code,
        is_sample: r.is_sample,
        created_by: r.created_by,
        created_by_name: r.created_by_name,
      }))
    );

    if (!error) {
      await logActivity(
        user,
        'Import',
        MODUL_LOG_LABEL[jenis],
        `Memuatkan ${rows.length} rekod templat ${MODUL_LOG_LABEL[jenis]} STPM 970`
      ).catch(() => undefined);
      return { count: rows.length, mode: 'supabase' };
    }
    if (!isMissingTableError(error)) {
      handleDatabaseError(error, OperationType.WRITE, 'rekod_pengurusan');
    }
  }

  writeLocalRows([...readLocalRows(), ...rows]);
  return { count: rows.length, mode: 'local' };
}

export async function syncLocalUnitRecordsToSupabase(user: PortalUser): Promise<number> {
  const localRows = readLocalRows();
  if (localRows.length === 0) return 0;

  const client = getSupabaseClient();
  const userName = getSafeUserName(user);
  const toUpsert = localRows.map((r) => ({
    id: r.id,
    jenis: r.jenis,
    tajuk: r.tajuk,
    penggal: r.penggal,
    status: r.status,
    turutan: r.turutan,
    payload: r.payload,
    tahun_akademik: r.tahun_akademik,
    school_code: SCHOOL_CODE,
    is_sample: Boolean(r.is_sample),
    created_by: user.uid,
    created_by_name: userName,
  }));

  const { error } = await client
    .from('rekod_pengurusan')
    .upsert(toUpsert, { onConflict: 'id' });

  if (error) {
    handleDatabaseError(error, OperationType.WRITE, 'rekod_pengurusan/sync');
  }

  writeLocalRows([]);
  await logActivity(
    user,
    'Import',
    'SISTEM',
    `Menyegerak ${toUpsert.length} rekod pengurusan tempatan ke Supabase`
  ).catch(() => undefined);

  return toUpsert.length;
}
