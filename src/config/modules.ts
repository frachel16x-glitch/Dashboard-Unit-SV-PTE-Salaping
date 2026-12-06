import type { ReactNode } from 'react';
import type {
  DomainCollectionName,
  GuruRecord,
  KewanganRecord,
  MuridRecord,
  ProgramRecord,
} from '../types/panitia';

export type FieldType =
  | 'text'
  | 'number'
  | 'date'
  | 'select'
  | 'textarea'
  | 'email'
  | 'tel'
  | 'url';

export interface FieldOption {
  label: string;
  value: string | number;
}

export interface FieldConfig {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  nullable?: boolean;
  placeholder?: string;
  helperText?: string;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  step?: string;
  pattern?: string;
  patternMessage?: string;
  options?: FieldOption[];
  defaultValue?: string | number;
  colSpan?: 1 | 2;
}

export interface ColumnConfig<T> {
  key: keyof T & string;
  label: string;
  align?: 'left' | 'right' | 'center';
  sortable?: boolean;
  mono?: boolean;
  render?: (item: T) => ReactNode;
  csvValue?: (item: T) => string | number;
}

export interface FilterConfig<T> {
  key: keyof T & string;
  label: string;
  allLabel: string;
  options: FieldOption[];
}

export interface ModuleConfig<T> {
  id: DomainCollectionName;
  title: string;
  subtitle: string;
  singularLabel: string;
  addButtonLabel: string;
  emptyTitle: string;
  emptyMessage: string;
  searchPlaceholder: string;
  searchKeys: (keyof T & string)[];
  fields: FieldConfig[];
  columns: ColumnConfig<T>[];
  filters: FilterConfig<T>[];
  defaultSortKey: keyof T & string;
  defaultSortDir: 'asc' | 'desc';
}

export function formatRM(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  return `RM ${num.toLocaleString('ms-MY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateMY(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '-';
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

export function formatPenggalShort(penggal: number): string {
  return `P${penggal}`;
}

export function formatPenggalLabel(penggal: number): string {
  if (penggal === 1) return 'Penggal 1 (970/1)';
  if (penggal === 2) return 'Penggal 2 (970/2)';
  return 'Penggal 3 (970/3)';
}

export const CURRENT_ACADEMIC_YEAR = new Date().getFullYear();

export const ACADEMIC_YEARS = [
  CURRENT_ACADEMIC_YEAR + 1,
  CURRENT_ACADEMIC_YEAR,
  CURRENT_ACADEMIC_YEAR - 1,
  CURRENT_ACADEMIC_YEAR - 2,
];

export const MURID_CONFIG: ModuleConfig<MuridRecord> = {
  id: 'murid',
  title: 'Pelajar & Markah STPM Seni Visual (970)',
  subtitle:
    'Rekod calon Tingkatan 6 mengikut penggal, markah 970/1 (40%), 970/2 (30%), 970/3 PBS (30%), gred & NGMP automatik (tanpa No. IC).',
  singularLabel: 'Pelajar',
  addButtonLabel: 'Tambah Pelajar',
  emptyTitle: 'Tiada rekod pelajar ditemui',
  emptyMessage:
    'Belum ada rekod calon STPM bagi kriteria ini. Tekan + Tambah Pelajar atau Import CSV untuk mula.',
  searchPlaceholder: 'Cari nama pelajar, kelas, gred STPM atau catatan...',
  searchKeys: ['nama', 'kelas', 'gredSTPM', 'statusPBS', 'catatan'],
  defaultSortKey: 'nama',
  defaultSortDir: 'asc',
  filters: [
    {
      key: 'penggal',
      label: 'Penggal',
      allLabel: 'Semua Penggal',
      options: [
        { label: 'Penggal 1 (S1)', value: 1 },
        { label: 'Penggal 2 (S2)', value: 2 },
        { label: 'Penggal 3 (S3)', value: 3 },
      ],
    },
    {
      key: 'status',
      label: 'Status',
      allLabel: 'Semua Status',
      options: [
        { label: 'Aktif', value: 'Aktif' },
        { label: 'Calon Ulangan', value: 'Calon Ulangan' },
        { label: 'Berpindah', value: 'Berpindah' },
      ],
    },
    {
      key: 'gredSTPM',
      label: 'Gred STPM',
      allLabel: 'Semua Gred',
      options: [
        { label: 'A (4.00)', value: 'A' },
        { label: 'A- (3.67)', value: 'A-' },
        { label: 'B+ (3.33)', value: 'B+' },
        { label: 'B (3.00)', value: 'B' },
        { label: 'B- (2.67)', value: 'B-' },
        { label: 'C+ (2.33)', value: 'C+' },
        { label: 'C (2.00)', value: 'C' },
        { label: 'C- (1.67)', value: 'C-' },
        { label: 'D+ (1.33)', value: 'D+' },
        { label: 'D (1.00)', value: 'D' },
        { label: 'F (0.00)', value: 'F' },
        { label: 'TH (Belum Dinilai)', value: 'TH' },
      ],
    },
    {
      key: 'statusPBS',
      label: 'Status PBS 970/3',
      allLabel: 'Semua Status PBS',
      options: [
        { label: 'Belum Mula', value: 'Belum Mula' },
        { label: 'Dalam Proses', value: 'Dalam Proses' },
        { label: 'Selesai', value: 'Selesai' },
        { label: 'Disahkan', value: 'Disahkan' },
      ],
    },
  ],
  fields: [
    {
      name: 'nama',
      label: 'Nama Penuh Pelajar (Calon STPM)',
      type: 'text',
      required: true,
      minLength: 2,
      maxLength: 150,
      placeholder: 'Contoh: Elvira Jane Gompul',
      helperText: 'Jangan masukkan No. Kad Pengenalan demi privasi data pelajar.',
      colSpan: 2,
    },
    {
      name: 'penggal',
      label: 'Penggal / Semester Semasa',
      type: 'select',
      required: true,
      defaultValue: 1,
      options: [
        { label: 'Penggal 1 (6 Rendah · 970/1)', value: 1 },
        { label: 'Penggal 2 (6 Atas · 970/2)', value: 2 },
        { label: 'Penggal 3 (6 Atas · 970/3)', value: 3 },
      ],
    },
    {
      name: 'kelas',
      label: 'Kelas / Aliran Tingkatan 6',
      type: 'text',
      required: true,
      minLength: 1,
      maxLength: 60,
      placeholder: 'Contoh: 6 Seni 1',
    },
    {
      name: 'jantina',
      label: 'Jantina',
      type: 'select',
      required: true,
      defaultValue: 'Lelaki',
      options: [
        { label: 'Lelaki', value: 'Lelaki' },
        { label: 'Perempuan', value: 'Perempuan' },
      ],
    },
    {
      name: 'status',
      label: 'Status Calon',
      type: 'select',
      required: true,
      defaultValue: 'Aktif',
      options: [
        { label: 'Aktif', value: 'Aktif' },
        { label: 'Calon Ulangan', value: 'Calon Ulangan' },
        { label: 'Berpindah', value: 'Berpindah' },
      ],
    },
    {
      name: 'markahP1',
      label: 'Markah 970/1 — Apresiasi (40%)',
      type: 'number',
      required: false,
      nullable: true,
      min: 0,
      max: 100,
      step: '0.5',
      placeholder: '0 – 100 (kosong jika belum)',
      helperText: 'Ujian Bertulis Penggal 1 (biarkan kosong jika belum diduduki).',
    },
    {
      name: 'markahP2',
      label: 'Markah 970/2 — Lukisan (30%)',
      type: 'number',
      required: false,
      nullable: true,
      min: 0,
      max: 100,
      step: '0.5',
      placeholder: '0 – 100 (kosong jika belum)',
      helperText: 'Ujian Amali Penggal 2 (biarkan kosong jika belum diduduki).',
    },
    {
      name: 'markahP3',
      label: 'Markah 970/3 — Kerja Kursus / PBS (30%)',
      type: 'number',
      required: false,
      nullable: true,
      min: 0,
      max: 100,
      step: '0.5',
      placeholder: '0 – 100 (kosong jika belum)',
      helperText: 'Penghasilan Karya Penggal 3 (wajaran 30%).',
    },
    {
      name: 'statusPBS',
      label: 'Status Kerja Kursus (PBS 970/3)',
      type: 'select',
      required: true,
      defaultValue: 'Belum Mula',
      options: [
        { label: 'Belum Mula', value: 'Belum Mula' },
        { label: 'Dalam Proses', value: 'Dalam Proses' },
        { label: 'Selesai', value: 'Selesai' },
        { label: 'Disahkan', value: 'Disahkan' },
      ],
    },
    {
      name: 'tahunAkademik',
      label: 'Tahun Kohort / STPM',
      type: 'number',
      required: true,
      min: 2020,
      max: 2035,
      defaultValue: CURRENT_ACADEMIC_YEAR,
    },
    {
      name: 'catatan',
      label: 'Catatan Guru / Tajuk Karya PBS',
      type: 'textarea',
      required: false,
      maxLength: 500,
      placeholder: 'Contoh: Tajuk PBS 970/3: Catan akrilik motif warisan Rungus; ulangan 970/1.',
      colSpan: 2,
    },
  ],
  columns: [
    { key: 'nama', label: 'Nama Pelajar', sortable: true },
    {
      key: 'penggal',
      label: 'Penggal',
      sortable: true,
      mono: true,
      csvValue: (r) => `Penggal ${r.penggal}`,
    },
    { key: 'kelas', label: 'Kelas', sortable: true },
    {
      key: 'markahP1',
      label: '970/1 (40%)',
      align: 'right',
      sortable: true,
      mono: true,
      csvValue: (r) => (r.markahP1 === null ? '' : r.markahP1),
    },
    {
      key: 'markahP2',
      label: '970/2 (30%)',
      align: 'right',
      sortable: true,
      mono: true,
      csvValue: (r) => (r.markahP2 === null ? '' : r.markahP2),
    },
    {
      key: 'markahP3',
      label: '970/3 (30%)',
      align: 'right',
      sortable: true,
      mono: true,
      csvValue: (r) => (r.markahP3 === null ? '' : r.markahP3),
    },
    {
      key: 'markahKeseluruhan',
      label: 'Skor (%)',
      align: 'right',
      sortable: true,
      mono: true,
      csvValue: (r) => (r.markahKeseluruhan === null ? '' : r.markahKeseluruhan.toFixed(1)),
    },
    {
      key: 'gredSTPM',
      label: 'Gred / NGMP',
      align: 'center',
      sortable: true,
      mono: true,
      csvValue: (r) => (r.gredSTPM === 'TH' ? 'TH' : `${r.gredSTPM} (${r.ngmp.toFixed(2)})`),
    },
    { key: 'statusPBS', label: 'PBS 970/3', sortable: true },
    { key: 'status', label: 'Status', sortable: true },
  ],
};

export const GURU_CONFIG: ModuleConfig<GuruRecord> = {
  id: 'guru',
  title: 'Direktori Guru Akademik Tingkatan 6',
  subtitle: 'Maklumat pensyarah / guru akademik Unit Seni Visual PTE, kelas diajar, opsyen dan perhubungan.',
  singularLabel: 'Guru',
  addButtonLabel: 'Tambah Guru',
  emptyTitle: 'Belum ada rekod guru',
  emptyMessage: 'Belum ada maklumat guru akademik Seni Visual direkodkan. Tekan + Tambah Guru untuk mula.',
  searchPlaceholder: 'Cari nama guru, jawatan, opsyen atau kelas...',
  searchKeys: ['nama', 'jawatan', 'kelasDiajar', 'opsyen', 'emel'],
  defaultSortKey: 'nama',
  defaultSortDir: 'asc',
  filters: [
    {
      key: 'jawatan',
      label: 'Jawatan',
      allLabel: 'Semua Jawatan',
      options: [
        { label: 'Ketua Unit Seni Visual', value: 'Ketua Unit Seni Visual' },
        { label: 'Ketua Panitia', value: 'Ketua Panitia' },
        { label: 'Guru Akademik Tingkatan 6', value: 'Guru Akademik Tingkatan 6' },
        { label: 'Penyelaras PBS 970/3', value: 'Penyelaras PBS 970/3' },
        { label: 'Setiausaha Unit', value: 'Setiausaha Unit' },
        { label: 'Penyelaras Studio Seni', value: 'Penyelaras Studio Seni' },
      ],
    },
  ],
  fields: [
    {
      name: 'nama',
      label: 'Nama Guru Akademik',
      type: 'text',
      required: true,
      minLength: 2,
      maxLength: 150,
      placeholder: 'Contoh: Cikgu Norazlina binti Osman',
      colSpan: 2,
    },
    {
      name: 'jawatan',
      label: 'Jawatan dalam Unit / PTE',
      type: 'text',
      required: true,
      minLength: 2,
      maxLength: 100,
      placeholder: 'Contoh: Ketua Unit Seni Visual',
    },
    {
      name: 'opsyen',
      label: 'Opsyen Ikhtisas / Kepakaran',
      type: 'text',
      required: true,
      minLength: 2,
      maxLength: 120,
      placeholder: 'Contoh: Seni Visual STPM (970)',
    },
    {
      name: 'kelasDiajar',
      label: 'Kelas & Penggal Diajar',
      type: 'text',
      required: true,
      minLength: 1,
      maxLength: 200,
      placeholder: 'Contoh: 6 Seni 1 (P1 & P3), 6 Seni 2 (P2)',
      colSpan: 2,
    },
    {
      name: 'noTelefon',
      label: 'No. Telefon',
      type: 'tel',
      required: false,
      maxLength: 30,
      placeholder: 'Contoh: 013-8841290',
    },
    {
      name: 'emel',
      label: 'Alamat E-mel',
      type: 'email',
      required: true,
      minLength: 3,
      maxLength: 150,
      placeholder: 'Contoh: guru.sv@gmail.com',
    },
    {
      name: 'tahunAkademik',
      label: 'Tahun Akademik',
      type: 'number',
      required: true,
      min: 2020,
      max: 2035,
      defaultValue: CURRENT_ACADEMIC_YEAR,
    },
  ],
  columns: [
    { key: 'nama', label: 'Nama Guru', sortable: true },
    { key: 'jawatan', label: 'Jawatan', sortable: true },
    { key: 'kelasDiajar', label: 'Kelas & Penggal Diajar', sortable: false },
    { key: 'opsyen', label: 'Opsyen', sortable: true },
    { key: 'noTelefon', label: 'No. Telefon', mono: true },
    { key: 'emel', label: 'E-mel', sortable: true },
  ],
};

export const PROGRAM_CONFIG: ModuleConfig<ProgramRecord> = {
  id: 'program',
  title: 'Program & Takwim Penggal STPM',
  subtitle: 'Perancangan bengkel kertas 970/1–970/3, pameran PBS, pentaksiran dan bajet mengikut penggal.',
  singularLabel: 'Program',
  addButtonLabel: 'Tambah Program',
  emptyTitle: 'Belum ada program',
  emptyMessage: 'Belum ada program direkodkan bagi sesi / penggal ini. Tekan + Tambah Program untuk mula.',
  searchPlaceholder: 'Cari nama program, tempat, penggal atau guru...',
  searchKeys: ['nama', 'penggal', 'tempat', 'penganjur', 'guruBertanggungjawab'],
  defaultSortKey: 'tarikhMula',
  defaultSortDir: 'asc',
  filters: [
    {
      key: 'penggal',
      label: 'Penggal',
      allLabel: 'Semua Penggal',
      options: [
        { label: 'Penggal 1', value: 'Penggal 1' },
        { label: 'Penggal 2', value: 'Penggal 2' },
        { label: 'Penggal 3', value: 'Penggal 3' },
        { label: 'Sepanjang Tahun', value: 'Sepanjang Tahun' },
      ],
    },
    {
      key: 'status',
      label: 'Status',
      allLabel: 'Semua Status',
      options: [
        { label: 'Dirancang', value: 'Dirancang' },
        { label: 'Sedang berjalan', value: 'Sedang berjalan' },
        { label: 'Selesai', value: 'Selesai' },
        { label: 'Ditunda', value: 'Ditunda' },
      ],
    },
  ],
  fields: [
    {
      name: 'nama',
      label: 'Nama Program / Aktiviti',
      type: 'text',
      required: true,
      minLength: 2,
      maxLength: 200,
      placeholder: 'Contoh: Bengkel Teknik Apresiasi Seni Visual (970/1)',
      colSpan: 2,
    },
    {
      name: 'penggal',
      label: 'Penggal Pelaksanaan',
      type: 'select',
      required: true,
      defaultValue: 'Penggal 1',
      options: [
        { label: 'Penggal 1 (970/1)', value: 'Penggal 1' },
        { label: 'Penggal 2 (970/2)', value: 'Penggal 2' },
        { label: 'Penggal 3 (970/3 PBS)', value: 'Penggal 3' },
        { label: 'Sepanjang Tahun', value: 'Sepanjang Tahun' },
      ],
    },
    {
      name: 'status',
      label: 'Status Pelaksanaan',
      type: 'select',
      required: true,
      defaultValue: 'Dirancang',
      options: [
        { label: 'Dirancang', value: 'Dirancang' },
        { label: 'Sedang berjalan', value: 'Sedang berjalan' },
        { label: 'Selesai', value: 'Selesai' },
        { label: 'Ditunda', value: 'Ditunda' },
      ],
    },
    {
      name: 'tarikhMula',
      label: 'Tarikh Mula',
      type: 'date',
      required: true,
      pattern: '^\\d{4}-\\d{2}-\\d{2}$',
    },
    {
      name: 'tarikhTamat',
      label: 'Tarikh Tamat',
      type: 'date',
      required: true,
      pattern: '^\\d{4}-\\d{2}-\\d{2}$',
    },
    {
      name: 'tempat',
      label: 'Tempat',
      type: 'text',
      required: true,
      minLength: 1,
      maxLength: 150,
      placeholder: 'Contoh: Studio Seni PTE SMK Salaping',
    },
    {
      name: 'penganjur',
      label: 'Penganjur',
      type: 'text',
      required: true,
      minLength: 1,
      maxLength: 150,
      placeholder: 'Contoh: Unit Seni Visual PTE SMK Salaping',
    },
    {
      name: 'bajet',
      label: 'Bajet Diperuntukkan (RM)',
      type: 'number',
      required: true,
      min: 0,
      step: '0.01',
      defaultValue: 0,
    },
    {
      name: 'perbelanjaanSebenar',
      label: 'Perbelanjaan Sebenar (RM)',
      type: 'number',
      required: true,
      min: 0,
      step: '0.01',
      defaultValue: 0,
    },
    {
      name: 'guruBertanggungjawab',
      label: 'Guru Penyelaras',
      type: 'text',
      required: true,
      minLength: 2,
      maxLength: 150,
      placeholder: 'Contoh: Cikgu Norazlina binti Osman',
    },
    {
      name: 'tahunAkademik',
      label: 'Tahun Akademik',
      type: 'number',
      required: true,
      min: 2020,
      max: 2035,
      defaultValue: CURRENT_ACADEMIC_YEAR,
    },
    {
      name: 'kertasKerjaUrl',
      label: 'Pautan Kertas Kerja (Google Drive / URL)',
      type: 'url',
      required: false,
      maxLength: 500,
      placeholder: 'https://drive.google.com/...',
      colSpan: 2,
    },
  ],
  columns: [
    { key: 'nama', label: 'Nama Program', sortable: true },
    { key: 'penggal', label: 'Penggal', sortable: true },
    {
      key: 'tarikhMula',
      label: 'Tarikh',
      sortable: true,
      mono: true,
      csvValue: (r) => `${r.tarikhMula} hingga ${r.tarikhTamat}`,
    },
    { key: 'tempat', label: 'Tempat', sortable: true },
    { key: 'guruBertanggungjawab', label: 'Penyelaras', sortable: true },
    {
      key: 'bajet',
      label: 'Bajet (RM)',
      align: 'right',
      sortable: true,
      mono: true,
      csvValue: (r) => r.bajet.toFixed(2),
    },
    {
      key: 'perbelanjaanSebenar',
      label: 'Sebenar (RM)',
      align: 'right',
      sortable: true,
      mono: true,
      csvValue: (r) => r.perbelanjaanSebenar.toFixed(2),
    },
    { key: 'status', label: 'Status', sortable: true },
    { key: 'kertasKerjaUrl', label: 'Kertas Kerja', sortable: false },
  ],
};

export const KEWANGAN_CONFIG: ModuleConfig<KewanganRecord> = {
  id: 'kewangan',
  title: 'Kewangan & Peruntukan PCG Tingkatan 6',
  subtitle: 'Lejar terimaan PCG dan perbelanjaan bahan amali 970/2, kerja kursus PBS 970/3 serta bengkel mengikut penggal.',
  singularLabel: 'Transaksi',
  addButtonLabel: 'Tambah Transaksi',
  emptyTitle: 'Belum ada rekod kewangan',
  emptyMessage: 'Belum ada transaksi terimaan atau belanja direkodkan bagi sesi / penggal ini.',
  searchPlaceholder: 'Cari butiran transaksi, penggal atau no. resit...',
  searchKeys: ['butiran', 'penggal', 'noResit', 'kategori'],
  defaultSortKey: 'tarikh',
  defaultSortDir: 'desc',
  filters: [
    {
      key: 'penggal',
      label: 'Penggal',
      allLabel: 'Semua Penggal',
      options: [
        { label: 'Penggal 1', value: 'Penggal 1' },
        { label: 'Penggal 2', value: 'Penggal 2' },
        { label: 'Penggal 3', value: 'Penggal 3' },
        { label: 'Sepanjang Tahun', value: 'Sepanjang Tahun' },
      ],
    },
    {
      key: 'jenis',
      label: 'Jenis',
      allLabel: 'Semua Jenis',
      options: [
        { label: 'Terimaan', value: 'Terimaan' },
        { label: 'Belanja', value: 'Belanja' },
      ],
    },
    {
      key: 'kategori',
      label: 'Kategori',
      allLabel: 'Semua Kategori',
      options: [
        { label: 'Bahan seni', value: 'Bahan seni' },
        { label: 'Program', value: 'Program' },
        { label: 'Peralatan', value: 'Peralatan' },
        { label: 'Lain-lain', value: 'Lain-lain' },
      ],
    },
  ],
  fields: [
    {
      name: 'tarikh',
      label: 'Tarikh Transaksi',
      type: 'date',
      required: true,
      pattern: '^\\d{4}-\\d{2}-\\d{2}$',
      defaultValue: new Date().toISOString().slice(0, 10),
    },
    {
      name: 'penggal',
      label: 'Penggal STPM',
      type: 'select',
      required: true,
      defaultValue: 'Penggal 1',
      options: [
        { label: 'Penggal 1', value: 'Penggal 1' },
        { label: 'Penggal 2', value: 'Penggal 2' },
        { label: 'Penggal 3', value: 'Penggal 3' },
        { label: 'Sepanjang Tahun', value: 'Sepanjang Tahun' },
      ],
    },
    {
      name: 'butiran',
      label: 'Butiran Transaksi',
      type: 'text',
      required: true,
      minLength: 2,
      maxLength: 250,
      placeholder: 'Contoh: Pembelian kanvas, akrilik & medium PBS 970/3',
      colSpan: 2,
    },
    {
      name: 'jenis',
      label: 'Jenis Transaksi',
      type: 'select',
      required: true,
      defaultValue: 'Belanja',
      options: [
        { label: 'Terimaan', value: 'Terimaan' },
        { label: 'Belanja', value: 'Belanja' },
      ],
    },
    {
      name: 'kategori',
      label: 'Kategori',
      type: 'select',
      required: true,
      defaultValue: 'Bahan seni',
      options: [
        { label: 'Bahan seni', value: 'Bahan seni' },
        { label: 'Program', value: 'Program' },
        { label: 'Peralatan', value: 'Peralatan' },
        { label: 'Lain-lain', value: 'Lain-lain' },
      ],
    },
    {
      name: 'amaun',
      label: 'Amaun (RM)',
      type: 'number',
      required: true,
      min: 0,
      step: '0.01',
      defaultValue: 0,
    },
    {
      name: 'noResit',
      label: 'No. Resit / Rujukan Baucar',
      type: 'text',
      required: false,
      maxLength: 60,
      placeholder: 'Contoh: INV-2026-041',
    },
    {
      name: 'tahunAkademik',
      label: 'Tahun Akademik',
      type: 'number',
      required: true,
      min: 2020,
      max: 2035,
      defaultValue: CURRENT_ACADEMIC_YEAR,
    },
  ],
  columns: [
    { key: 'tarikh', label: 'Tarikh', sortable: true, mono: true },
    { key: 'penggal', label: 'Penggal', sortable: true },
    { key: 'butiran', label: 'Butiran', sortable: true },
    { key: 'jenis', label: 'Jenis', sortable: true },
    { key: 'kategori', label: 'Kategori', sortable: true },
    { key: 'noResit', label: 'No. Resit', mono: true },
    {
      key: 'amaun',
      label: 'Amaun (RM)',
      align: 'right',
      sortable: true,
      mono: true,
      csvValue: (r) => r.amaun.toFixed(2),
    },
  ],
};
