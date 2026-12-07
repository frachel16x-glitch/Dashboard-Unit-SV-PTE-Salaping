import type {
  CartaNodeRecord,
  RptRecord,
  StrategikRecord,
  SukatanTopicRecord,
  SwotRecord,
  TakwimRecord,
} from '../types/panitia';

/**
 * Selamatkan sel CSV daripada suntikan formula Excel/Sheets (=, +, -, @, tab, CR).
 */
export function escapeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsvFile(filename: string, rows: unknown[][]): void {
  const csv = '\uFEFF' + rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Skrip migrasi SQL idempoten ringkas untuk mencipta jadual public.rekod_pengurusan
 * di Supabase SQL Editor tanpa mengganggu jadual sedia ada.
 */
export const REKOD_PENGURUSAN_SQL = `-- Migrasi Ringkas: Jadual Rekod Pengurusan Unit (Takwim, RPT, Sukatan, Carta Organisasi, Pelan Strategik)
CREATE TABLE IF NOT EXISTS public.rekod_pengurusan (
  id text PRIMARY KEY CHECK (char_length(id) BETWEEN 1 AND 128 AND id ~ '^[a-zA-Z0-9_\\-]+$'),
  jenis text NOT NULL CHECK (
    jenis IN ('takwim', 'rpt', 'sukatan', 'sukatan_dokumen', 'carta', 'strategik', 'swot')
  ),
  tajuk text NOT NULL CHECK (char_length(tajuk) BETWEEN 1 AND 250),
  penggal text NOT NULL DEFAULT 'Sepanjang Tahun' CHECK (
    penggal IN ('Penggal 1', 'Penggal 2', 'Penggal 3', 'Sepanjang Tahun')
  ),
  status text NOT NULL DEFAULT '' CHECK (char_length(status) <= 60),
  turutan integer NOT NULL DEFAULT 0 CHECK (turutan BETWEEN 0 AND 10000),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (pg_column_size(payload) <= 32768),
  tahun_akademik integer NOT NULL CHECK (tahun_akademik BETWEEN 2020 AND 2035),
  school_code text NOT NULL DEFAULT 'SMK_SALAPING' CHECK (school_code = 'SMK_SALAPING'),
  is_sample boolean NOT NULL DEFAULT false,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_by_name text NOT NULL CHECK (char_length(created_by_name) BETWEEN 1 AND 120),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rekod_pengurusan_school_jenis
  ON public.rekod_pengurusan (school_code, jenis, tahun_akademik, turutan);

DROP TRIGGER IF EXISTS trg_rekod_pengurusan_audit ON public.rekod_pengurusan;
CREATE TRIGGER trg_rekod_pengurusan_audit
  BEFORE UPDATE ON public.rekod_pengurusan
  FOR EACH ROW EXECUTE FUNCTION public.protect_audit_columns();

ALTER TABLE public.rekod_pengurusan ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rekod_pengurusan_select ON public.rekod_pengurusan;
CREATE POLICY rekod_pengurusan_select ON public.rekod_pengurusan
  FOR SELECT TO authenticated
  USING (school_code = 'SMK_SALAPING' AND public.is_panitia_member());

DROP POLICY IF EXISTS rekod_pengurusan_insert ON public.rekod_pengurusan;
CREATE POLICY rekod_pengurusan_insert ON public.rekod_pengurusan
  FOR INSERT TO authenticated
  WITH CHECK (
    school_code = 'SMK_SALAPING'
    AND created_by = auth.uid()
    AND (public.is_admin() OR public.is_guru())
  );

DROP POLICY IF EXISTS rekod_pengurusan_update ON public.rekod_pengurusan;
CREATE POLICY rekod_pengurusan_update ON public.rekod_pengurusan
  FOR UPDATE TO authenticated
  USING (
    school_code = 'SMK_SALAPING'
    AND (public.is_admin() OR (public.is_guru() AND created_by = auth.uid()))
  )
  WITH CHECK (
    school_code = 'SMK_SALAPING'
    AND (public.is_admin() OR (public.is_guru() AND created_by = auth.uid()))
  );

DROP POLICY IF EXISTS rekod_pengurusan_delete ON public.rekod_pengurusan;
CREATE POLICY rekod_pengurusan_delete ON public.rekod_pengurusan
  FOR DELETE TO authenticated
  USING (
    school_code = 'SMK_SALAPING'
    AND (public.is_admin() OR (public.is_guru() AND created_by = auth.uid()))
  );

REVOKE ALL ON public.rekod_pengurusan FROM anon, public;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rekod_pengurusan TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'rekod_pengurusan'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.rekod_pengurusan;
  END IF;
END $$;`;

// ============================================================================
// Templat Rasmi STPM Seni Visual (Kod 970, MPM) — PTE SMK Salaping
// ============================================================================

export type TakwimDraft = Omit<
  TakwimRecord,
  'id' | 'schoolCode' | 'isSample' | 'createdBy' | 'createdByName' | 'createdAt' | 'updatedAt'
>;

export function buildTakwimTemplate(year: number): TakwimDraft[] {
  return [
    {
      tajuk: 'Mesyuarat Unit Seni Visual Bil. 1 / Pengurusan Fail & RPT',
      kategori: 'Mesyuarat Unit',
      penggal: 'Penggal 1',
      tarikhMula: `${year}-01-14`,
      tarikhTamat: `${year}-01-14`,
      masa: '14:00 – 16:00',
      lokasi: 'Bilik Mesyuarat PTE SMK Salaping',
      tindakan: 'Ketua Unit & Semua Guru T6',
      status: 'Dirancang',
      catatan: 'Penyelarasan agihan jadual waktu, bajet PCG dan sasaran GPMP sesi semasa.',
      tahunAkademik: year,
    },
    {
      tajuk: 'Semakan Buku Rekod / RPT Penggal 1 & Inventori Studio',
      kategori: 'Cuti & Semakan',
      penggal: 'Penggal 1',
      tarikhMula: `${year}-01-27`,
      tarikhTamat: `${year}-01-30`,
      masa: '08:00 – 12:30',
      lokasi: 'Studio Seni PTE',
      tindakan: 'Ketua Unit & Penyelaras Studio',
      status: 'Dirancang',
      catatan: 'Audit keselamatan bahan kimia, kanvas, easel dan peralatan lukisan.',
      tahunAkademik: year,
    },
    {
      tajuk: 'Ujian Penilaian Pertengahan Penggal 1 (970/1)',
      kategori: 'Peperiksaan MPM',
      penggal: 'Penggal 1',
      tarikhMula: `${year}-03-09`,
      tarikhTamat: `${year}-03-13`,
      masa: '08:00 – 10:00',
      lokasi: 'Dewan Peperiksaan PTE',
      tindakan: 'Guru 970/1',
      status: 'Dirancang',
      catatan: 'Skop soalan struktur dan esei kritikan seni visual (Bahagian A, B & C).',
      tahunAkademik: year,
    },
    {
      tajuk: 'Peperiksaan Percubaan Penggal 1 STPM (970/1)',
      kategori: 'Peperiksaan MPM',
      penggal: 'Penggal 1',
      tarikhMula: `${year}-04-20`,
      tarikhTamat: `${year}-04-24`,
      masa: '08:00 – 10:00',
      lokasi: 'Dewan Peperiksaan PTE',
      tindakan: 'Setiausaha Peperiksaan T6',
      status: 'Dirancang',
      catatan: 'Diikuti dialog prestasi dan pelan intervensi calon garis sempadan.',
      tahunAkademik: year,
    },
    {
      tajuk: 'Mesyuarat Unit Bil. 2 & Post-Mortem 970/1',
      kategori: 'Mesyuarat Unit',
      penggal: 'Penggal 2',
      tarikhMula: `${year}-05-19`,
      tarikhTamat: `${year}-05-19`,
      masa: '14:00 – 16:00',
      lokasi: 'Studio Seni PTE',
      tindakan: 'Ketua Unit',
      status: 'Dirancang',
      catatan: 'Analisis item 970/1 serta persediaan bahan amali lukisan 970/2.',
      tahunAkademik: year,
    },
    {
      tajuk: 'Taklimat Pemilihan Tajuk & Pemetaan Portfolio PBS 970/3',
      kategori: 'Pentaksiran PBS',
      penggal: 'Penggal 2',
      tarikhMula: `${year}-06-10`,
      tarikhTamat: `${year}-06-12`,
      masa: '10:30 – 13:00',
      lokasi: 'Studio Seni PTE',
      tindakan: 'Penyelaras PBS 970/3',
      status: 'Dirancang',
      catatan: 'Pengesahan kertas cadangan pengkaryaan / perekaan calon mengikut arahan MPM.',
      tahunAkademik: year,
    },
    {
      tajuk: 'Bengkel & Simulasi Amali Lukisan 3 Jam (970/2)',
      kategori: 'Bengkel & Program',
      penggal: 'Penggal 2',
      tarikhMula: `${year}-07-15`,
      tarikhTamat: `${year}-07-16`,
      masa: '08:00 – 11:00',
      lokasi: 'Studio Seni PTE',
      tindakan: 'Guru 970/2',
      status: 'Dirancang',
      catatan: 'Latihan pengurusan masa, seting alam benda, ton cahaya dan perspektif.',
      tahunAkademik: year,
    },
    {
      tajuk: 'Peperiksaan Percubaan Penggal 2 STPM (970/2 Lukisan)',
      kategori: 'Peperiksaan MPM',
      penggal: 'Penggal 2',
      tarikhMula: `${year}-08-18`,
      tarikhTamat: `${year}-08-19`,
      masa: '08:00 – 11:00',
      lokasi: 'Studio Seni & Dewan PTE',
      tindakan: 'Setiausaha Peperiksaan T6',
      status: 'Dirancang',
      catatan: 'Penyediaan kertas katrij 135gsm dan susunan seting 48 jam lebih awal.',
      tahunAkademik: year,
    },
    {
      tajuk: 'Semakan Kemajuan Portfolio & Karya 50% PBS (970/3)',
      kategori: 'Pentaksiran PBS',
      penggal: 'Penggal 3',
      tarikhMula: `${year}-09-22`,
      tarikhTamat: `${year}-09-25`,
      masa: '08:00 – 14:00',
      lokasi: 'Studio Seni PTE',
      tindakan: 'Penyelaras & Pentaksir PBS',
      status: 'Dirancang',
      catatan: 'Verifikasi buku lakaran, eksplorasi media dan borang bimbingan calon.',
      tahunAkademik: year,
    },
    {
      tajuk: 'Pameran, Pentaksiran & Moderasi Kerja Kursus PBS 970/3',
      kategori: 'Pentaksiran PBS',
      penggal: 'Penggal 3',
      tarikhMula: `${year}-11-03`,
      tarikhTamat: `${year}-11-06`,
      masa: '08:00 – 15:30',
      lokasi: 'Galeri / Dewan Terbuka PTE',
      tindakan: 'Semua Guru & Pentaksir Luar',
      status: 'Dirancang',
      catatan: 'Pengesahan markah PBS dalam portal MPM sebelum tarikh tutup rasmi.',
      tahunAkademik: year,
    },
    {
      tajuk: 'Mesyuarat Unit Bil. 3 & Rumusan Fail Akhir Tahun',
      kategori: 'Mesyuarat Unit',
      penggal: 'Penggal 3',
      tarikhMula: `${year}-11-26`,
      tarikhTamat: `${year}-11-26`,
      masa: '14:00 – 16:00',
      lokasi: 'Bilik Mesyuarat PTE SMK Salaping',
      tindakan: 'Ketua Unit & Setiausaha',
      status: 'Dirancang',
      catatan: 'Semakan baki PCG, laporan pencapaian PSO dan perancangan sesi hadapan.',
      tahunAkademik: year,
    },
  ];
}

export type RptDraft = Omit<
  RptRecord,
  'id' | 'schoolCode' | 'isSample' | 'createdBy' | 'createdByName' | 'createdAt' | 'updatedAt'
>;

export function buildRptTemplate(year: number): RptDraft[] {
  return [
    // Penggal 1 — 970/1 Apresiasi Seni Visual (40%)
    {
      minggu: 1,
      tarikhMula: `${year}-01-12`,
      tarikhTamat: `${year}-01-16`,
      penggal: 1,
      kertas: '970/1',
      tajuk: 'Pengenalan Seni Visual & Orientasi STPM 970',
      subtopik: 'Pengertian seni visual, cabang pengkaryaan & perekaan, format 970/1',
      hasilPembelajaran: 'Menghuraikan pengertian seni visual serta membezakan bidang pengkaryaan dan perekaan.',
      aktivitiBbm: 'Taklimat sukatan MPM, peta minda perbandingan karya, slaid contoh karya tempatan.',
      status: 'Belum Mula',
      pautanBahan: '',
      catatan: '',
      tahunAkademik: year,
    },
    {
      minggu: 2,
      tarikhMula: `${year}-01-19`,
      tarikhTamat: `${year}-01-23`,
      penggal: 1,
      kertas: '970/1',
      tajuk: 'Peranan Seni Visual (Psikologi & Sosiologi)',
      subtopik: 'Kreativiti, sensitiviti, emosi, ekspresi, budaya, ekonomi, propaganda & ritual',
      hasilPembelajaran: 'Menganalisis peranan seni visual daripada perspektif psikologi dan sosiologi dengan contoh relevan.',
      aktivitiBbm: 'Perbincangan berkumpulan berdasarkan poster masyarakat, kraf etnik Sabah & seni bina.',
      status: 'Belum Mula',
      pautanBahan: '',
      catatan: '',
      tahunAkademik: year,
    },
    {
      minggu: 3,
      tarikhMula: `${year}-01-26`,
      tarikhTamat: `${year}-01-30`,
      penggal: 1,
      kertas: '970/1',
      tajuk: 'Pengalaman Estetik & Asas Bahasa Seni Visual',
      subtopik: 'Pengalaman langsung & intelektual; unsur garisan, rupa, bentuk, jalinan, ruang, warna',
      hasilPembelajaran: 'Menjelaskan fungsi unsur seni dalam membina nilai estetik sesebuah karya.',
      aktivitiBbm: 'Analisis visual gambar karya catan, lembaran kerja unsur seni.',
      status: 'Belum Mula',
      pautanBahan: '',
      catatan: '',
      tahunAkademik: year,
    },
    {
      minggu: 4,
      tarikhMula: `${year}-02-02`,
      tarikhTamat: `${year}-02-06`,
      penggal: 1,
      kertas: '970/1',
      tajuk: 'Prinsip Rekaan & Organisasi Komposisi',
      subtopik: 'Harmoni, kontra, penegasan, imbangan, irama/pergerakan, kepelbagaian, kesatuan, kadar banding',
      hasilPembelajaran: 'Menilai bagaimana prinsip rekaan diaplikasikan untuk mewujudkan kesatuan komposisi.',
      aktivitiBbm: 'Latihan soalan struktur berpandukan reproduksi karya 2D dan 3D.',
      status: 'Belum Mula',
      pautanBahan: '',
      catatan: '',
      tahunAkademik: year,
    },
    {
      minggu: 5,
      tarikhMula: `${year}-02-09`,
      tarikhTamat: `${year}-02-13`,
      penggal: 1,
      kertas: '970/1',
      tajuk: 'Seni Visual Tradisional & Pribumi Malaysia',
      subtopik: 'Ukiran kayu, batik, tenunan, anyaman, kraf etnik Rungus/Kadazandusun & Sarawak',
      hasilPembelajaran: 'Menghuraikan motif, fungsi, media dan falsafah seni tradisional Malaysia termasuk Sabah.',
      aktivitiBbm: 'Kajian kes manik vinusak/pinakol Rungus, pembentangan mini calon.',
      status: 'Belum Mula',
      pautanBahan: '',
      catatan: 'Integrasi warisan tempatan Kota Marudu.',
      tahunAkademik: year,
    },
    {
      minggu: 6,
      tarikhMula: `${year}-02-16`,
      tarikhTamat: `${year}-02-20`,
      penggal: 1,
      kertas: '970/1',
      tajuk: 'Sejarah Seni Visual Moden Malaysia',
      subtopik: 'Era 1930-an hingga kontemporari (Nanyang, APS, Wednesday Art Group, Anak Alam)',
      hasilPembelajaran: 'Membandingkan sumbangan pertubuhan dan tokoh seni moden Malaysia.',
      aktivitiBbm: 'Garis masa interaktif tokoh seni (Abdullah Ariff, Syed Ahmad Jamal, Latiff Mohidin).',
      status: 'Belum Mula',
      pautanBahan: '',
      catatan: '',
      tahunAkademik: year,
    },
    {
      minggu: 7,
      tarikhMula: `${year}-02-23`,
      tarikhTamat: `${year}-02-27`,
      penggal: 1,
      kertas: '970/1',
      tajuk: 'Strategi & Pendekatan Kritikan Seni Visual',
      subtopik: 'Deskripsi, analisis, interpretasi, pertimbangan; pendekatan jurnalistik & ilmiah',
      hasilPembelajaran: 'Menghasilkan esei kritikan seni visual secara sistematik mengikut 4 langkah Feldman.',
      aktivitiBbm: 'Bengkel penulisan esei Bahagian B & C 970/1, rubrik pemarkahan MPM.',
      status: 'Belum Mula',
      pautanBahan: '',
      catatan: '',
      tahunAkademik: year,
    },
    {
      minggu: 8,
      tarikhMula: `${year}-03-02`,
      tarikhTamat: `${year}-03-06`,
      penggal: 1,
      kertas: '970/1',
      tajuk: 'Pengurusan Pameran, Galeri & Etika Seni',
      subtopik: 'Perancangan pameran, kuratorial, pemasaran, hak cipta & harta intelek',
      hasilPembelajaran: 'Merangka pelan pengurusan pameran seni visual serta menjelaskan kepentingan hak cipta.',
      aktivitiBbm: 'Simulasi kertas cadangan pameran mini dan perbincangan kes plagiat seni.',
      status: 'Belum Mula',
      pautanBahan: '',
      catatan: '',
      tahunAkademik: year,
    },
    // Penggal 2 — 970/2 Lukisan (30%)
    {
      minggu: 1,
      tarikhMula: `${year}-05-18`,
      tarikhTamat: `${year}-05-22`,
      penggal: 2,
      kertas: '970/2',
      tajuk: 'Asas Media, Teknik & Kualiti Garisan',
      subtopik: 'Pensel grafit (2B–8B), arang, pen teknikal, pastel & teknik lorekan/cross-hatching',
      hasilPembelajaran: 'Menguasai kawalan tekanan, nilai ton dan tekstur menggunakan media kering.',
      aktivitiBbm: 'Latihan skala ton 9 peringkat pada kertas katrij A3.',
      status: 'Belum Mula',
      pautanBahan: '',
      catatan: '',
      tahunAkademik: year,
    },
    {
      minggu: 2,
      tarikhMula: `${year}-05-25`,
      tarikhTamat: `${year}-05-29`,
      penggal: 2,
      kertas: '970/2',
      tajuk: 'Perspektif, Ruang & Kadar Banding',
      subtopik: 'Perspektif 1, 2 & 3 titik lenyap, teknik pengukuran pensel (sight-size)',
      hasilPembelajaran: 'Melukis struktur objek dan ruang dalaman dengan kadar banding serta perspektif tepat.',
      aktivitiBbm: 'Lukisan kajian kotak geometri, kerusi studio dan sudut ruang bilik seni.',
      status: 'Belum Mula',
      pautanBahan: '',
      catatan: '',
      tahunAkademik: year,
    },
    {
      minggu: 3,
      tarikhMula: `${year}-06-15`,
      tarikhTamat: `${year}-06-19`,
      penggal: 2,
      kertas: '970/2',
      tajuk: 'Lukisan Alam Benda (Permukaan & Pencahayaan)',
      subtopik: 'Kajian jalinan kaca, logam, kain lipatan (drapery), kayu dan bayang teras',
      hasilPembelajaran: 'Mengolah kesan cahaya, pantulan dan jalinan pelbagai bahan secara realistik.',
      aktivitiBbm: 'Seting alam benda berbilang tekstur di bawah lampu studio.',
      status: 'Belum Mula',
      pautanBahan: '',
      catatan: '',
      tahunAkademik: year,
    },
    {
      minggu: 4,
      tarikhMula: `${year}-06-22`,
      tarikhTamat: `${year}-06-26`,
      penggal: 2,
      kertas: '970/2',
      tajuk: 'Lukisan Alam Semula Jadi & Kajian Organik',
      subtopik: 'Buah-buahan tempatan, dedaunan, akar kayu, kulit kerang & flora Borneo',
      hasilPembelajaran: 'Menghasilkan lukisan objek organik yang menonjolkan bentuk, jalinan dan ritma semula jadi.',
      aktivitiBbm: 'Kajian langsung spesimen segar dan lakaran perincian.',
      status: 'Belum Mula',
      pautanBahan: '',
      catatan: '',
      tahunAkademik: year,
    },
    {
      minggu: 5,
      tarikhMula: `${year}-07-13`,
      tarikhTamat: `${year}-07-17`,
      penggal: 2,
      kertas: '970/2',
      tajuk: 'Simulasi Penuh Peperiksaan Amali 970/2 (3 Jam)',
      subtopik: 'Gubahan berbilang objek, komposisi dominan, kemasan dan pengurusan masa',
      hasilPembelajaran: 'Menyiapkan satu karya lukisan lengkap menepati kriteria gubahan, pengolahan dan interpretasi MPM.',
      aktivitiBbm: 'Seting peperiksaan sebenar kertas tahun lepas & sesi kritik karya rakan sebaya.',
      status: 'Belum Mula',
      pautanBahan: '',
      catatan: '',
      tahunAkademik: year,
    },
    // Penggal 3 — 970/3 Penghasilan Karya / PBS (30%)
    {
      minggu: 1,
      tarikhMula: `${year}-09-07`,
      tarikhTamat: `${year}-09-11`,
      penggal: 3,
      kertas: '970/3',
      tajuk: 'Pemilihan Soalan, Tema & Kertas Cadangan PBS',
      subtopik: 'Analisis tugasan MPM (Pengkaryaan / Perekaan), pernyataan masalah & objektif',
      hasilPembelajaran: 'Menentukan tema dan menyediakan kertas cadangan kerja kursus yang jelas dan boleh laksana.',
      aktivitiBbm: 'Manual PBS 970/3 MPM, borang konsultasi individu calon.',
      status: 'Belum Mula',
      pautanBahan: '',
      catatan: '',
      tahunAkademik: year,
    },
    {
      minggu: 2,
      tarikhMula: `${year}-09-14`,
      tarikhTamat: `${year}-09-18`,
      penggal: 3,
      kertas: '970/3',
      tajuk: 'Penyelidikan Visual & Lakaran Perkembangan Idea',
      subtopik: 'Koleksi rujukan primer/sekunder, lakaran thumbnail, olahan komposisi & catatan reflektif',
      hasilPembelajaran: 'Mendokumentasikan sekurang-kurangnya 6 perkembangan idea visual berserta justifikasi.',
      aktivitiBbm: 'Buku lakaran/portfolio A3, fotografi sumber primer, kritik meja.',
      status: 'Belum Mula',
      pautanBahan: '',
      catatan: '',
      tahunAkademik: year,
    },
    {
      minggu: 3,
      tarikhMula: `${year}-09-28`,
      tarikhTamat: `${year}-10-02`,
      penggal: 3,
      kertas: '970/3',
      tajuk: 'Eksplorasi Media, Teknik & Kajian Warna',
      subtopik: 'Uji kaji bahan, skema warna, skala model (maquette) bagi karya 3D / perekaan',
      hasilPembelajaran: 'Memilih media dan teknik paling berkesan melalui bukti eksperimentasi terancang.',
      aktivitiBbm: 'Sampel ujian media akrilik/cat minyak/cetakan/arca/grafik digital.',
      status: 'Belum Mula',
      pautanBahan: '',
      catatan: '',
      tahunAkademik: year,
    },
    {
      minggu: 4,
      tarikhMula: `${year}-10-12`,
      tarikhTamat: `${year}-10-23`,
      penggal: 3,
      kertas: '970/3',
      tajuk: 'Penghasilan Karya Akhir & Kemasan Profesional',
      subtopik: 'Pelaksanaan karya sebenar 2D/3D, pemantauan keselamatan & pembingkaian/tapak',
      hasilPembelajaran: 'Menyiapkan karya akhir berkualiti tinggi selaras dengan kajian portfolio.',
      aktivitiBbm: 'Sesi studio intensif dan semakan berkala pentaksir sekolah.',
      status: 'Belum Mula',
      pautanBahan: '',
      catatan: '',
      tahunAkademik: year,
    },
    {
      minggu: 5,
      tarikhMula: `${year}-11-02`,
      tarikhTamat: `${year}-11-06`,
      penggal: 3,
      kertas: '970/3',
      tajuk: 'Pendokumentasian, Pameran & Pentaksiran PBS',
      subtopik: 'Penulisan pernyataan karya (artist statement), peragaan galeri & sesi soal jawab',
      hasilPembelajaran: 'Membentang, mempamer dan mempertahankan konsep karya semasa pentaksiran MPM.',
      aktivitiBbm: 'Pameran mini galeri PTE, borang markah individu & moderasi.',
      status: 'Belum Mula',
      pautanBahan: '',
      catatan: '',
      tahunAkademik: year,
    },
  ];
}

export type SukatanDraft = Omit<
  SukatanTopicRecord,
  'id' | 'schoolCode' | 'isSample' | 'createdBy' | 'createdByName' | 'createdAt' | 'updatedAt'
>;

export function buildSukatanTemplate(year: number): SukatanDraft[] {
  return [
    // Kertas 1: 970/1 Apresiasi Seni Visual (Penggal 1, 40%)
    {
      kod: '1.1',
      kertas: '970/1',
      penggal: 1,
      tajuk: 'Pengenalan Seni Visual',
      jamCadangan: 14,
      ringkasan: 'Konsep asas seni visual, pengkaryaan vs perekaan, peranan psikologi dan sosiologi serta pengalaman estetik.',
      turutan: 1,
      catatan: 'Fokus soalan definisi & perbandingan Bahagian A.',
      tahunAkademik: year,
      subtopik: [
        {
          id: 's11a',
          kod: '1.1.1',
          tajuk: 'Pengertian & Bidang Seni Visual',
          hasilPembelajaran: 'Menghuraikan maksud seni visual serta membezakan pengkaryaan (seni halus) dan perekaan (komunikasi visual, teknologi, persekitaran).',
          selesai: false,
        },
        {
          id: 's11b',
          kod: '1.1.2',
          tajuk: 'Peranan Psikologi',
          hasilPembelajaran: 'Menjelaskan peranan kreativiti, sensitiviti, emosi dan ekspresi diri dalam penghasilan karya.',
          selesai: false,
        },
        {
          id: 's11c',
          kod: '1.1.3',
          tajuk: 'Peranan Sosiologi',
          hasilPembelajaran: 'Menganalisis fungsi nasionalisme, persekitaran, propaganda, ritual, pengeluaran, pemujukan dan perniagaan.',
          selesai: false,
        },
        {
          id: 's11d',
          kod: '1.1.4',
          tajuk: 'Pengalaman Estetik',
          hasilPembelajaran: 'Membezakan pengalaman langsung (deria) dengan pengalaman intelektual (pengetahuan/konteks).',
          selesai: false,
        },
      ],
    },
    {
      kod: '1.2',
      kertas: '970/1',
      penggal: 1,
      tajuk: 'Bahasa Seni Visual (Formalistik)',
      jamCadangan: 18,
      ringkasan: 'Pengolahan aspek formal merangkumi unsur seni, prinsip rekaan, media, teknik dan struktur gubahan.',
      turutan: 2,
      catatan: 'Asas penting untuk analisis karya 970/1 serta amali 970/2 & 970/3.',
      tahunAkademik: year,
      subtopik: [
        {
          id: 's12a',
          kod: '1.2.1',
          tajuk: 'Unsur Seni',
          hasilPembelajaran: 'Mengenal pasti dan menghuraikan peranan garisan, rupa, bentuk, jalinan, ruang dan warna.',
          selesai: false,
        },
        {
          id: 's12b',
          kod: '1.2.2',
          tajuk: 'Prinsip Rekaan',
          hasilPembelajaran: 'Menilai kesan harmoni, kontra, penegasan, imbangan, irama/pergerakan, kepelbagaian, ekonomi dan kesatuan.',
          selesai: false,
        },
        {
          id: 's12c',
          kod: '1.2.3',
          tajuk: 'Media, Teknik & Proses',
          hasilPembelajaran: 'Menghubungkaitkan pemilihan bahan/media dengan kekuatan penyampaian makna karya 2D, 3D dan digital.',
          selesai: false,
        },
      ],
    },
    {
      kod: '1.3',
      kertas: '970/1',
      penggal: 1,
      tajuk: 'Sejarah & Perkembangan Seni Visual',
      jamCadangan: 24,
      ringkasan: 'Perkembangan seni visual tradisional, pribumi Sabah/Sarawak, seni moden Malaysia serta pengaruh Barat dan Asia.',
      turutan: 3,
      catatan: 'Kerap keluar pada soalan esei Bahagian B dan C.',
      tahunAkademik: year,
      subtopik: [
        {
          id: 's13a',
          kod: '1.3.1',
          tajuk: 'Seni Tradisional & Kraf Warisan Malaysia',
          hasilPembelajaran: 'Menghuraikan sejarah, motif, fungsi dan falsafah batik, tenunan, ukiran kayu, tembikar, anyaman serta kraf pribumi Sabah & Sarawak.',
          selesai: false,
        },
        {
          id: 's13b',
          kod: '1.3.2',
          tajuk: 'Seni Moden & Kontemporari Malaysia',
          hasilPembelajaran: 'Menilai perkembangan aliran seni 1930-an hingga kini termasuk peranan pertubuhan (APS, WAG, Anak Alam) dan institusi seni.',
          selesai: false,
        },
        {
          id: 's13c',
          kod: '1.3.3',
          tajuk: 'Aliran Seni Barat & Asia Terpilih',
          hasilPembelajaran: 'Membandingkan ciri visual aliran utama (Renaissance, Impresionisme, Ekspresionisme, Kubisme, Surealisme, Seni Islam/Cina/India/Jepun).',
          selesai: false,
        },
      ],
    },
    {
      kod: '1.4',
      kertas: '970/1',
      penggal: 1,
      tajuk: 'Kritikan & Apresiasi Seni Visual',
      jamCadangan: 20,
      ringkasan: 'Kaedah dan strategi mengkritik karya secara sistematik, objektif dan kontekstual.',
      turutan: 4,
      catatan: 'Latih calon menggunakan istilah formalistik tepat.',
      tahunAkademik: year,
      subtopik: [
        {
          id: 's14a',
          kod: '1.4.1',
          tajuk: 'Tujuan & Pendekatan Kritikan',
          hasilPembelajaran: 'Membezakan pendekatan jurnalistik dan ilmiah serta teori formalisme, instrumentalisme dan ekspresivisme.',
          selesai: false,
        },
        {
          id: 's14b',
          kod: '1.4.2',
          tajuk: 'Strategi 4 Peringkat Kritikan',
          hasilPembelajaran: 'Mengaplikasikan langkah deskripsi, analisis, interpretasi dan pertimbangan terhadap karya diberi.',
          selesai: false,
        },
      ],
    },
    {
      kod: '1.5',
      kertas: '970/1',
      penggal: 1,
      tajuk: 'Pengurusan, Pameran & Pemasaran Seni',
      jamCadangan: 12,
      ringkasan: 'Peranan galeri, muzium, pengurusan pameran, naungan seni, hak cipta dan kelestarian industri kreatif.',
      turutan: 5,
      catatan: 'Berkait rapat dengan pelaksanaan pameran PBS 970/3.',
      tahunAkademik: year,
      subtopik: [
        {
          id: 's15a',
          kod: '1.5.1',
          tajuk: 'Pengurusan & Kuratorial Pameran',
          hasilPembelajaran: 'Menjelaskan carta jawatankuasa, tata letak ruang, pencahayaan, katalog dan keselamatan karya.',
          selesai: false,
        },
        {
          id: 's15b',
          kod: '1.5.2',
          tajuk: 'Pemasaran, Naungan & Hak Cipta',
          hasilPembelajaran: 'Menerangkan strategi promosi, penajaan serta perlindungan harta intelek pengkarya.',
          selesai: false,
        },
      ],
    },
    // Kertas 2: 970/2 Lukisan (Penggal 2, 30%)
    {
      kod: '2.1',
      kertas: '970/2',
      penggal: 2,
      tajuk: 'Penguasaan Media, Bahan & Teknik Lukisan',
      jamCadangan: 18,
      ringkasan: 'Eksplorasi media kering/basah yang dibenarkan MPM serta teknik membina kualiti garisan, ton dan jalinan.',
      turutan: 6,
      catatan: 'Ujian amali 3 jam atas kertas lukisan MPM.',
      tahunAkademik: year,
      subtopik: [
        {
          id: 's21a',
          kod: '2.1.1',
          tajuk: 'Kawalan Media Kering & Campuran',
          hasilPembelajaran: 'Menggunakan pensel, arang, pen, dakwat, pensel warna dan pastel dengan berkesan.',
          selesai: false,
        },
        {
          id: 's21b',
          kod: '2.1.2',
          tajuk: 'Teknik Lorekan, Ton & Jalinan',
          hasilPembelajaran: 'Membina kedalaman jisim melalui garisan selari, silang pangkah, gosokan dan titik.',
          selesai: false,
        },
      ],
    },
    {
      kod: '2.2',
      kertas: '970/2',
      penggal: 2,
      tajuk: 'Struktur, Kadar Banding & Perspektif',
      jamCadangan: 20,
      ringkasan: 'Ketepatan pemerhatian langsung bagi bentuk geometri, ruang dalaman/luaran dan sudut pandangan.',
      turutan: 7,
      catatan: '',
      tahunAkademik: year,
      subtopik: [
        {
          id: 's22a',
          kod: '2.2.1',
          tajuk: 'Pengukuran & Kadar Banding Objek',
          hasilPembelajaran: 'Mengaplikasikan kaedah pengukuran visual untuk ketepatan nisbah objek dalam seting.',
          selesai: false,
        },
        {
          id: 's22b',
          kod: '2.2.2',
          tajuk: 'Hukum Perspektif 1, 2 & 3 Titik',
          hasilPembelajaran: 'Menghasilkan ilusi ruang tiga dimensi yang meyakinkan termasuk paras mata dan garis ufuk.',
          selesai: false,
        },
      ],
    },
    {
      kod: '2.3',
      kertas: '970/2',
      penggal: 2,
      tajuk: 'Kajian Alam Benda, Alam Semula Jadi & Figura',
      jamCadangan: 32,
      ringkasan: 'Latihan intensif pemerhatian langsung objek buatan manusia, organik dan kajian suasana.',
      turutan: 8,
      catatan: 'Penekanan kesan cahaya, bayang jatuh dan pantulan permukaan.',
      tahunAkademik: year,
      subtopik: [
        {
          id: 's23a',
          kod: '2.3.1',
          tajuk: 'Lukisan Alam Benda (Objek Buatan)',
          hasilPembelajaran: 'Mengolah tekstur kaca, logam, fabrik, seramik dan plastik secara realistik.',
          selesai: false,
        },
        {
          id: 's23b',
          kod: '2.3.2',
          tajuk: 'Lukisan Alam Semula Jadi & Landskap',
          hasilPembelajaran: 'Menterjemah ciri organik flora, fauna, batu-batan dan suasana ruang terbuka.',
          selesai: false,
        },
        {
          id: 's23c',
          kod: '2.3.3',
          tajuk: 'Gubahan Kreatif & Interpretasi Seting',
          hasilPembelajaran: 'Menyusun titik fokus, imbangan komposisi dan mood dalam tempoh peperiksaan 3 jam.',
          selesai: false,
        },
      ],
    },
    // Kertas 3: 970/3 Penghasilan Karya / PBS (Penggal 3, 30%)
    {
      kod: '3.1',
      kertas: '970/3',
      penggal: 3,
      tajuk: 'Cadangan & Penyelidikan Visual (Portfolio)',
      jamCadangan: 22,
      ringkasan: 'Pemilihan soalan MPM, penyediaan kertas cadangan, kajian sumber primer/sekunder dan perkembangan idea.',
      turutan: 9,
      catatan: 'Pentaksiran berasaskan sekolah (wajaran 30% keseluruhan STPM).',
      tahunAkademik: year,
      subtopik: [
        {
          id: 's31a',
          kod: '3.1.1',
          tajuk: 'Pernyataan Masalah & Konsep Karya',
          hasilPembelajaran: 'Merumus tajuk, tema, objektif serta rasional pemilihan bidang pengkaryaan atau perekaan.',
          selesai: false,
        },
        {
          id: 's31b',
          kod: '3.1.2',
          tajuk: 'Kajian Sumber Primer & Sekunder',
          hasilPembelajaran: 'Mengumpul foto kajian lapangan, lukisan pemerhatian dan rujukan tokoh seni relevan.',
          selesai: false,
        },
        {
          id: 's31c',
          kod: '3.1.3',
          tajuk: 'Lakaran & Perkembangan Idea',
          hasilPembelajaran: 'Menunjukkan evolusi gubahan secara logik daripada lakaran awal hingga reka letak akhir.',
          selesai: false,
        },
      ],
    },
    {
      kod: '3.2',
      kertas: '970/3',
      penggal: 3,
      tajuk: 'Eksplorasi Media & Penghasilan Karya Akhir',
      jamCadangan: 38,
      ringkasan: 'Uji kaji teknik/bahan, penghasilan karya sebenar 2D/3D dan kemasan pameran.',
      turutan: 10,
      catatan: 'Semua proses mesti dilaksanakan bawah penyeliaan guru pentaksir.',
      tahunAkademik: year,
      subtopik: [
        {
          id: 's32a',
          kod: '3.2.1',
          tajuk: 'Kajian Media, Teknik & Skema Warna',
          hasilPembelajaran: 'Mendokumentasikan eksperimentasi bahan serta alasan pemilihan teknik akhir.',
          selesai: false,
        },
        {
          id: 's32b',
          kod: '3.2.2',
          tajuk: 'Pelaksanaan Karya Akhir (2D / 3D)',
          hasilPembelajaran: 'Menghasilkan karya asli yang utuh dari segi struktur, estetika, kreativiti dan makna.',
          selesai: false,
        },
        {
          id: 's32c',
          kod: '3.2.3',
          tajuk: 'Kemasan & Keselamatan Karya',
          hasilPembelajaran: 'Menyempurnakan pembingkaian, tapak arca (pedestal) atau persembahan prototaip.',
          selesai: false,
        },
      ],
    },
    {
      kod: '3.3',
      kertas: '970/3',
      penggal: 3,
      tajuk: 'Dokumentasi, Pameran & Pentaksiran / Moderasi',
      jamCadangan: 14,
      ringkasan: 'Penulisan pernyataan karya, peragaan galeri, sesi pembentangan dan pengesahan skor PBS.',
      turutan: 11,
      catatan: 'Simpan bukti karya & portfolio sehingga tarikh pelupusan MPM.',
      tahunAkademik: year,
      subtopik: [
        {
          id: 's33a',
          kod: '3.3.1',
          tajuk: 'Portfolio & Pernyataan Karya',
          hasilPembelajaran: 'Menyusun folio lengkap, kapsyen karya dan penulisan refleksi penghasilan.',
          selesai: false,
        },
        {
          id: 's33b',
          kod: '3.3.2',
          tajuk: 'Peragaan, Pembentangan & Moderasi',
          hasilPembelajaran: 'Mempamerkan karya secara profesional serta menghujah konsep semasa sesi penilaian.',
          selesai: false,
        },
      ],
    },
  ];
}

export type CartaDraft = Omit<
  CartaNodeRecord,
  'id' | 'schoolCode' | 'isSample' | 'createdBy' | 'createdByName' | 'createdAt' | 'updatedAt'
>;

export function buildCartaTemplate(year: number): CartaDraft[] {
  return [
    {
      nama: 'Pengetua SMK Salaping',
      jawatan: 'Penaung / Pengetua',
      gredJawatan: 'DG54 / DG52',
      unitPortfolio: 'Pengurusan Tertinggi Sekolah',
      peringkat: 1,
      turutan: 1,
      emel: '',
      noTelefon: '',
      bidangTugas: 'Memberi kelulusan dasar, peruntukan PCG dan pengesahan pelan strategik Unit Seni Visual PTE.',
      fotoUrl: '',
      tahunAkademik: year,
    },
    {
      nama: 'Penolong Kanan Tingkatan 6',
      jawatan: 'Penasihat / PK Tingkatan 6',
      gredJawatan: 'DG52 / DG48',
      unitPortfolio: 'Pusat Tingkatan Enam (PTE)',
      peringkat: 2,
      turutan: 1,
      emel: '',
      noTelefon: '',
      bidangTugas: 'Menyelaras pengurusan kurikulum STPM, jadual waktu, pencerapan PdP dan pemantauan PBS 970/3.',
      fotoUrl: '',
      tahunAkademik: year,
    },
    {
      nama: 'Ketua Unit Seni Visual',
      jawatan: 'Ketua Unit / Ketua Panitia',
      gredJawatan: 'DG48 / DG44',
      unitPortfolio: 'Unit Seni Visual STPM (970)',
      peringkat: 3,
      turutan: 1,
      emel: 'frachel16x@gmail.com',
      noTelefon: '',
      bidangTugas: 'Memimpin perancangan takwim, RPT, analisis peperiksaan 970, belanjawan PCG serta dialog prestasi unit.',
      fotoUrl: '',
      tahunAkademik: year,
    },
    {
      nama: 'Setiausaha Unit',
      jawatan: 'Setiausaha Unit Seni Visual',
      gredJawatan: 'DG44',
      unitPortfolio: 'Dokumentasi & Fail Unit',
      peringkat: 4,
      turutan: 1,
      emel: '',
      noTelefon: '',
      bidangTugas: 'Mencatat minit mesyuarat, mengurus fail rasmi unit, surat-menyurat dan laporan aktiviti tahunan.',
      fotoUrl: '',
      tahunAkademik: year,
    },
    {
      nama: 'Penyelaras PBS 970/3',
      jawatan: 'Penyelaras Kerja Kursus (PBS)',
      gredJawatan: 'DG44',
      unitPortfolio: 'Pentaksiran 970/3 MPM',
      peringkat: 4,
      turutan: 2,
      emel: '',
      noTelefon: '',
      bidangTugas: 'Mengurus jadual kerja kursus 970/3, semakan portfolio, moderasi markah dan pameran karya calon.',
      fotoUrl: '',
      tahunAkademik: year,
    },
    {
      nama: 'Penyelaras Studio & Aset',
      jawatan: 'Penyelaras Studio Seni & PCG',
      gredJawatan: 'DG44 / DG41',
      unitPortfolio: 'Studio, Bahan Amali & Keselamatan',
      peringkat: 4,
      turutan: 3,
      emel: '',
      noTelefon: '',
      bidangTugas: 'Menyelia inventori bahan seni, rekod pinjaman peralatan, keceriaan dan keselamatan studio seni.',
      fotoUrl: '',
      tahunAkademik: year,
    },
    {
      nama: 'Guru Akademik T6 (970/1 & 970/2)',
      jawatan: 'Guru Akademik Tingkatan 6',
      gredJawatan: 'DG44 / DG41',
      unitPortfolio: 'PdP & Intervensi Peperiksaan',
      peringkat: 5,
      turutan: 1,
      emel: '',
      noTelefon: '',
      bidangTugas: 'Melaksanakan PdP Penggal 1–3, penggubalan soalan dalaman dan bimbingan intervensi calon ulangan.',
      fotoUrl: '',
      tahunAkademik: year,
    },
  ];
}

export type StrategikDraft = Omit<
  StrategikRecord,
  'id' | 'schoolCode' | 'isSample' | 'createdBy' | 'createdByName' | 'createdAt' | 'updatedAt'
>;

export function buildStrategikTemplate(year: number): StrategikDraft[] {
  const span = `${year}–${year + 2}`;
  return [
    {
      kod: 'ST-01',
      tempohPelan: span,
      teras: 'Kurikulum & Peperiksaan',
      isuStrategik: 'Penguasaan esei kritikan & penggunaan istilah formalistik kertas 970/1 masih belum konsisten dalam kalangan calon sederhana.',
      matlamat: 'Meningkatkan pencapaian kualiti dan kuantiti GPMP STPM Seni Visual (970) mengatasi purata negeri.',
      objektif: 'Meningkatkan GPMP keseluruhan daripada 2.48 kepada 2.95 dalam tempoh 3 tahun.',
      kpi: 'Purata GPMP STPM 970',
      tov: '2.48',
      etr1: '2.70',
      etr2: '2.82',
      etr3: '2.95',
      semasa: '2.65',
      peratusCapai: 62,
      status: 'Di Landasan',
      programTaktikal: 'Bengkel Teknik Menjawab 4 Langkah Kritikan Feldman & Modul Esei Berfokus 970/1',
      kumpulanSasaran: 'Semua calon 6 Seni 1 & 6 Seni 2 (P1 & calon ulangan)',
      tempohLaksana: 'Februari – April',
      kosSumber: 'RM 400 · Peruntukan PCG T6',
      pelanKontingensi: 'Sesi bimbingan kumpulan kecil (3–5 calon) dan bank contoh esei cemerlang digital.',
      penyelaras: 'Ketua Unit Seni Visual',
      turutan: 1,
      tahunAkademik: year,
    },
    {
      kod: 'ST-02',
      tempohPelan: span,
      teras: 'Kurikulum & Peperiksaan',
      isuStrategik: 'Sebahagian calon menghadapi kekangan pengurusan masa dan ketepatan kadar banding dalam ujian amali lukisan 3 jam (970/2).',
      matlamat: 'Mencapai 100% lulus penuh (gred C / NGMP 2.00 ke atas) bagi kertas 970/2.',
      objektif: 'Meningkatkan peratus lulus penuh 970/2 daripada 82% kepada 100%.',
      kpi: '% Lulus Penuh (≥ C) 970/2',
      tov: '82%',
      etr1: '90%',
      etr2: '95%',
      etr3: '100%',
      semasa: '88%',
      peratusCapai: 68,
      status: 'Di Landasan',
      programTaktikal: 'Klinik Amali Lukisan Alam Benda & Simulasi Berjadual 3 Jam (970/2)',
      kumpulanSasaran: 'Semua calon Penggal 2',
      tempohLaksana: 'Jun – Ogos',
      kosSumber: 'RM 600 · PCG Bahan Seni',
      pelanKontingensi: 'Latihan lakaran pantas 20 minit setiap minggu dan kritik karya rakan sebaya.',
      penyelaras: 'Guru Akademik 970/2',
      turutan: 2,
      tahunAkademik: year,
    },
    {
      kod: 'ST-03',
      tempohPelan: span,
      teras: 'PBS 970/3 & Studio',
      isuStrategik: 'Dokumentasi folio dan eksplorasi media awal PBS 970/3 sering tertangguh hingga minggu akhir penggal.',
      matlamat: 'Memastikan semua calon menyiapkan portfolio dan karya PBS 970/3 berkualiti tinggi mengikut jadual MPM.',
      objektif: 'Meningkatkan peratus calon memperoleh skor cemerlang (≥ 75%) bagi PBS 970/3 kepada 55%.',
      kpi: '% Calon Skor ≥ 75% PBS 970/3',
      tov: '32%',
      etr1: '40%',
      etr2: '48%',
      etr3: '55%',
      semasa: '38%',
      peratusCapai: 50,
      status: 'Perlu Perhatian',
      programTaktikal: 'Semakan Berfasa PBS (25% / 50% / 75% / 100%) & Klinik Studio Terbuka',
      kumpulanSasaran: 'Semua calon Penggal 3',
      tempohLaksana: 'Jun – November',
      kosSumber: 'RM 850 · PCG Peralatan & Kanvas',
      pelanKontingensi: 'Log konsultasi wajib mingguan dan intervensi khas bersama ibu bapa/penjaga.',
      penyelaras: 'Penyelaras PBS 970/3',
      turutan: 3,
      tahunAkademik: year,
    },
    {
      kod: 'ST-04',
      tempohPelan: span,
      teras: 'Kemenjadian & Pameran',
      isuStrategik: 'Pendedahan calon kepada pameran awam dan apresiasi warisan seni tempatan Sabah masih terhad.',
      matlamat: 'Melahirkan calon Seni Visual yang yakin berkomunikasi serta menghargai identiti budaya Kota Marudu.',
      objektif: 'Menganjurkan sekurang-kurangnya 1 pameran galeri tahunan dan 1 lawatan/kolaborasi seni komuniti.',
      kpi: 'Bilangan Pameran / Showcase Tahunan',
      tov: '1 program',
      etr1: '2 program',
      etr2: '2 program',
      etr3: '3 program',
      semasa: '1 program',
      peratusCapai: 55,
      status: 'Di Landasan',
      programTaktikal: 'Pameran Karya STPM "Warisan & Aspirasi" PTE SMK Salaping',
      kumpulanSasaran: 'Semua calon STPM & komuniti sekolah',
      tempohLaksana: 'November',
      kosSumber: 'RM 950 · PCG & Sumbangan PIBG',
      pelanKontingensi: 'Pameran galeri digital sekolah sekiranya kekangan ruang fizikal atau cuaca.',
      penyelaras: 'Ketua Unit & MPP T6',
      turutan: 4,
      tahunAkademik: year,
    },
    {
      kod: 'ST-05',
      tempohPelan: span,
      teras: 'Kompetensi Guru',
      isuStrategik: 'Keperluan penyelarasan rubrik pemarkahan esei dan moderasi karya PBS selaras piawaian terkini MPM.',
      matlamat: 'Memperkasa profesionalisme guru akademik melalui PLC berfokus dan jaringan PTE daerah.',
      objektif: 'Melaksanakan sekurang-kurangnya 3 sesi PLC / moderasi dalaman setiap tahun akademik.',
      kpi: 'Bilangan Sesi PLC & Moderasi Dalaman',
      tov: '1 sesi',
      etr1: '3 sesi',
      etr2: '4 sesi',
      etr3: '4 sesi',
      semasa: '2 sesi',
      peratusCapai: 75,
      status: 'Capai',
      programTaktikal: 'PLC Penyelarasan Skema 970/1–970/3 & Perkongsian Amalan Terbaik Daerah Kota Marudu',
      kumpulanSasaran: 'Semua Guru Akademik Seni Visual T6',
      tempohLaksana: 'Sepanjang Tahun',
      kosSumber: 'Tiada kos / Dalaman',
      pelanKontingensi: 'Sesi PLC dalam talian bersama guru PTE sekolah berhampiran.',
      penyelaras: 'Ketua Unit Seni Visual',
      turutan: 5,
      tahunAkademik: year,
    },
  ];
}

export type SwotDraft = Omit<
  SwotRecord,
  'id' | 'schoolCode' | 'isSample' | 'createdBy' | 'createdByName' | 'createdAt' | 'updatedAt'
>;

export function buildSwotTemplate(year: number): SwotDraft[] {
  return [
    {
      kuadran: 'S',
      kod: 'S1',
      pernyataan: 'Guru akademik berpengalaman, beropsyen Seni Visual dan komited membimbing calon secara individu.',
      impak: 'Tinggi',
      turutan: 1,
      tahunAkademik: year,
    },
    {
      kuadran: 'S',
      kod: 'S2',
      pernyataan: 'Sumber inspirasi warisan budaya tempatan (etnik Rungus, Kadazandusun & alam semula jadi Kota Marudu) yang kaya untuk PBS 970/3.',
      impak: 'Tinggi',
      turutan: 2,
      tahunAkademik: year,
    },
    {
      kuadran: 'S',
      kod: 'S3',
      pernyataan: 'Sokongan padu pihak pentadbir PTE terhadap pelaksanaan pameran dan perolehan bahan PCG.',
      impak: 'Sederhana',
      turutan: 3,
      tahunAkademik: year,
    },
    {
      kuadran: 'W',
      kod: 'W1',
      pernyataan: 'Sebahagian calon baharu Penggal 1 tidak mengambil PSV di peringkat SPM dan memerlukan bimbingan asas intensif.',
      impak: 'Tinggi',
      turutan: 1,
      tahunAkademik: year,
    },
    {
      kuadran: 'W',
      kod: 'W2',
      pernyataan: 'Penguasaan kosa kata akademik dan teknik penulisan esei kritikan seni 970/1 masih sederhana.',
      impak: 'Tinggi',
      turutan: 2,
      tahunAkademik: year,
    },
    {
      kuadran: 'W',
      kod: 'W3',
      pernyataan: 'Ruang simpanan karya 3D / arca PBS bersaiz besar di studio seni agak terhad.',
      impak: 'Sederhana',
      turutan: 3,
      tahunAkademik: year,
    },
    {
      kuadran: 'O',
      kod: 'O1',
      pernyataan: 'Kerjasama PLC dan bengkel teknik menjawab bersama rangkaian PTE daerah Kota Marudu & Kudat.',
      impak: 'Tinggi',
      turutan: 1,
      tahunAkademik: year,
    },
    {
      kuadran: 'O',
      kod: 'O2',
      pernyataan: 'Akses sumber rujukan digital (Balai Seni Negara, Balai Seni Lukis Sabah & arkib pameran dalam talian).',
      impak: 'Sederhana',
      turutan: 2,
      tahunAkademik: year,
    },
    {
      kuadran: 'T',
      kod: 'T1',
      pernyataan: 'Kenaikan kos bahan seni berkualiti (kanvas, cat akrilik, kertas katrij) di pasaran luar bandar.',
      impak: 'Tinggi',
      turutan: 1,
      tahunAkademik: year,
    },
    {
      kuadran: 'T',
      kod: 'T2',
      pernyataan: 'Kekangan kehadiran sebahagian calon luar bandar ketika musim hujan atau pengangkutan terhad.',
      impak: 'Sederhana',
      turutan: 2,
      tahunAkademik: year,
    },
  ];
}
