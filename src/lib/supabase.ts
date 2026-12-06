import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import {
  normalizeEmail,
  sanitizeHttpUrl,
  type PortalUser,
} from '../types/panitia';

declare const __APP_SUPABASE_URL__: string | undefined;
declare const __APP_SUPABASE_ANON_KEY__: string | undefined;
declare const __APP_SUPABASE_SECRET_KEY_BLOCKED__: boolean | undefined;

function cleanEnvValue(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let val = raw.trim();
  if (
    (val.startsWith('"') && val.endsWith('"')) ||
    (val.startsWith("'") && val.endsWith("'"))
  ) {
    val = val.slice(1, -1).trim();
  }
  return val;
}

function normalizeSupabaseUrl(raw: string): string {
  const cleaned = cleanEnvValue(raw);
  if (!cleaned || cleaned.includes('YOUR_PROJECT_REF')) return '';
  const withScheme =
    !/^https?:\/\//i.test(cleaned) &&
    /^[a-z0-9-]+\.supabase\.(co|in|net)(\/.*)?$/i.test(cleaned)
      ? `https://${cleaned}`
      : cleaned;
  try {
    const parsed = new URL(withScheme);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
      ? parsed.origin
      : '';
  } catch {
    return '';
  }
}

function isForbiddenSecretKey(key: string): boolean {
  if (!key) return false;
  if (key.startsWith('sb_secret_')) return true;
  const parts = key.split('.');
  if (parts.length === 3 && parts[0].startsWith('eyJ')) {
    try {
      const normalized = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = normalized.padEnd(
        normalized.length + ((4 - (normalized.length % 4)) % 4),
        '='
      );
      const payload = JSON.parse(atob(padded)) as { role?: unknown };
      return payload?.role === 'service_role';
    } catch {
      return false;
    }
  }
  return false;
}

const rawUrl = normalizeSupabaseUrl(
  typeof __APP_SUPABASE_URL__ === 'string' ? __APP_SUPABASE_URL__ : ''
);
const candidateKey = cleanEnvValue(
  typeof __APP_SUPABASE_ANON_KEY__ === 'string' ? __APP_SUPABASE_ANON_KEY__ : ''
);
const runtimeSecretBlocked = isForbiddenSecretKey(candidateKey);
const buildSecretBlocked =
  typeof __APP_SUPABASE_SECRET_KEY_BLOCKED__ === 'boolean'
    ? __APP_SUPABASE_SECRET_KEY_BLOCKED__
    : false;
const rawAnonKey =
  !runtimeSecretBlocked &&
  candidateKey.length > 20 &&
  !candidateKey.includes('YOUR_SUPABASE_ANON_KEY')
    ? candidateKey
    : '';

export type SupabaseConfigIssue = 'missing' | 'secret_key' | null;

export const supabaseConfigStatus = {
  hasValidUrl: rawUrl.length > 0,
  hasValidKey: rawAnonKey.length > 20,
  secretKeyBlocked: !rawAnonKey && (buildSecretBlocked || runtimeSecretBlocked),
} as const;

export const supabaseConfigIssue: SupabaseConfigIssue =
  supabaseConfigStatus.secretKeyBlocked
    ? 'secret_key'
    : supabaseConfigStatus.hasValidUrl && supabaseConfigStatus.hasValidKey
      ? null
      : 'missing';

export const isSupabaseConfigured: boolean = supabaseConfigIssue === null;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(rawUrl, rawAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    })
  : null;

export function getSupabaseClient(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Sambungan Supabase belum dikonfigurasi. Sila tetapkan VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY dalam panel Secrets.'
    );
  }
  return supabase;
}

export function mapSupabaseUser(user: User): PortalUser {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const rawName =
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    user.email ||
    'Pengguna PSV';
  const rawPhoto =
    (typeof meta.avatar_url === 'string' && meta.avatar_url) ||
    (typeof meta.picture === 'string' && meta.picture) ||
    '';

  const email = normalizeEmail(user.email);
  const emailVerified = Boolean(
    user.email_confirmed_at ||
      user.confirmed_at ||
      meta.email_verified === true
  );

  return {
    uid: user.id,
    email,
    emailVerified,
    displayName: rawName.slice(0, 120),
    photoURL: sanitizeHttpUrl(rawPhoto),
  };
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface AuthErrorDetail {
  title: string;
  message: string;
  code?: string;
  hint?: string;
  redirectOrigin?: string;
}

export function handleDatabaseError(
  error: unknown,
  operationType: OperationType,
  path: string
): never {
  const rawErr = error as { message?: string; code?: string; hint?: string } | null;
  const code = typeof rawErr?.code === 'string' ? rawErr.code : '';
  const msg =
    typeof rawErr?.message === 'string'
      ? rawErr.message
      : error instanceof Error
        ? error.message
        : String(error ?? 'Ralat pangkalan data');

  const lower = msg.toLowerCase();
  let friendly = msg;
  if (code === '42501' || lower.includes('row-level security') || lower.includes('permission')) {
    friendly = `permission denied: Akses ditolak oleh polisi keselamatan (RLS) bagi operasi ${operationType} pada "${path}".`;
  } else if (code === '42P01' || lower.includes('does not exist') || lower.includes('schema cache')) {
    friendly = `Jadual "${path}" belum ditemui dalam Supabase. Sila jalankan skrip supabase/schema.sql di SQL Editor Supabase terlebih dahulu.`;
  } else if (code === '23514' || lower.includes('check constraint')) {
    friendly = `Data tidak memenuhi had pengesahan pangkalan data bagi "${path}". Sila semak input anda.`;
  }

  const info = {
    error: friendly,
    code: code || undefined,
    operationType,
    path,
  };
  console.error('Supabase Error:', JSON.stringify(info));
  throw new Error(JSON.stringify(info));
}

export function formatSupabaseAuthError(error: unknown): AuthErrorDetail {
  const errObj = error as { message?: string; code?: string; status?: number } | null;
  const rawMessage =
    typeof errObj?.message === 'string'
      ? errObj.message
      : error instanceof Error
        ? error.message
        : String(error ?? '');
  const code = typeof errObj?.code === 'string' ? errObj.code : undefined;
  const lower = rawMessage.toLowerCase();
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  if (lower.includes('invalid login credentials') || lower.includes('invalid_credentials')) {
    return {
      title: 'E-mel atau Kata Laluan Tidak Tepat',
      message: 'Maklumat log masuk tidak sepadan dengan mana-mana akaun berdaftar.',
      hint: 'Semak ejaan e-mel & kata laluan anda, atau daftar akaun baharu pada tab "Daftar Akaun".',
      code: code || 'invalid_credentials',
    };
  }

  if (lower.includes('email not confirmed')) {
    return {
      title: 'E-mel Belum Disahkan',
      message: 'Sila buka peti masuk (atau folder Spam) e-mel anda dan klik pautan pengesahan terlebih dahulu.',
      hint: 'Admin juga boleh mematikan pilihan "Confirm email" di Supabase → Authentication → Sign In / Providers → Email untuk log masuk segera.',
      code: code || 'email_not_confirmed',
    };
  }

  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return {
      title: 'E-mel Sudah Berdaftar',
      message: 'Akaun untuk alamat e-mel ini telah wujud.',
      hint: 'Sila tukar ke tab "Log Masuk" atau klik "Lupa kata laluan?" untuk menetapkan semula kata laluan.',
      code: code || 'user_already_exists',
    };
  }

  if (lower.includes('password should be at least') || lower.includes('weak password')) {
    return {
      title: 'Kata Laluan Terlalu Lemah',
      message: 'Gunakan kata laluan sekurang-kurangnya 8 aksara dengan gabungan huruf dan nombor.',
      code: code || 'weak_password',
    };
  }

  if (lower.includes('signup') && lower.includes('disabled')) {
    return {
      title: 'Pendaftaran Baharu Ditutup',
      message: 'Pentadbir telah menutup pendaftaran akaun baharu dalam tetapan Supabase.',
      hint: 'Aktifkan "Allow new users to sign up" di Supabase → Authentication → Providers → Email.',
      code: code || 'signup_disabled',
    };
  }

  if (lower.includes('provider is not enabled') || lower.includes('unsupported provider')) {
    return {
      title: 'Log Masuk Google Belum Diaktifkan',
      message: 'Penyedia Google belum dihidupkan dalam projek Supabase anda.',
      hint: 'Anda boleh terus log masuk menggunakan borang E-mel & Kata Laluan di atas tanpa sebarang tetapan Google.',
      code: code || 'provider_disabled',
      redirectOrigin: origin || undefined,
    };
  }

  if (lower.includes('redirect_uri') || lower.includes('redirect url')) {
    return {
      title: 'URL Pengalihan Belum Dibenarkan',
      message: `URL "${origin}" perlu didaftarkan dalam senarai Redirect URLs Supabase.`,
      hint: 'Buka Supabase Dashboard → Authentication → URL Configuration dan tambah URL ini pada Site URL / Redirect URLs.',
      code: code || 'invalid_redirect_url',
      redirectOrigin: origin || undefined,
    };
  }

  if (lower.includes('rate limit') || errObj?.status === 429) {
    return {
      title: 'Terlalu Banyak Percubaan',
      message: 'Had penghantaran sementara dicapai. Sila tunggu beberapa minit sebelum mencuba semula.',
      code: code || 'over_rate_limit',
    };
  }

  if (lower.includes('expired') || (lower.includes('invalid') && lower.includes('token'))) {
    return {
      title: 'Pautan Pengesahan Tamat Tempoh',
      message: 'Pautan pengesahan atau tetapan semula kata laluan tidak sah atau telah luput.',
      hint: 'Sila minta pautan baharu dan cuba semula.',
      code: code || 'token_expired',
    };
  }

  if (lower.includes('fetch') || lower.includes('network')) {
    return {
      title: 'Ralat Sambungan Rangkaian',
      message: 'Gagal menghubungi pelayan Supabase. Semak sambungan internet dan URL projek anda.',
      hint: 'Pastikan VITE_SUPABASE_URL sah dan rangkaian tidak menyekat domain supabase.co.',
      code: code || 'network_error',
    };
  }

  return {
    title: 'Pengesahan Gagal',
    message: rawMessage || 'Log masuk tidak dapat diselesaikan. Sila cuba semula.',
    hint: 'Pastikan alamat e-mel dan kata laluan anda betul.',
    code,
  };
}
