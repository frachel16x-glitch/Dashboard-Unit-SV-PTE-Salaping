-- ============================================================================
-- Skema Pangkalan Data & Polisi Keselamatan (RLS) Supabase (PostgreSQL)
-- Sistem: Pengurusan Unit Seni Visual (STPM 970 · Tingkatan 6) — PTE SMK Salaping, Kota Marudu
--
-- Cara pasang baharu:
-- 1. Buka Supabase Dashboard -> SQL Editor -> New Query
-- 2. Tampal keseluruhan fail ini dan klik "Run"
-- 3. Log masuk E-mel & Kata Laluan aktif secara lalai untuk mana-mana e-mel sah
--    (Pilihan: matikan "Confirm email" di Authentication -> Providers -> Email untuk daftar & masuk segera)
-- 4. Tambah VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY (Publishable/Anon key) pada Secrets / Env Vars
-- ============================================================================

-- 1. Jadual Profil Pengguna & Peranan RBAC
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 120),
  email text NOT NULL UNIQUE CHECK (char_length(email) BETWEEN 3 AND 200),
  photo_url text NOT NULL DEFAULT '' CHECK (
    photo_url = '' OR (char_length(photo_url) <= 500 AND photo_url ~* '^https?://')
  ),
  role text NOT NULL DEFAULT 'lihat' CHECK (role IN ('admin', 'guru', 'lihat')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Jadual Pelajar / Calon STPM Seni Visual 970 (nama jadual kekal 'murid'; tiada No. IC disimpan)
CREATE TABLE IF NOT EXISTS public.murid (
  id text PRIMARY KEY CHECK (char_length(id) BETWEEN 1 AND 128 AND id ~ '^[a-zA-Z0-9_\-]+$'),
  nama text NOT NULL CHECK (char_length(nama) BETWEEN 2 AND 150),
  penggal integer NOT NULL DEFAULT 1 CHECK (penggal BETWEEN 1 AND 3),
  kelas text NOT NULL CHECK (char_length(kelas) BETWEEN 1 AND 60),
  jantina text NOT NULL CHECK (jantina IN ('Lelaki', 'Perempuan')),
  status text NOT NULL DEFAULT 'Aktif' CHECK (status IN ('Aktif', 'Calon Ulangan', 'Berpindah')),
  markah_p1 numeric(5, 1) CHECK (markah_p1 IS NULL OR (markah_p1 >= 0 AND markah_p1 <= 100)),
  markah_p2 numeric(5, 1) CHECK (markah_p2 IS NULL OR (markah_p2 >= 0 AND markah_p2 <= 100)),
  markah_p3 numeric(5, 1) CHECK (markah_p3 IS NULL OR (markah_p3 >= 0 AND markah_p3 <= 100)),
  gred_stpm text NOT NULL DEFAULT 'TH' CHECK (
    gred_stpm IN ('A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F', 'TH')
  ),
  ngmp numeric(3, 2) NOT NULL DEFAULT 0.00 CHECK (ngmp >= 0 AND ngmp <= 4.00),
  status_pbs text NOT NULL DEFAULT 'Belum Mula' CHECK (
    status_pbs IN ('Belum Mula', 'Dalam Proses', 'Selesai', 'Disahkan')
  ),
  catatan text NOT NULL DEFAULT '' CHECK (char_length(catatan) <= 500),
  tahun_akademik integer NOT NULL CHECK (tahun_akademik BETWEEN 2020 AND 2035),
  school_code text NOT NULL DEFAULT 'SMK_SALAPING' CHECK (school_code = 'SMK_SALAPING'),
  is_sample boolean NOT NULL DEFAULT false,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_by_name text NOT NULL CHECK (char_length(created_by_name) BETWEEN 1 AND 120),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Jadual Direktori Guru
CREATE TABLE IF NOT EXISTS public.guru (
  id text PRIMARY KEY CHECK (char_length(id) BETWEEN 1 AND 128 AND id ~ '^[a-zA-Z0-9_\-]+$'),
  nama text NOT NULL CHECK (char_length(nama) BETWEEN 2 AND 150),
  jawatan text NOT NULL CHECK (char_length(jawatan) BETWEEN 2 AND 100),
  kelas_diajar text NOT NULL CHECK (char_length(kelas_diajar) BETWEEN 1 AND 200),
  opsyen text NOT NULL CHECK (char_length(opsyen) BETWEEN 2 AND 120),
  no_telefon text NOT NULL DEFAULT '' CHECK (char_length(no_telefon) <= 30),
  emel text NOT NULL CHECK (char_length(emel) BETWEEN 3 AND 150),
  tahun_akademik integer NOT NULL CHECK (tahun_akademik BETWEEN 2020 AND 2035),
  school_code text NOT NULL DEFAULT 'SMK_SALAPING' CHECK (school_code = 'SMK_SALAPING'),
  is_sample boolean NOT NULL DEFAULT false,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_by_name text NOT NULL CHECK (char_length(created_by_name) BETWEEN 1 AND 120),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Jadual Program & Takwim Penggal STPM
CREATE TABLE IF NOT EXISTS public.program (
  id text PRIMARY KEY CHECK (char_length(id) BETWEEN 1 AND 128 AND id ~ '^[a-zA-Z0-9_\-]+$'),
  nama text NOT NULL CHECK (char_length(nama) BETWEEN 2 AND 200),
  penggal text NOT NULL DEFAULT 'Sepanjang Tahun' CHECK (
    penggal IN ('Penggal 1', 'Penggal 2', 'Penggal 3', 'Sepanjang Tahun')
  ),
  tarikh_mula text NOT NULL CHECK (tarikh_mula ~ '^\d{4}-\d{2}-\d{2}$'),
  tarikh_tamat text NOT NULL CHECK (tarikh_tamat ~ '^\d{4}-\d{2}-\d{2}$'),
  tempat text NOT NULL CHECK (char_length(tempat) BETWEEN 1 AND 150),
  penganjur text NOT NULL CHECK (char_length(penganjur) BETWEEN 1 AND 150),
  bajet numeric(12, 2) NOT NULL DEFAULT 0 CHECK (bajet >= 0),
  perbelanjaan_sebenar numeric(12, 2) NOT NULL DEFAULT 0 CHECK (perbelanjaan_sebenar >= 0),
  status text NOT NULL CHECK (status IN ('Dirancang', 'Sedang berjalan', 'Selesai', 'Ditunda')),
  guru_bertanggungjawab text NOT NULL CHECK (char_length(guru_bertanggungjawab) BETWEEN 2 AND 150),
  kertas_kerja_url text NOT NULL DEFAULT '' CHECK (
    kertas_kerja_url = '' OR (char_length(kertas_kerja_url) <= 500 AND kertas_kerja_url ~* '^https?://')
  ),
  tahun_akademik integer NOT NULL CHECK (tahun_akademik BETWEEN 2020 AND 2035),
  school_code text NOT NULL DEFAULT 'SMK_SALAPING' CHECK (school_code = 'SMK_SALAPING'),
  is_sample boolean NOT NULL DEFAULT false,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_by_name text NOT NULL CHECK (char_length(created_by_name) BETWEEN 1 AND 120),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Jadual Kewangan (Terimaan & Belanja PCG Tingkatan 6)
CREATE TABLE IF NOT EXISTS public.kewangan (
  id text PRIMARY KEY CHECK (char_length(id) BETWEEN 1 AND 128 AND id ~ '^[a-zA-Z0-9_\-]+$'),
  tarikh text NOT NULL CHECK (tarikh ~ '^\d{4}-\d{2}-\d{2}$'),
  penggal text NOT NULL DEFAULT 'Sepanjang Tahun' CHECK (
    penggal IN ('Penggal 1', 'Penggal 2', 'Penggal 3', 'Sepanjang Tahun')
  ),
  butiran text NOT NULL CHECK (char_length(butiran) BETWEEN 2 AND 250),
  jenis text NOT NULL CHECK (jenis IN ('Terimaan', 'Belanja')),
  kategori text NOT NULL CHECK (kategori IN ('Bahan seni', 'Program', 'Peralatan', 'Lain-lain')),
  amaun numeric(12, 2) NOT NULL DEFAULT 0 CHECK (amaun >= 0),
  no_resit text NOT NULL DEFAULT '' CHECK (char_length(no_resit) <= 60),
  tahun_akademik integer NOT NULL CHECK (tahun_akademik BETWEEN 2020 AND 2035),
  school_code text NOT NULL DEFAULT 'SMK_SALAPING' CHECK (school_code = 'SMK_SALAPING'),
  is_sample boolean NOT NULL DEFAULT false,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_by_name text NOT NULL CHECK (char_length(created_by_name) BETWEEN 1 AND 120),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Jadual Log Audit Aktiviti (Baca & Tambah Sahaja; Tiada Suntingan)
CREATE TABLE IF NOT EXISTS public.aktiviti_log (
  id text PRIMARY KEY CHECK (char_length(id) BETWEEN 1 AND 128 AND id ~ '^[a-zA-Z0-9_\-]+$'),
  tindakan text NOT NULL CHECK (
    tindakan IN ('Tambah', 'Sunting', 'Padam', 'Import', 'Sandaran', 'Data Contoh')
  ),
  modul text NOT NULL CHECK (char_length(modul) BETWEEN 1 AND 60),
  butiran text NOT NULL CHECK (char_length(butiran) BETWEEN 1 AND 300),
  school_code text NOT NULL DEFAULT 'SMK_SALAPING' CHECK (school_code = 'SMK_SALAPING'),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  user_name text NOT NULL CHECK (char_length(user_name) BETWEEN 1 AND 120),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 7. Jadual Rekod Pengurusan Unit (Takwim, RPT, Sukatan Pelajaran, Carta Organisasi, Pelan Strategik & SWOT)
CREATE TABLE IF NOT EXISTS public.rekod_pengurusan (
  id text PRIMARY KEY CHECK (char_length(id) BETWEEN 1 AND 128 AND id ~ '^[a-zA-Z0-9_\-]+$'),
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

-- Indeks prestasi untuk tapisan sekolah, tahun akademik dan penggal STPM
CREATE INDEX IF NOT EXISTS idx_murid_school_year ON public.murid (school_code, tahun_akademik);
CREATE INDEX IF NOT EXISTS idx_murid_school_year_penggal ON public.murid (school_code, tahun_akademik, penggal);
CREATE INDEX IF NOT EXISTS idx_guru_school_year ON public.guru (school_code, tahun_akademik);
CREATE INDEX IF NOT EXISTS idx_program_school_year ON public.program (school_code, tahun_akademik);
CREATE INDEX IF NOT EXISTS idx_kewangan_school_year ON public.kewangan (school_code, tahun_akademik);
CREATE INDEX IF NOT EXISTS idx_aktiviti_log_school_created ON public.aktiviti_log (school_code, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rekod_pengurusan_school_jenis ON public.rekod_pengurusan (school_code, jenis, tahun_akademik, turutan);

-- ============================================================================
-- Fungsi Pembantu Keselamatan (Mana-mana E-mel Sah + Admin Utama Pemilik)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_valid_email(input_email text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT input_email IS NOT NULL
    AND char_length(trim(input_email)) BETWEEN 5 AND 200
    AND lower(trim(input_email)) ~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$';
$$;

CREATE OR REPLACE FUNCTION public.is_bootstrapped_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND lower(trim(COALESCE(auth.jwt() ->> 'email', ''))) = 'frachel16x@gmail.com';
$$;

CREATE OR REPLACE FUNCTION public.is_authorized_account()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND public.is_valid_email(auth.jwt() ->> 'email');
$$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.role
  FROM public.profiles p
  WHERE p.id = auth.uid()
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_authorized_account()
    AND (public.is_bootstrapped_admin() OR public.current_user_role() = 'admin');
$$;

CREATE OR REPLACE FUNCTION public.is_guru()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_authorized_account()
    AND public.current_user_role() = 'guru';
$$;

CREATE OR REPLACE FUNCTION public.is_panitia_member()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_authorized_account()
    AND (
      public.is_bootstrapped_admin()
      OR public.current_user_role() IN ('admin', 'guru', 'lihat')
    );
$$;

-- ============================================================================
-- Pencetus (Triggers): updated_at automatik, lindungi medan audit & profil auto
-- ============================================================================

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- Lindungi medan audit supaya tidak boleh diubah suai semasa UPDATE oleh bukan admin
CREATE OR REPLACE FUNCTION public.protect_audit_columns()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.id := OLD.id;
  NEW.school_code := OLD.school_code;
  NEW.created_by := OLD.created_by;
  NEW.created_by_name := OLD.created_by_name;
  NEW.created_at := OLD.created_at;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- Lindungi kolum peranan (role) dan emel pada jadual profiles daripada manipulasi sendiri
CREATE OR REPLACE FUNCTION public.protect_profile_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.id := OLD.id;
  NEW.created_at := OLD.created_at;
  NEW.updated_at := now();

  IF NOT public.is_admin() THEN
    NEW.role := OLD.role;
    NEW.email := OLD.email;
  ELSIF OLD.id = auth.uid() AND NEW.role <> 'admin' THEN
    RAISE EXCEPTION 'Admin tidak boleh menurunkan peranan akaun sendiri.';
  END IF;

  RETURN NEW;
END;
$$;

-- Cipta profil secara automatik apabila mana-mana akaun e-mel sah mendaftar
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_email text;
  v_name text;
  v_avatar text;
  v_role text;
BEGIN
  v_email := lower(trim(COALESCE(NEW.email, '')));

  IF NOT public.is_valid_email(v_email) THEN
    RETURN NEW;
  END IF;

  v_name := left(
    COALESCE(
      NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
      NULLIF(trim(NEW.raw_user_meta_data ->> 'name'), ''),
      v_email
    ),
    120
  );

  v_avatar := COALESCE(NEW.raw_user_meta_data ->> 'avatar_url', NEW.raw_user_meta_data ->> 'picture', '');
  IF v_avatar !~* '^https?://' OR char_length(v_avatar) > 500 THEN
    v_avatar := '';
  END IF;

  v_role := CASE WHEN v_email = 'frachel16x@gmail.com' THEN 'admin' ELSE 'lihat' END;

  INSERT INTO public.profiles (id, display_name, email, photo_url, role)
  VALUES (NEW.id, v_name, v_email, v_avatar, v_role)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

DROP TRIGGER IF EXISTS trg_profiles_protect ON public.profiles;
CREATE TRIGGER trg_profiles_protect
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_columns();

DROP TRIGGER IF EXISTS trg_murid_audit ON public.murid;
CREATE TRIGGER trg_murid_audit
  BEFORE UPDATE ON public.murid
  FOR EACH ROW EXECUTE FUNCTION public.protect_audit_columns();

DROP TRIGGER IF EXISTS trg_guru_audit ON public.guru;
CREATE TRIGGER trg_guru_audit
  BEFORE UPDATE ON public.guru
  FOR EACH ROW EXECUTE FUNCTION public.protect_audit_columns();

DROP TRIGGER IF EXISTS trg_program_audit ON public.program;
CREATE TRIGGER trg_program_audit
  BEFORE UPDATE ON public.program
  FOR EACH ROW EXECUTE FUNCTION public.protect_audit_columns();

DROP TRIGGER IF EXISTS trg_kewangan_audit ON public.kewangan;
CREATE TRIGGER trg_kewangan_audit
  BEFORE UPDATE ON public.kewangan
  FOR EACH ROW EXECUTE FUNCTION public.protect_audit_columns();

DROP TRIGGER IF EXISTS trg_rekod_pengurusan_audit ON public.rekod_pengurusan;
CREATE TRIGGER trg_rekod_pengurusan_audit
  BEFORE UPDATE ON public.rekod_pengurusan
  FOR EACH ROW EXECUTE FUNCTION public.protect_audit_columns();

-- ============================================================================
-- Aktifkan Row Level Security (RLS) — Sekat Semua Secara Lalai
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.murid ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guru ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.program ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kewangan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aktiviti_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rekod_pengurusan ENABLE ROW LEVEL SECURITY;

-- Polisi: profiles
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (
    public.is_authorized_account()
    AND (id = auth.uid() OR public.is_admin())
  );

DROP POLICY IF EXISTS profiles_insert ON public.profiles;
CREATE POLICY profiles_insert ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_authorized_account()
    AND id = auth.uid()
    AND lower(trim(email)) = lower(trim(COALESCE(auth.jwt() ->> 'email', '')))
    AND (
      (public.is_bootstrapped_admin() AND role = 'admin')
      OR (public.is_valid_email(email) AND role = 'lihat')
    )
  );

DROP POLICY IF EXISTS profiles_update ON public.profiles;
CREATE POLICY profiles_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (
    public.is_authorized_account()
    AND (id = auth.uid() OR public.is_admin())
  )
  WITH CHECK (
    public.is_authorized_account()
    AND (
      public.is_admin()
      OR (id = auth.uid() AND role = public.current_user_role())
    )
  );

DROP POLICY IF EXISTS profiles_delete ON public.profiles;
CREATE POLICY profiles_delete ON public.profiles
  FOR DELETE TO authenticated
  USING (public.is_admin() AND id <> auth.uid());

-- Polisi: murid
DROP POLICY IF EXISTS murid_select ON public.murid;
CREATE POLICY murid_select ON public.murid
  FOR SELECT TO authenticated
  USING (school_code = 'SMK_SALAPING' AND public.is_panitia_member());

DROP POLICY IF EXISTS murid_insert ON public.murid;
CREATE POLICY murid_insert ON public.murid
  FOR INSERT TO authenticated
  WITH CHECK (
    school_code = 'SMK_SALAPING'
    AND created_by = auth.uid()
    AND (public.is_admin() OR public.is_guru())
  );

DROP POLICY IF EXISTS murid_update ON public.murid;
CREATE POLICY murid_update ON public.murid
  FOR UPDATE TO authenticated
  USING (
    school_code = 'SMK_SALAPING'
    AND (public.is_admin() OR (public.is_guru() AND created_by = auth.uid()))
  )
  WITH CHECK (
    school_code = 'SMK_SALAPING'
    AND (public.is_admin() OR (public.is_guru() AND created_by = auth.uid()))
  );

DROP POLICY IF EXISTS murid_delete ON public.murid;
CREATE POLICY murid_delete ON public.murid
  FOR DELETE TO authenticated
  USING (
    school_code = 'SMK_SALAPING'
    AND (public.is_admin() OR (public.is_guru() AND created_by = auth.uid()))
  );

-- Polisi: guru
DROP POLICY IF EXISTS guru_select ON public.guru;
CREATE POLICY guru_select ON public.guru
  FOR SELECT TO authenticated
  USING (school_code = 'SMK_SALAPING' AND public.is_panitia_member());

DROP POLICY IF EXISTS guru_insert ON public.guru;
CREATE POLICY guru_insert ON public.guru
  FOR INSERT TO authenticated
  WITH CHECK (
    school_code = 'SMK_SALAPING'
    AND created_by = auth.uid()
    AND (public.is_admin() OR public.is_guru())
  );

DROP POLICY IF EXISTS guru_update ON public.guru;
CREATE POLICY guru_update ON public.guru
  FOR UPDATE TO authenticated
  USING (
    school_code = 'SMK_SALAPING'
    AND (public.is_admin() OR (public.is_guru() AND created_by = auth.uid()))
  )
  WITH CHECK (
    school_code = 'SMK_SALAPING'
    AND (public.is_admin() OR (public.is_guru() AND created_by = auth.uid()))
  );

DROP POLICY IF EXISTS guru_delete ON public.guru;
CREATE POLICY guru_delete ON public.guru
  FOR DELETE TO authenticated
  USING (
    school_code = 'SMK_SALAPING'
    AND (public.is_admin() OR (public.is_guru() AND created_by = auth.uid()))
  );

-- Polisi: program (Guru tidak boleh sunting program yang sudah berstatus 'Selesai')
DROP POLICY IF EXISTS program_select ON public.program;
CREATE POLICY program_select ON public.program
  FOR SELECT TO authenticated
  USING (school_code = 'SMK_SALAPING' AND public.is_panitia_member());

DROP POLICY IF EXISTS program_insert ON public.program;
CREATE POLICY program_insert ON public.program
  FOR INSERT TO authenticated
  WITH CHECK (
    school_code = 'SMK_SALAPING'
    AND created_by = auth.uid()
    AND (public.is_admin() OR public.is_guru())
  );

DROP POLICY IF EXISTS program_update ON public.program;
CREATE POLICY program_update ON public.program
  FOR UPDATE TO authenticated
  USING (
    school_code = 'SMK_SALAPING'
    AND (
      public.is_admin()
      OR (public.is_guru() AND created_by = auth.uid() AND status <> 'Selesai')
    )
  )
  WITH CHECK (
    school_code = 'SMK_SALAPING'
    AND (public.is_admin() OR (public.is_guru() AND created_by = auth.uid()))
  );

DROP POLICY IF EXISTS program_delete ON public.program;
CREATE POLICY program_delete ON public.program
  FOR DELETE TO authenticated
  USING (
    school_code = 'SMK_SALAPING'
    AND (public.is_admin() OR (public.is_guru() AND created_by = auth.uid()))
  );

-- Polisi: kewangan
DROP POLICY IF EXISTS kewangan_select ON public.kewangan;
CREATE POLICY kewangan_select ON public.kewangan
  FOR SELECT TO authenticated
  USING (school_code = 'SMK_SALAPING' AND public.is_panitia_member());

DROP POLICY IF EXISTS kewangan_insert ON public.kewangan;
CREATE POLICY kewangan_insert ON public.kewangan
  FOR INSERT TO authenticated
  WITH CHECK (
    school_code = 'SMK_SALAPING'
    AND created_by = auth.uid()
    AND (public.is_admin() OR public.is_guru())
  );

DROP POLICY IF EXISTS kewangan_update ON public.kewangan;
CREATE POLICY kewangan_update ON public.kewangan
  FOR UPDATE TO authenticated
  USING (
    school_code = 'SMK_SALAPING'
    AND (public.is_admin() OR (public.is_guru() AND created_by = auth.uid()))
  )
  WITH CHECK (
    school_code = 'SMK_SALAPING'
    AND (public.is_admin() OR (public.is_guru() AND created_by = auth.uid()))
  );

DROP POLICY IF EXISTS kewangan_delete ON public.kewangan;
CREATE POLICY kewangan_delete ON public.kewangan
  FOR DELETE TO authenticated
  USING (
    school_code = 'SMK_SALAPING'
    AND (public.is_admin() OR (public.is_guru() AND created_by = auth.uid()))
  );

-- Polisi: aktiviti_log (Tiada polisi UPDATE supaya log audit kekal utuh)
DROP POLICY IF EXISTS aktiviti_log_select ON public.aktiviti_log;
CREATE POLICY aktiviti_log_select ON public.aktiviti_log
  FOR SELECT TO authenticated
  USING (school_code = 'SMK_SALAPING' AND public.is_panitia_member());

DROP POLICY IF EXISTS aktiviti_log_insert ON public.aktiviti_log;
CREATE POLICY aktiviti_log_insert ON public.aktiviti_log
  FOR INSERT TO authenticated
  WITH CHECK (
    school_code = 'SMK_SALAPING'
    AND user_id = auth.uid()
    AND (public.is_admin() OR public.is_guru())
  );

DROP POLICY IF EXISTS aktiviti_log_delete ON public.aktiviti_log;
CREATE POLICY aktiviti_log_delete ON public.aktiviti_log
  FOR DELETE TO authenticated
  USING (school_code = 'SMK_SALAPING' AND public.is_admin());

-- Polisi: rekod_pengurusan (Takwim, RPT, Sukatan, Carta Organisasi, Pelan Strategik & SWOT)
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

-- ============================================================================
-- Kebenaran Peringkat Peranan PostgreSQL (GRANT minimum; sekat anon sepenuhnya)
-- ============================================================================
GRANT USAGE ON SCHEMA public TO authenticated;

REVOKE ALL ON public.profiles, public.murid, public.guru, public.program, public.kewangan, public.aktiviti_log, public.rekod_pengurusan FROM anon, public;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles, public.murid, public.guru, public.program, public.kewangan, public.rekod_pengurusan TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.aktiviti_log TO authenticated;

GRANT EXECUTE ON FUNCTION
  public.is_valid_email(text),
  public.is_bootstrapped_admin(),
  public.is_authorized_account(),
  public.current_user_role(),
  public.is_admin(),
  public.is_guru(),
  public.is_panitia_member()
TO authenticated;

-- ============================================================================
-- Aktifkan Supabase Realtime untuk penyegerakan masa nyata antara guru
-- ============================================================================
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['profiles', 'murid', 'guru', 'program', 'kewangan', 'aktiviti_log', 'rekod_pengurusan']
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END $$;
