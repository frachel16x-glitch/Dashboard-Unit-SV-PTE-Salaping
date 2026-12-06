import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

const SUPABASE_URL_KEYS = [
  'VITE_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_URL',
  'REACT_APP_SUPABASE_URL',
  'PUBLIC_SUPABASE_URL',
  'SUPABASE_URL',
] as const;

const SUPABASE_PUBLIC_KEY_NAMES = [
  'VITE_SUPABASE_ANON_KEY',
  'VITE_SUPABASE_PUBLISHABLE_KEY',
  'VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY',
  'REACT_APP_SUPABASE_ANON_KEY',
  'REACT_APP_SUPABASE_PUBLISHABLE_KEY',
  'PUBLIC_SUPABASE_ANON_KEY',
  'PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  'SUPABASE_ANON_KEY',
  'SUPABASE_PUBLISHABLE_KEY',
  'SUPABASE_PUBLISHABLE_DEFAULT_KEY',
] as const;

function cleanEnvValue(raw: string | undefined): string {
  if (!raw) return '';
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
    !/^https?:\/\//i.test(cleaned) && /^[a-z0-9-]+\.supabase\.(co|in|net)(\/.*)?$/i.test(cleaned)
      ? `https://${cleaned}`
      : cleaned;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin;
    }
    return '';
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
      const payload = JSON.parse(
        Buffer.from(parts[1], 'base64url').toString('utf8')
      ) as {role?: unknown};
      return payload?.role === 'service_role';
    } catch {
      return false;
    }
  }
  return false;
}

export default defineConfig(({mode}) => {
  const fileEnv = loadEnv(mode, process.cwd(), '');
  const readEnv = (name: string): string =>
    cleanEnvValue(process.env[name] ?? fileEnv[name]);

  let resolvedSupabaseUrl = '';
  for (const name of SUPABASE_URL_KEYS) {
    const candidate = normalizeSupabaseUrl(readEnv(name));
    if (candidate) {
      resolvedSupabaseUrl = candidate;
      break;
    }
  }

  let resolvedSupabaseKey = '';
  let sawSecretKey = false;
  const redactedViteEnvDefines: Record<string, string> = {};

  for (const name of SUPABASE_PUBLIC_KEY_NAMES) {
    const candidate = readEnv(name);
    if (!candidate || candidate.includes('YOUR_SUPABASE_ANON_KEY')) continue;
    if (isForbiddenSecretKey(candidate)) {
      sawSecretKey = true;
      if (name.startsWith('VITE_')) {
        redactedViteEnvDefines[`import.meta.env.${name}`] = JSON.stringify('');
      }
      continue;
    }
    if (!resolvedSupabaseKey && candidate.length > 20) {
      resolvedSupabaseKey = candidate;
    }
  }

  return {
    define: {
      __APP_SUPABASE_URL__: JSON.stringify(resolvedSupabaseUrl),
      __APP_SUPABASE_ANON_KEY__: JSON.stringify(resolvedSupabaseKey),
      __APP_SUPABASE_SECRET_KEY_BLOCKED__: JSON.stringify(
        !resolvedSupabaseKey && sawSecretKey
      ),
      ...redactedViteEnvDefines,
    },
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
