import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'guru' | 'lihat';

export type ModuleId = 'ringkasan' | 'murid' | 'guru' | 'program' | 'kewangan' | 'pengguna';

export const SCHOOL_CODE = 'SMK_SALAPING' as const;
export const BOOTSTRAP_ADMIN_EMAIL = 'frachel16x@gmail.com';

export interface UserProfile {
  id: string;
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  role: UserRole;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface BaseAuditFields {
  id: string;
  tahunAkademik: number;
  schoolCode: typeof SCHOOL_CODE;
  isSample: boolean;
  createdBy: string;
  createdByName: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type MuridStatus = 'Aktif' | 'Kelab dan Bakat' | 'Berpindah';
export type TahapPBD = 'Tahap 1' | 'Tahap 2' | 'Tahap 3' | 'Tahap 4' | 'Tahap 5' | 'Tahap 6';

export interface MuridRecord extends BaseAuditFields {
  nama: string;
  tingkatan: number;
  kelas: string;
  jantina: 'Lelaki' | 'Perempuan';
  status: MuridStatus;
  pencapaianPBD: TahapPBD;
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
  createdAt?: Timestamp | null;
}

export type DomainCollectionName = 'murid' | 'guru' | 'program' | 'kewangan';
