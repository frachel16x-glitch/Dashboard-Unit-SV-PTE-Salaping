import { getSupabaseClient, handleDatabaseError, OperationType } from '../lib/supabase';
import {
  isBootstrapAdminEmail,
  normalizeEmail,
  sanitizeHttpUrl,
  SCHOOL_CODE,
  type AktivitiLogRecord,
  type DomainCollectionName,
  type GuruRecord,
  type KewanganKategori,
  type KewanganJenis,
  type KewanganRecord,
  type MuridRecord,
  type MuridStatus,
  type PortalUser,
  type ProgramRecord,
  type ProgramStatus,
  type TahapPBD,
  type TindakanLog,
  type UserProfile,
  type UserRole,
} from '../types/panitia';

const MAX_CSV_IMPORT_ROWS = 500;
const MAX_BACKUP_IMPORT_ROWS = 1000;

function generateDocId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 10)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${random}`;
}

function getSafeUserName(user: PortalUser): string {
  return (user.displayName || user.email || 'Pengguna PSV').slice(0, 120);
}

function clampString(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const num = Math.trunc(Number(val));
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function clampFloat(val: unknown, min = 0): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num < min) return min;
  return Math.round(num * 100) / 100;
}

// ============================================================================
// Pemetaan Baris PostgreSQL (snake_case) <-> Jenis Aplikasi (camelCase)
// ============================================================================

type DbRow = Record<string, unknown>;

export function mapProfileRow(row: DbRow): UserProfile {
  const roleVal = String(row.role ?? 'lihat');
  const role: UserRole =
    roleVal === 'admin' || roleVal === 'guru' || roleVal === 'lihat' ? roleVal : 'lihat';
  return {
    id: String(row.id ?? ''),
    uid: String(row.id ?? ''),
    displayName: String(row.display_name ?? row.email ?? 'Pengguna PSV'),
    email: normalizeEmail(String(row.email ?? '')),
    photoURL: sanitizeHttpUrl(row.photo_url),
    role,
    createdAt: typeof row.created_at === 'string' ? row.created_at : null,
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null,
  };
}

export function mapMuridRow(row: DbRow): MuridRecord {
  return {
    id: String(row.id ?? ''),
    nama: String(row.nama ?? ''),
    tingkatan: Number(row.tingkatan ?? 1),
    kelas: String(row.kelas ?? ''),
    jantina: row.jantina === 'Perempuan' ? 'Perempuan' : 'Lelaki',
    status: String(row.status ?? 'Aktif') as MuridStatus,
    pencapaianPBD: String(row.pencapaian_pbd ?? 'Tahap 4') as TahapPBD,
    catatan: String(row.catatan ?? ''),
    tahunAkademik: Number(row.tahun_akademik ?? new Date().getFullYear()),
    schoolCode: SCHOOL_CODE,
    isSample: Boolean(row.is_sample),
    createdBy: String(row.created_by ?? ''),
    createdByName: String(row.created_by_name ?? ''),
    createdAt: typeof row.created_at === 'string' ? row.created_at : null,
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null,
  };
}

export function mapGuruRow(row: DbRow): GuruRecord {
  return {
    id: String(row.id ?? ''),
    nama: String(row.nama ?? ''),
    jawatan: String(row.jawatan ?? ''),
    kelasDiajar: String(row.kelas_diajar ?? ''),
    opsyen: String(row.opsyen ?? ''),
    noTelefon: String(row.no_telefon ?? ''),
    emel: String(row.emel ?? ''),
    tahunAkademik: Number(row.tahun_akademik ?? new Date().getFullYear()),
    schoolCode: SCHOOL_CODE,
    isSample: Boolean(row.is_sample),
    createdBy: String(row.created_by ?? ''),
    createdByName: String(row.created_by_name ?? ''),
    createdAt: typeof row.created_at === 'string' ? row.created_at : null,
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null,
  };
}

export function mapProgramRow(row: DbRow): ProgramRecord {
  return {
    id: String(row.id ?? ''),
    nama: String(row.nama ?? ''),
    tarikhMula: String(row.tarikh_mula ?? ''),
    tarikhTamat: String(row.tarikh_tamat ?? ''),
    tempat: String(row.tempat ?? ''),
    penganjur: String(row.penganjur ?? ''),
    bajet: Number(row.bajet ?? 0),
    perbelanjaanSebenar: Number(row.perbelanjaan_sebenar ?? 0),
    status: String(row.status ?? 'Dirancang') as ProgramStatus,
    guruBertanggungjawab: String(row.guru_bertanggungjawab ?? ''),
    kertasKerjaUrl: sanitizeHttpUrl(row.kertas_kerja_url),
    tahunAkademik: Number(row.tahun_akademik ?? new Date().getFullYear()),
    schoolCode: SCHOOL_CODE,
    isSample: Boolean(row.is_sample),
    createdBy: String(row.created_by ?? ''),
    createdByName: String(row.created_by_name ?? ''),
    createdAt: typeof row.created_at === 'string' ? row.created_at : null,
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null,
  };
}

export function mapKewanganRow(row: DbRow): KewanganRecord {
  return {
    id: String(row.id ?? ''),
    tarikh: String(row.tarikh ?? ''),
    butiran: String(row.butiran ?? ''),
    jenis: (row.jenis === 'Terimaan' ? 'Terimaan' : 'Belanja') as KewanganJenis,
    kategori: String(row.kategori ?? 'Bahan seni') as KewanganKategori,
    amaun: Number(row.amaun ?? 0),
    noResit: String(row.no_resit ?? ''),
    tahunAkademik: Number(row.tahun_akademik ?? new Date().getFullYear()),
    schoolCode: SCHOOL_CODE,
    isSample: Boolean(row.is_sample),
    createdBy: String(row.created_by ?? ''),
    createdByName: String(row.created_by_name ?? ''),
    createdAt: typeof row.created_at === 'string' ? row.created_at : null,
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null,
  };
}

export function mapLogRow(row: DbRow): AktivitiLogRecord {
  return {
    id: String(row.id ?? ''),
    tindakan: String(row.tindakan ?? 'Tambah') as TindakanLog,
    modul: String(row.modul ?? ''),
    butiran: String(row.butiran ?? ''),
    schoolCode: SCHOOL_CODE,
    userId: String(row.user_id ?? ''),
    userName: String(row.user_name ?? ''),
    createdAt: typeof row.created_at === 'string' ? row.created_at : null,
  };
}

function toDbDomainColumns(
  collectionName: DomainCollectionName,
  raw: Record<string, unknown>,
  defaultYear: number
): { dbColumns: DbRow; displayLabel: string } {
  const tahunAkademik = clampInt(raw.tahunAkademik, 2020, 2035, defaultYear);

  switch (collectionName) {
    case 'murid': {
      const nama = clampString(raw.nama, 150);
      const tingkatan = clampInt(raw.tingkatan, 1, 5, 1);
      const jantina = raw.jantina === 'Perempuan' ? 'Perempuan' : 'Lelaki';
      const validStatuses = ['Aktif', 'Kelab dan Bakat', 'Berpindah'];
      const status = validStatuses.includes(String(raw.status))
        ? String(raw.status)
        : 'Aktif';
      const validPbd = ['Tahap 1', 'Tahap 2', 'Tahap 3', 'Tahap 4', 'Tahap 5', 'Tahap 6'];
      const pencapaianPBD = validPbd.includes(String(raw.pencapaianPBD))
        ? String(raw.pencapaianPBD)
        : 'Tahap 4';
      return {
        displayLabel: nama,
        dbColumns: {
          nama,
          tingkatan,
          kelas: clampString(raw.kelas, 60),
          jantina,
          status,
          pencapaian_pbd: pencapaianPBD,
          catatan: clampString(raw.catatan, 500),
          tahun_akademik: tahunAkademik,
        },
      };
    }
    case 'guru': {
      const nama = clampString(raw.nama, 150);
      return {
        displayLabel: nama,
        dbColumns: {
          nama,
          jawatan: clampString(raw.jawatan, 100),
          kelas_diajar: clampString(raw.kelasDiajar, 200),
          opsyen: clampString(raw.opsyen, 120),
          no_telefon: clampString(raw.noTelefon, 30),
          emel: clampString(raw.emel, 150),
          tahun_akademik: tahunAkademik,
        },
      };
    }
    case 'program': {
      const nama = clampString(raw.nama, 200);
      const validStatus = ['Dirancang', 'Sedang berjalan', 'Selesai', 'Ditunda'];
      const status = validStatus.includes(String(raw.status))
        ? String(raw.status)
        : 'Dirancang';
      const today = new Date().toISOString().slice(0, 10);
      const tarikhMula = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.tarikhMula))
        ? String(raw.tarikhMula)
        : today;
      const tarikhTamat = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.tarikhTamat))
        ? String(raw.tarikhTamat)
        : tarikhMula;
      return {
        displayLabel: nama,
        dbColumns: {
          nama,
          tarikh_mula: tarikhMula,
          tarikh_tamat: tarikhTamat,
          tempat: clampString(raw.tempat, 150),
          penganjur: clampString(raw.penganjur, 150),
          bajet: clampFloat(raw.bajet, 0),
          perbelanjaan_sebenar: clampFloat(raw.perbelanjaanSebenar, 0),
          status,
          guru_bertanggungjawab: clampString(raw.guruBertanggungjawab, 150),
          kertas_kerja_url: sanitizeHttpUrl(raw.kertasKerjaUrl, 500),
          tahun_akademik: tahunAkademik,
        },
      };
    }
    case 'kewangan': {
      const butiran = clampString(raw.butiran, 250);
      const jenis = raw.jenis === 'Terimaan' ? 'Terimaan' : 'Belanja';
      const validKat = ['Bahan seni', 'Program', 'Peralatan', 'Lain-lain'];
      const kategori = validKat.includes(String(raw.kategori))
        ? String(raw.kategori)
        : 'Bahan seni';
      const today = new Date().toISOString().slice(0, 10);
      const tarikh = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.tarikh))
        ? String(raw.tarikh)
        : today;
      return {
        displayLabel: butiran,
        dbColumns: {
          tarikh,
          butiran,
          jenis,
          kategori,
          amaun: clampFloat(raw.amaun, 0),
          no_resit: clampString(raw.noResit, 60),
          tahun_akademik: tahunAkademik,
        },
      };
    }
  }
}

// ============================================================================
// Profil Pengguna & Carian Data
// ============================================================================

export async function ensureUserProfile(user: PortalUser): Promise<UserProfile> {
  const client = getSupabaseClient();
  const path = `profiles/${user.uid}`;

  const { data: existing, error: getErr } = await client
    .from('profiles')
    .select('id, display_name, email, photo_url, role, created_at, updated_at')
    .eq('id', user.uid)
    .maybeSingle();

  if (getErr) {
    handleDatabaseError(getErr, OperationType.GET, path);
  }
  if (existing) {
    return mapProfileRow(existing as DbRow);
  }

  const initialRole: UserRole =
    isBootstrapAdminEmail(user.email) && user.emailVerified ? 'admin' : 'lihat';

  const { data: inserted, error: insertErr } = await client
    .from('profiles')
    .insert({
      id: user.uid,
      display_name: getSafeUserName(user),
      email: normalizeEmail(user.email).slice(0, 200),
      photo_url: sanitizeHttpUrl(user.photoURL, 500),
      role: initialRole,
    })
    .select('id, display_name, email, photo_url, role, created_at, updated_at')
    .single();

  if (insertErr) {
    // Jika trigger pangkalan data sudah mencipta profil serentak (unique violation), baca semula
    if (insertErr.code === '23505') {
      const { data: retry, error: retryErr } = await client
        .from('profiles')
        .select('id, display_name, email, photo_url, role, created_at, updated_at')
        .eq('id', user.uid)
        .single();
      if (retryErr) handleDatabaseError(retryErr, OperationType.GET, path);
      return mapProfileRow(retry as DbRow);
    }
    handleDatabaseError(insertErr, OperationType.CREATE, path);
  }

  return mapProfileRow(inserted as DbRow);
}

export async function fetchAllProfiles(): Promise<UserProfile[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('profiles')
    .select('id, display_name, email, photo_url, role, created_at, updated_at')
    .order('display_name', { ascending: true });

  if (error) handleDatabaseError(error, OperationType.LIST, 'profiles');
  return (data ?? []).map((row) => mapProfileRow(row as DbRow));
}

export async function fetchMuridList(): Promise<MuridRecord[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('murid')
    .select('*')
    .eq('school_code', SCHOOL_CODE)
    .order('nama', { ascending: true });
  if (error) handleDatabaseError(error, OperationType.LIST, 'murid');
  return (data ?? []).map((r) => mapMuridRow(r as DbRow));
}

export async function fetchGuruList(): Promise<GuruRecord[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('guru')
    .select('*')
    .eq('school_code', SCHOOL_CODE)
    .order('nama', { ascending: true });
  if (error) handleDatabaseError(error, OperationType.LIST, 'guru');
  return (data ?? []).map((r) => mapGuruRow(r as DbRow));
}

export async function fetchProgramList(): Promise<ProgramRecord[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('program')
    .select('*')
    .eq('school_code', SCHOOL_CODE)
    .order('tarikh_mula', { ascending: true });
  if (error) handleDatabaseError(error, OperationType.LIST, 'program');
  return (data ?? []).map((r) => mapProgramRow(r as DbRow));
}

export async function fetchKewanganList(): Promise<KewanganRecord[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('kewangan')
    .select('*')
    .eq('school_code', SCHOOL_CODE)
    .order('tarikh', { ascending: false });
  if (error) handleDatabaseError(error, OperationType.LIST, 'kewangan');
  return (data ?? []).map((r) => mapKewanganRow(r as DbRow));
}

export async function fetchAktivitiLogList(): Promise<AktivitiLogRecord[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('aktiviti_log')
    .select('*')
    .eq('school_code', SCHOOL_CODE)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) handleDatabaseError(error, OperationType.LIST, 'aktiviti_log');
  return (data ?? []).map((r) => mapLogRow(r as DbRow));
}

// ============================================================================
// Operasi Mutasi CRUD & Log Audit
// ============================================================================

export async function logActivity(
  user: PortalUser,
  tindakan: TindakanLog,
  modul: string,
  butiran: string
): Promise<void> {
  const client = getSupabaseClient();
  const id = generateDocId('log');
  const { error } = await client.from('aktiviti_log').insert({
    id,
    tindakan,
    modul: clampString(modul, 60),
    butiran: clampString(butiran, 300),
    school_code: SCHOOL_CODE,
    user_id: user.uid,
    user_name: getSafeUserName(user),
  });
  if (error) {
    handleDatabaseError(error, OperationType.CREATE, `aktiviti_log/${id}`);
  }
}

export async function createRecord(
  collectionName: DomainCollectionName,
  raw: Record<string, unknown>,
  user: PortalUser,
  defaultYear: number,
  isSample = false
): Promise<string> {
  const client = getSupabaseClient();
  const id = generateDocId(collectionName);
  const { dbColumns, displayLabel } = toDbDomainColumns(collectionName, raw, defaultYear);

  const { error } = await client.from(collectionName).insert({
    id,
    ...dbColumns,
    school_code: SCHOOL_CODE,
    is_sample: isSample,
    created_by: user.uid,
    created_by_name: getSafeUserName(user),
  });

  if (error) {
    handleDatabaseError(error, OperationType.CREATE, `${collectionName}/${id}`);
  }

  await logActivity(
    user,
    'Tambah',
    collectionName.toUpperCase(),
    `Menambah rekod: ${displayLabel || id}`
  ).catch(() => undefined);

  return id;
}

export async function updateRecord(
  collectionName: DomainCollectionName,
  id: string,
  raw: Record<string, unknown>,
  user: PortalUser,
  defaultYear: number
): Promise<void> {
  const client = getSupabaseClient();
  const { dbColumns, displayLabel } = toDbDomainColumns(collectionName, raw, defaultYear);

  const { error } = await client
    .from(collectionName)
    .update(dbColumns)
    .eq('id', id)
    .eq('school_code', SCHOOL_CODE);

  if (error) {
    handleDatabaseError(error, OperationType.UPDATE, `${collectionName}/${id}`);
  }

  await logActivity(
    user,
    'Sunting',
    collectionName.toUpperCase(),
    `Menyunting rekod: ${displayLabel || id}`
  ).catch(() => undefined);
}

export async function deleteRecord(
  collectionName: DomainCollectionName,
  id: string,
  recordLabel: string,
  user: PortalUser
): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client
    .from(collectionName)
    .delete()
    .eq('id', id)
    .eq('school_code', SCHOOL_CODE);

  if (error) {
    handleDatabaseError(error, OperationType.DELETE, `${collectionName}/${id}`);
  }

  await logActivity(
    user,
    'Padam',
    collectionName.toUpperCase(),
    `Memadam rekod: ${recordLabel}`
  ).catch(() => undefined);
}

export async function batchImportMurid(
  rows: Record<string, unknown>[],
  user: PortalUser,
  defaultYear: number
): Promise<number> {
  const client = getSupabaseClient();
  const userName = getSafeUserName(user);
  const toInsert: DbRow[] = [];

  for (const row of rows.slice(0, MAX_CSV_IMPORT_ROWS)) {
    const { dbColumns } = toDbDomainColumns('murid', row, defaultYear);
    if (!dbColumns.nama || String(dbColumns.nama).length < 2) continue;
    toInsert.push({
      id: generateDocId('murid'),
      ...dbColumns,
      school_code: SCHOOL_CODE,
      is_sample: false,
      created_by: user.uid,
      created_by_name: userName,
    });
  }

  if (toInsert.length === 0) return 0;

  const { error } = await client.from('murid').insert(toInsert);
  if (error) {
    handleDatabaseError(error, OperationType.WRITE, 'murid');
  }

  await logActivity(
    user,
    'Import',
    'MURID',
    `Mengimport ${toInsert.length} rekod murid melalui CSV`
  ).catch(() => undefined);

  return toInsert.length;
}

export async function updateUserRole(
  targetUid: string,
  newRole: UserRole,
  targetName: string,
  adminUser: PortalUser
): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client
    .from('profiles')
    .update({ role: newRole })
    .eq('id', targetUid);

  if (error) {
    handleDatabaseError(error, OperationType.UPDATE, `profiles/${targetUid}`);
  }

  await logActivity(
    adminUser,
    'Sunting',
    'PENGGUNA',
    `Menukar peranan ${targetName} kepada ${newRole.toUpperCase()}`
  ).catch(() => undefined);
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export async function seedSampleData(
  user: PortalUser,
  tahunAkademik: number
): Promise<void> {
  const client = getSupabaseClient();
  const userName = getSafeUserName(user);
  const baseAudit = {
    tahun_akademik: tahunAkademik,
    school_code: SCHOOL_CODE,
    is_sample: true,
    created_by: user.uid,
    created_by_name: userName,
  };

  const sampleMurid = [
    {
      id: generateDocId('sample_murid'),
      nama: 'Alvinus Majutin',
      tingkatan: 1,
      kelas: '1 Bestari',
      jantina: 'Lelaki',
      status: 'Aktif',
      pencapaian_pbd: 'Tahap 4',
      catatan: 'Kreatif dalam lakaran asas dan garisan.',
      ...baseAudit,
    },
    {
      id: generateDocId('sample_murid'),
      nama: 'Nurul Aisyah binti Jamil',
      tingkatan: 2,
      kelas: '2 Cekal',
      jantina: 'Perempuan',
      status: 'Kelab dan Bakat',
      pencapaian_pbd: 'Tahap 5',
      catatan: 'Wakil sekolah bagi pertandingan poster alam sekitar.',
      ...baseAudit,
    },
    {
      id: generateDocId('sample_murid'),
      nama: 'Brandon Lee Ming',
      tingkatan: 3,
      kelas: '3 Arif',
      jantina: 'Lelaki',
      status: 'Aktif',
      pencapaian_pbd: 'Tahap 4',
      catatan: 'Menguasai teknik perspektif dua titik lenyap.',
      ...baseAudit,
    },
    {
      id: generateDocId('sample_murid'),
      nama: 'Elvira Jane Gompul',
      tingkatan: 4,
      kelas: '4 Seni',
      jantina: 'Perempuan',
      status: 'Kelab dan Bakat',
      pencapaian_pbd: 'Tahap 6',
      catatan: 'Cemerlang dalam projek seni halus catan akrilik.',
      ...baseAudit,
    },
    {
      id: generateDocId('sample_murid'),
      nama: 'Mohd Syafiq bin Razak',
      tingkatan: 5,
      kelas: '5 Wawasan',
      jantina: 'Lelaki',
      status: 'Aktif',
      pencapaian_pbd: 'Tahap 5',
      catatan: 'Fokus kerja kursus Kertas 3 SPM PSV.',
      ...baseAudit,
    },
  ];

  const sampleGuru = [
    {
      id: generateDocId('sample_guru'),
      nama: 'Cikgu Norazlina binti Osman',
      jawatan: 'Ketua Panitia',
      kelas_diajar: '4 Seni, 5 Wawasan',
      opsyen: 'Pendidikan Seni Visual',
      no_telefon: '013-8812450',
      emel: 'g-norazlina@moe-dl.edu.my',
      ...baseAudit,
    },
    {
      id: generateDocId('sample_guru'),
      nama: 'Cikgu Hendry Petrus',
      jawatan: 'Guru PSV',
      kelas_diajar: '1 Bestari, 2 Cekal, 3 Arif',
      opsyen: 'Seni Halus & Reka Bentuk',
      no_telefon: '019-5523180',
      emel: 'g-hendry@moe-dl.edu.my',
      ...baseAudit,
    },
  ];

  const currentYearPrefix = `${tahunAkademik}`;
  const sampleProgram = [
    {
      id: generateDocId('sample_prog'),
      nama: 'Bengkel Asas Catan Akrilik & Batik Kontemporari',
      tarikh_mula: addDaysIso(4),
      tarikh_tamat: addDaysIso(5),
      tempat: 'Bilik Seni SMK Salaping',
      penganjur: 'Unit Seni Visual PTE SMK Salaping',
      bajet: 450,
      perbelanjaan_sebenar: 0,
      status: 'Dirancang',
      guru_bertanggungjawab: 'Cikgu Norazlina binti Osman',
      kertas_kerja_url: 'https://drive.google.com',
      ...baseAudit,
    },
    {
      id: generateDocId('sample_prog'),
      nama: 'Pameran Karya Murid & Minggu Kesenian Kota Marudu',
      tarikh_mula: addDaysIso(18),
      tarikh_tamat: addDaysIso(20),
      tempat: 'Dewan Terbuka SMK Salaping',
      penganjur: 'Unit Seni Visual & Kelab Seni',
      bajet: 800,
      perbelanjaan_sebenar: 150,
      status: 'Sedang berjalan',
      guru_bertanggungjawab: 'Cikgu Hendry Petrus',
      kertas_kerja_url: '',
      ...baseAudit,
    },
    {
      id: generateDocId('sample_prog'),
      nama: 'Klinik Kerja Kursus Kertas 3 PSV SPM',
      tarikh_mula: `${currentYearPrefix}-02-14`,
      tarikh_tamat: `${currentYearPrefix}-02-15`,
      tempat: 'Bilik Seni SMK Salaping',
      penganjur: 'Unit Seni Visual PTE SMK Salaping',
      bajet: 350,
      perbelanjaan_sebenar: 320,
      status: 'Selesai',
      guru_bertanggungjawab: 'Cikgu Norazlina binti Osman',
      kertas_kerja_url: '',
      ...baseAudit,
    },
  ];

  const sampleKewangan = [
    {
      id: generateDocId('sample_kew'),
      tarikh: `${currentYearPrefix}-01-20`,
      butiran: 'Peruntukan Geran Per Kapita (PCG) Unit Seni Visual Fasa 1',
      jenis: 'Terimaan',
      kategori: 'Lain-lain',
      amaun: 2400,
      no_resit: `PCG-${currentYearPrefix}-001`,
      ...baseAudit,
    },
    {
      id: generateDocId('sample_kew'),
      tarikh: `${currentYearPrefix}-02-10`,
      butiran: 'Pembelian kertas lukisan, kanvas dan cat akrilik',
      jenis: 'Belanja',
      kategori: 'Bahan seni',
      amaun: 540.5,
      no_resit: 'RES-KM-104',
      ...baseAudit,
    },
    {
      id: generateDocId('sample_kew'),
      tarikh: `${currentYearPrefix}-03-18`,
      butiran: 'Pembelian set alat ukiran lino dan berus lukisan',
      jenis: 'Belanja',
      kategori: 'Peralatan',
      amaun: 385,
      no_resit: 'RES-KM-129',
      ...baseAudit,
    },
  ];

  const r1 = await client.from('murid').insert(sampleMurid);
  if (r1.error) handleDatabaseError(r1.error, OperationType.WRITE, 'murid');
  const r2 = await client.from('guru').insert(sampleGuru);
  if (r2.error) handleDatabaseError(r2.error, OperationType.WRITE, 'guru');
  const r3 = await client.from('program').insert(sampleProgram);
  if (r3.error) handleDatabaseError(r3.error, OperationType.WRITE, 'program');
  const r4 = await client.from('kewangan').insert(sampleKewangan);
  if (r4.error) handleDatabaseError(r4.error, OperationType.WRITE, 'kewangan');

  await logActivity(
    user,
    'Data Contoh',
    'SISTEM',
    `Mengisi data contoh (5 murid, 2 guru, 3 program, 3 transaksi kewangan) bagi tahun ${tahunAkademik}`
  ).catch(() => undefined);
}

export async function clearSampleData(user: PortalUser): Promise<number> {
  const client = getSupabaseClient();
  const collections: DomainCollectionName[] = ['murid', 'guru', 'program', 'kewangan'];
  let deletedCount = 0;

  for (const colName of collections) {
    const { data, error } = await client
      .from(colName)
      .delete()
      .eq('school_code', SCHOOL_CODE)
      .eq('is_sample', true)
      .select('id');

    if (error) {
      handleDatabaseError(error, OperationType.DELETE, `${colName}/sample`);
    }
    deletedCount += data?.length ?? 0;
  }

  if (deletedCount > 0) {
    await logActivity(
      user,
      'Data Contoh',
      'SISTEM',
      `Memadam ${deletedCount} rekod data contoh daripada pangkalan data`
    ).catch(() => undefined);
  }

  return deletedCount;
}

export interface BackupPayload {
  exportedAt: string;
  school: string;
  version: string;
  data: {
    murid: MuridRecord[];
    guru: GuruRecord[];
    program: ProgramRecord[];
    kewangan: KewanganRecord[];
  };
}

export async function importBackupJson(
  payload: BackupPayload,
  user: PortalUser,
  defaultYear: number
): Promise<number> {
  const client = getSupabaseClient();
  const userName = getSafeUserName(user);
  const collections: DomainCollectionName[] = ['murid', 'guru', 'program', 'kewangan'];
  let total = 0;

  for (const colName of collections) {
    const items = payload.data?.[colName];
    if (!Array.isArray(items) || items.length === 0) continue;

    const remaining = MAX_BACKUP_IMPORT_ROWS - total;
    if (remaining <= 0) break;

    const rowsToInsert: DbRow[] = items.slice(0, remaining).map((item) => {
      const { dbColumns } = toDbDomainColumns(
        colName,
        item as unknown as Record<string, unknown>,
        defaultYear
      );
      return {
        id: generateDocId(`imp_${colName}`),
        ...dbColumns,
        school_code: SCHOOL_CODE,
        is_sample: Boolean((item as { isSample?: boolean }).isSample),
        created_by: user.uid,
        created_by_name: userName,
      };
    });

    const { error } = await client.from(colName).insert(rowsToInsert);
    if (error) {
      handleDatabaseError(error, OperationType.WRITE, `${colName}/backup_import`);
    }
    total += rowsToInsert.length;
  }

  if (total > 0) {
    await logActivity(
      user,
      'Sandaran',
      'SISTEM',
      `Memulihkan ${total} rekod daripada fail sandaran JSON`
    ).catch(() => undefined);
  }

  return total;
}
