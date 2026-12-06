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

export const CURRENT_ACADEMIC_YEAR = new Date().getFullYear();

export const ACADEMIC_YEARS = [
  CURRENT_ACADEMIC_YEAR + 1,
  CURRENT_ACADEMIC_YEAR,
  CURRENT_ACADEMIC_YEAR - 1,
  CURRENT_ACADEMIC_YEAR - 2,
];

export const MURID_CONFIG: ModuleConfig<MuridRecord> = {
  id: 'murid',
  title: 'Pengurusan Murid Seni Visual',
  subtitle: 'Senarai murid Unit Seni Visual dan Kelab & Bakat (tanpa No. Kad Pengenalan).',
  singularLabel: 'Murid',
  addButtonLabel: 'Tambah Murid',
  emptyTitle: 'Tiada rekod murid ditemui',
  emptyMessage: 'Belum ada rekod murid bagi kriteria ini. Tekan + Tambah Murid atau Import CSV untuk mula.',
  searchPlaceholder: 'Cari nama murid, kelas atau catatan...',
  searchKeys: ['nama', 'kelas', 'catatan', 'pencapaianPBD'],
  defaultSortKey: 'nama',
  defaultSortDir: 'asc',
  filters: [
    {
      key: 'tingkatan',
      label: 'Tingkatan',
      allLabel: 'Semua Tingkatan',
      options: [
        { label: 'Tingkatan 1', value: 1 },
        { label: 'Tingkatan 2', value: 2 },
        { label: 'Tingkatan 3', value: 3 },
        { label: 'Tingkatan 4', value: 4 },
        { label: 'Tingkatan 5', value: 5 },
      ],
    },
    {
      key: 'status',
      label: 'Status',
      allLabel: 'Semua Status',
      options: [
        { label: 'Aktif', value: 'Aktif' },
        { label: 'Kelab dan Bakat', value: 'Kelab dan Bakat' },
        { label: 'Berpindah', value: 'Berpindah' },
      ],
    },
    {
      key: 'pencapaianPBD',
      label: 'Tahap PBD',
      allLabel: 'Semua Tahap PBD',
      options: [
        { label: 'Tahap 1', value: 'Tahap 1' },
        { label: 'Tahap 2', value: 'Tahap 2' },
        { label: 'Tahap 3', value: 'Tahap 3' },
        { label: 'Tahap 4', value: 'Tahap 4' },
        { label: 'Tahap 5', value: 'Tahap 5' },
        { label: 'Tahap 6', value: 'Tahap 6' },
      ],
    },
  ],
  fields: [
    {
      name: 'nama',
      label: 'Nama Penuh Murid',
      type: 'text',
      required: true,
      minLength: 2,
      maxLength: 150,
      placeholder: 'Contoh: Aiman Hakim bin Roslan',
      helperText: 'Jangan masukkan No. Kad Pengenalan demi privasi data murid.',
      colSpan: 2,
    },
    {
      name: 'tingkatan',
      label: 'Tingkatan',
      type: 'select',
      required: true,
      defaultValue: 1,
      options: [
        { label: 'Tingkatan 1', value: 1 },
        { label: 'Tingkatan 2', value: 2 },
        { label: 'Tingkatan 3', value: 3 },
        { label: 'Tingkatan 4', value: 4 },
        { label: 'Tingkatan 5', value: 5 },
      ],
    },
    {
      name: 'kelas',
      label: 'Kelas',
      type: 'text',
      required: true,
      minLength: 1,
      maxLength: 60,
      placeholder: 'Contoh: 1 Bestari',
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
      label: 'Status Murid',
      type: 'select',
      required: true,
      defaultValue: 'Aktif',
      options: [
        { label: 'Aktif', value: 'Aktif' },
        { label: 'Kelab dan Bakat', value: 'Kelab dan Bakat' },
        { label: 'Berpindah', value: 'Berpindah' },
      ],
    },
    {
      name: 'pencapaianPBD',
      label: 'Pencapaian PBD Semasa',
      type: 'select',
      required: true,
      defaultValue: 'Tahap 4',
      options: [
        { label: 'Tahap 1', value: 'Tahap 1' },
        { label: 'Tahap 2', value: 'Tahap 2' },
        { label: 'Tahap 3', value: 'Tahap 3' },
        { label: 'Tahap 4', value: 'Tahap 4' },
        { label: 'Tahap 5', value: 'Tahap 5' },
        { label: 'Tahap 6', value: 'Tahap 6' },
      ],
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
      name: 'catatan',
      label: 'Catatan Guru',
      type: 'textarea',
      required: false,
      maxLength: 500,
      placeholder: 'Contoh: Bakat menonjol dalam catan akrilik dan seni kraf batik.',
      colSpan: 2,
    },
  ],
  columns: [
    { key: 'nama', label: 'Nama Murid', sortable: true },
    {
      key: 'tingkatan',
      label: 'Tingkatan',
      sortable: true,
      mono: true,
      csvValue: (r) => `Tingkatan ${r.tingkatan}`,
    },
    { key: 'kelas', label: 'Kelas', sortable: true },
    { key: 'jantina', label: 'Jantina', sortable: true },
    { key: 'status', label: 'Status', sortable: true },
    { key: 'pencapaianPBD', label: 'Tahap PBD', sortable: true },
    { key: 'catatan', label: 'Catatan', sortable: false },
  ],
};

export const GURU_CONFIG: ModuleConfig<GuruRecord> = {
  id: 'guru',
  title: 'Direktori Guru Unit Seni Visual',
  subtitle: 'Maklumat jawatankuasa unit, kelas diajar, opsyen dan perhubungan guru.',
  singularLabel: 'Guru',
  addButtonLabel: 'Tambah Guru',
  emptyTitle: 'Belum ada rekod guru',
  emptyMessage: 'Belum ada maklumat guru PSV direkodkan. Tekan + Tambah Guru untuk mula.',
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
        { label: 'Ketua Panitia', value: 'Ketua Panitia' },
        { label: 'Setiausaha Panitia', value: 'Setiausaha Panitia' },
        { label: 'Bendahari Panitia', value: 'Bendahari Panitia' },
        { label: 'Guru PSV', value: 'Guru PSV' },
        { label: 'Penyelaras Bilik Seni', value: 'Penyelaras Bilik Seni' },
      ],
    },
  ],
  fields: [
    {
      name: 'nama',
      label: 'Nama Guru',
      type: 'text',
      required: true,
      minLength: 2,
      maxLength: 150,
      placeholder: 'Contoh: Cikgu Dayang Nurul Huda binti Awang',
      colSpan: 2,
    },
    {
      name: 'jawatan',
      label: 'Jawatan dalam Panitia',
      type: 'text',
      required: true,
      minLength: 2,
      maxLength: 100,
      placeholder: 'Contoh: Ketua Panitia',
    },
    {
      name: 'opsyen',
      label: 'Opsyen Ikhtisas',
      type: 'text',
      required: true,
      minLength: 2,
      maxLength: 120,
      placeholder: 'Contoh: Pendidikan Seni Visual',
    },
    {
      name: 'kelasDiajar',
      label: 'Kelas Diajar',
      type: 'text',
      required: true,
      minLength: 1,
      maxLength: 200,
      placeholder: 'Contoh: 1 Bestari, 2 Cekal, 4 Seni',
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
      label: 'Alamat E-mel Rasmi',
      type: 'email',
      required: true,
      minLength: 3,
      maxLength: 150,
      placeholder: 'Contoh: guru.psv@moe-dl.edu.my',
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
    { key: 'kelasDiajar', label: 'Kelas Diajar', sortable: false },
    { key: 'opsyen', label: 'Opsyen', sortable: true },
    { key: 'noTelefon', label: 'No. Telefon', mono: true },
    { key: 'emel', label: 'E-mel', sortable: true },
  ],
};

export const PROGRAM_CONFIG: ModuleConfig<ProgramRecord> = {
  id: 'program',
  title: 'Program & Aktiviti Unit',
  subtitle: 'Perancangan, pelaksanaan, anggaran bajet dan status program tahunan Unit Seni Visual.',
  singularLabel: 'Program',
  addButtonLabel: 'Tambah Program',
  emptyTitle: 'Belum ada program',
  emptyMessage: 'Belum ada program direkodkan bagi tahun ini. Tekan + Tambah Program untuk mula.',
  searchPlaceholder: 'Cari nama program, tempat, penganjur atau guru...',
  searchKeys: ['nama', 'tempat', 'penganjur', 'guruBertanggungjawab'],
  defaultSortKey: 'tarikhMula',
  defaultSortDir: 'asc',
  filters: [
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
      label: 'Nama Program',
      type: 'text',
      required: true,
      minLength: 2,
      maxLength: 200,
      placeholder: 'Contoh: Bengkel Seni Lukis Mural Warisan Sabah',
      colSpan: 2,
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
      placeholder: 'Contoh: Studio Seni SMK Salaping',
    },
    {
      name: 'penganjur',
      label: 'Penganjur',
      type: 'text',
      required: true,
      minLength: 1,
      maxLength: 150,
      placeholder: 'Contoh: Panitia PSV SMK Salaping',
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
      name: 'guruBertanggungjawab',
      label: 'Guru Bertanggungjawab',
      type: 'text',
      required: true,
      minLength: 2,
      maxLength: 150,
      placeholder: 'Contoh: Cikgu Mohd Firdaus bin Karim',
    },
    {
      name: 'kertasKerjaUrl',
      label: 'Pautan Kertas Kerja (Google Drive / URL)',
      type: 'url',
      required: false,
      maxLength: 500,
      placeholder: 'https://drive.google.com/...',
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
    { key: 'nama', label: 'Nama Program', sortable: true },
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
  title: 'Kewangan & Peruntukan PCG',
  subtitle: 'Lejar terimaan peruntukan dan perbelanjaan bahan seni, peralatan serta program.',
  singularLabel: 'Transaksi',
  addButtonLabel: 'Tambah Transaksi',
  emptyTitle: 'Belum ada rekod kewangan',
  emptyMessage: 'Belum ada transaksi terimaan atau belanja direkodkan. Tekan + Tambah Transaksi untuk mula.',
  searchPlaceholder: 'Cari butiran transaksi atau no. resit...',
  searchKeys: ['butiran', 'noResit', 'kategori'],
  defaultSortKey: 'tarikh',
  defaultSortDir: 'desc',
  filters: [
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
      name: 'butiran',
      label: 'Butiran Transaksi',
      type: 'text',
      required: true,
      minLength: 2,
      maxLength: 250,
      placeholder: 'Contoh: Pembelian set cat akrilik dan berus lukisan',
      colSpan: 2,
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
