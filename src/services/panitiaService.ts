import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  SCHOOL_CODE,
  type DomainCollectionName,
  type GuruRecord,
  type KewanganRecord,
  type MuridRecord,
  type ProgramRecord,
  type TindakanLog,
  type UserRole,
} from '../types/panitia';

function generateDocId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${random}`;
}

function getSafeUserName(user: User): string {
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

export function sanitizeDomainPayload(
  collectionName: DomainCollectionName,
  raw: Record<string, unknown>,
  defaultYear: number
): Record<string, unknown> {
  const tahunAkademik = clampInt(raw.tahunAkademik, 2020, 2035, defaultYear);

  switch (collectionName) {
    case 'murid': {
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
        nama: clampString(raw.nama, 150),
        tingkatan,
        kelas: clampString(raw.kelas, 60),
        jantina,
        status,
        pencapaianPBD,
        catatan: clampString(raw.catatan, 500),
        tahunAkademik,
      };
    }
    case 'guru':
      return {
        nama: clampString(raw.nama, 150),
        jawatan: clampString(raw.jawatan, 100),
        kelasDiajar: clampString(raw.kelasDiajar, 200),
        opsyen: clampString(raw.opsyen, 120),
        noTelefon: clampString(raw.noTelefon, 30),
        emel: clampString(raw.emel, 150),
        tahunAkademik,
      };
    case 'program': {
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
        nama: clampString(raw.nama, 200),
        tarikhMula,
        tarikhTamat,
        tempat: clampString(raw.tempat, 150),
        penganjur: clampString(raw.penganjur, 150),
        bajet: clampFloat(raw.bajet, 0),
        perbelanjaanSebenar: clampFloat(raw.perbelanjaanSebenar, 0),
        status,
        guruBertanggungjawab: clampString(raw.guruBertanggungjawab, 150),
        kertasKerjaUrl: clampString(raw.kertasKerjaUrl, 500),
        tahunAkademik,
      };
    }
    case 'kewangan': {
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
        tarikh,
        butiran: clampString(raw.butiran, 250),
        jenis,
        kategori,
        amaun: clampFloat(raw.amaun, 0),
        noResit: clampString(raw.noResit, 60),
        tahunAkademik,
      };
    }
  }
}

export async function logActivity(
  user: User,
  tindakan: TindakanLog,
  modul: string,
  butiran: string
): Promise<void> {
  const id = generateDocId('log');
  const path = `aktiviti_log/${id}`;
  try {
    await setDoc(doc(db, 'aktiviti_log', id), {
      tindakan,
      modul: clampString(modul, 60),
      butiran: clampString(butiran, 300),
      schoolCode: SCHOOL_CODE,
      userId: user.uid,
      userName: getSafeUserName(user),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createRecord(
  collectionName: DomainCollectionName,
  raw: Record<string, unknown>,
  user: User,
  defaultYear: number,
  isSample = false
): Promise<string> {
  const id = generateDocId(collectionName);
  const path = `${collectionName}/${id}`;
  const clean = sanitizeDomainPayload(collectionName, raw, defaultYear);
  const payload = {
    ...clean,
    schoolCode: SCHOOL_CODE,
    isSample,
    createdBy: user.uid,
    createdByName: getSafeUserName(user),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, collectionName, id), payload);
    const label = String(clean.nama || clean.butiran || id);
    await logActivity(user, 'Tambah', collectionName.toUpperCase(), `Menambah rekod: ${label}`);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateRecord(
  collectionName: DomainCollectionName,
  id: string,
  raw: Record<string, unknown>,
  user: User,
  defaultYear: number
): Promise<void> {
  const path = `${collectionName}/${id}`;
  const clean = sanitizeDomainPayload(collectionName, raw, defaultYear);
  const payload = {
    ...clean,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, collectionName, id), payload);
    const label = String(clean.nama || clean.butiran || id);
    await logActivity(user, 'Sunting', collectionName.toUpperCase(), `Menyunting rekod: ${label}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRecord(
  collectionName: DomainCollectionName,
  id: string,
  recordLabel: string,
  user: User
): Promise<void> {
  const path = `${collectionName}/${id}`;
  try {
    await deleteDoc(doc(db, collectionName, id));
    await logActivity(user, 'Padam', collectionName.toUpperCase(), `Memadam rekod: ${recordLabel}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function batchImportMurid(
  rows: Record<string, unknown>[],
  user: User,
  defaultYear: number
): Promise<number> {
  const batch = writeBatch(db);
  const userName = getSafeUserName(user);
  let count = 0;

  for (const row of rows) {
    const clean = sanitizeDomainPayload('murid', row, defaultYear);
    if (!clean.nama || String(clean.nama).length < 2) continue;
    const id = generateDocId('murid');
    batch.set(doc(db, 'murid', id), {
      ...clean,
      schoolCode: SCHOOL_CODE,
      isSample: false,
      createdBy: user.uid,
      createdByName: userName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    count++;
  }

  if (count === 0) return 0;

  try {
    await batch.commit();
    await logActivity(user, 'Import', 'MURID', `Mengimport ${count} rekod murid melalui CSV`);
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'murid');
  }
}

export async function updateUserRole(
  targetUid: string,
  newRole: UserRole,
  targetName: string,
  adminUser: User
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      role: newRole,
      updatedAt: serverTimestamp(),
    });
    await logActivity(
      adminUser,
      'Sunting',
      'PENGGUNA',
      `Menukar peranan ${targetName} kepada ${newRole.toUpperCase()}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export async function seedSampleData(user: User, tahunAkademik: number): Promise<void> {
  const batch = writeBatch(db);
  const userName = getSafeUserName(user);
  const baseAudit = {
    tahunAkademik,
    schoolCode: SCHOOL_CODE,
    isSample: true,
    createdBy: user.uid,
    createdByName: userName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const sampleMurid = [
    {
      nama: 'Alvinus Majutin',
      tingkatan: 1,
      kelas: '1 Bestari',
      jantina: 'Lelaki',
      status: 'Aktif',
      pencapaianPBD: 'Tahap 4',
      catatan: 'Kreatif dalam lakaran asas dan garisan.',
    },
    {
      nama: 'Nurul Aisyah binti Jamil',
      tingkatan: 2,
      kelas: '2 Cekal',
      jantina: 'Perempuan',
      status: 'Kelab dan Bakat',
      pencapaianPBD: 'Tahap 5',
      catatan: 'Wakil sekolah bagi pertandingan poster alam sekitar.',
    },
    {
      nama: 'Brandon Lee Ming',
      tingkatan: 3,
      kelas: '3 Arif',
      jantina: 'Lelaki',
      status: 'Aktif',
      pencapaianPBD: 'Tahap 4',
      catatan: 'Menguasai teknik perspektif dua titik lenyap.',
    },
    {
      nama: 'Elvira Jane Gompul',
      tingkatan: 4,
      kelas: '4 Seni',
      jantina: 'Perempuan',
      status: 'Kelab dan Bakat',
      pencapaianPBD: 'Tahap 6',
      catatan: 'Cemerlang dalam projek seni halus catan akrilik.',
    },
    {
      nama: 'Mohd Syafiq bin Razak',
      tingkatan: 5,
      kelas: '5 Wawasan',
      jantina: 'Lelaki',
      status: 'Aktif',
      pencapaianPBD: 'Tahap 5',
      catatan: 'Fokus kerja kursus Kertas 3 SPM PSV.',
    },
  ];

  const sampleGuru = [
    {
      nama: 'Cikgu Norazlina binti Osman',
      jawatan: 'Ketua Panitia',
      kelasDiajar: '4 Seni, 5 Wawasan',
      opsyen: 'Pendidikan Seni Visual',
      noTelefon: '013-8812450',
      emel: 'norazlina.psv@smksalaping.edu.my',
    },
    {
      nama: 'Cikgu Hendry Petrus',
      jawatan: 'Guru PSV',
      kelasDiajar: '1 Bestari, 2 Cekal, 3 Arif',
      opsyen: 'Seni Halus & Reka Bentuk',
      noTelefon: '019-5523180',
      emel: 'hendry.psv@smksalaping.edu.my',
    },
  ];

  const currentYearPrefix = `${tahunAkademik}`;
  const sampleProgram = [
    {
      nama: 'Bengkel Asas Catan Akrilik & Batik Kontemporari',
      tarikhMula: addDaysIso(4),
      tarikhTamat: addDaysIso(5),
      tempat: 'Bilik Seni SMK Salaping',
      penganjur: 'Panitia PSV SMK Salaping',
      bajet: 450,
      perbelanjaanSebenar: 0,
      status: 'Dirancang',
      guruBertanggungjawab: 'Cikgu Norazlina binti Osman',
      kertasKerjaUrl: 'https://drive.google.com',
    },
    {
      nama: 'Pameran Karya Murid & Minggu Kesenian Kota Marudu',
      tarikhMula: addDaysIso(18),
      tarikhTamat: addDaysIso(20),
      tempat: 'Dewan Terbuka SMK Salaping',
      penganjur: 'Panitia PSV & Kelab Seni',
      bajet: 800,
      perbelanjaanSebenar: 150,
      status: 'Sedang berjalan',
      guruBertanggungjawab: 'Cikgu Hendry Petrus',
      kertasKerjaUrl: '',
    },
    {
      nama: 'Klinik Kerja Kursus Kertas 3 PSV SPM',
      tarikhMula: `${currentYearPrefix}-02-14`,
      tarikhTamat: `${currentYearPrefix}-02-15`,
      tempat: 'Bilik Seni SMK Salaping',
      penganjur: 'Panitia PSV SMK Salaping',
      bajet: 350,
      perbelanjaanSebenar: 320,
      status: 'Selesai',
      guruBertanggungjawab: 'Cikgu Norazlina binti Osman',
      kertasKerjaUrl: '',
    },
  ];

  const sampleKewangan = [
    {
      tarikh: `${currentYearPrefix}-01-20`,
      butiran: 'Peruntukan Geran Per Kapita (PCG) Panitia PSV Fasa 1',
      jenis: 'Terimaan',
      kategori: 'Lain-lain',
      amaun: 2400,
      noResit: 'PCG-2026-001',
    },
    {
      tarikh: `${currentYearPrefix}-02-10`,
      butiran: 'Pembelian kertas lukisan, kanvas dan cat akrilik',
      jenis: 'Belanja',
      kategori: 'Bahan seni',
      amaun: 540.5,
      noResit: 'RES-KM-104',
    },
    {
      tarikh: `${currentYearPrefix}-03-18`,
      butiran: 'Pembelian set alat ukiran lino dan berus lukisan',
      jenis: 'Belanja',
      kategori: 'Peralatan',
      amaun: 385,
      noResit: 'RES-KM-129',
    },
  ];

  for (const m of sampleMurid) {
    batch.set(doc(db, 'murid', generateDocId('sample_murid')), { ...m, ...baseAudit });
  }
  for (const g of sampleGuru) {
    batch.set(doc(db, 'guru', generateDocId('sample_guru')), { ...g, ...baseAudit });
  }
  for (const p of sampleProgram) {
    batch.set(doc(db, 'program', generateDocId('sample_prog')), { ...p, ...baseAudit });
  }
  for (const k of sampleKewangan) {
    batch.set(doc(db, 'kewangan', generateDocId('sample_kew')), { ...k, ...baseAudit });
  }

  try {
    await batch.commit();
    await logActivity(
      user,
      'Data Contoh',
      'SISTEM',
      `Mengisi data contoh (5 murid, 2 guru, 3 program, 3 transaksi kewangan) bagi tahun ${tahunAkademik}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'sample_seed');
  }
}

export async function clearSampleData(user: User): Promise<number> {
  const collections: DomainCollectionName[] = ['murid', 'guru', 'program', 'kewangan'];
  const batch = writeBatch(db);
  let deletedCount = 0;

  try {
    for (const colName of collections) {
      const q = query(collection(db, colName), where('schoolCode', '==', SCHOOL_CODE));
      const snap = await getDocs(q);
      snap.forEach((docSnap) => {
        if (docSnap.data().isSample === true) {
          batch.delete(docSnap.ref);
          deletedCount++;
        }
      });
    }

    if (deletedCount > 0) {
      await batch.commit();
      await logActivity(
        user,
        'Data Contoh',
        'SISTEM',
        `Memadam ${deletedCount} rekod data contoh daripada pangkalan data`
      );
    }
    return deletedCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'sample_clear');
  }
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
  user: User,
  defaultYear: number
): Promise<number> {
  const batch = writeBatch(db);
  const userName = getSafeUserName(user);
  let total = 0;

  const collections: DomainCollectionName[] = ['murid', 'guru', 'program', 'kewangan'];
  for (const colName of collections) {
    const items = payload.data?.[colName];
    if (!Array.isArray(items)) continue;
    for (const item of items) {
      const clean = sanitizeDomainPayload(
        colName,
        item as unknown as Record<string, unknown>,
        defaultYear
      );
      const id = generateDocId(`imp_${colName}`);
      batch.set(doc(db, colName, id), {
        ...clean,
        schoolCode: SCHOOL_CODE,
        isSample: Boolean((item as { isSample?: boolean }).isSample),
        createdBy: user.uid,
        createdByName: userName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      total++;
    }
  }

  if (total === 0) return 0;

  try {
    await batch.commit();
    await logActivity(user, 'Sandaran', 'SISTEM', `Memulihkan ${total} rekod daripada fail sandaran JSON`);
    return total;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'backup_import');
  }
}
