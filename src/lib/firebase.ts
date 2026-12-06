import { initializeApp, type FirebaseError } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { DELIMA_DOMAIN } from '../types/panitia';

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
auth.languageCode = 'ms';

// Penyedia Google khas untuk akaun rasmi DELIMa KPM (@moe-dl.edu.my)
export const delimaProvider = new GoogleAuthProvider();
delimaProvider.setCustomParameters({
  hd: DELIMA_DOMAIN,
  prompt: 'select_account',
});

// Penyedia Google tanpa tapisan domain (hanya untuk Admin Utama pemilik aplikasi)
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export interface AuthErrorDetail {
  title: string;
  message: string;
  code?: string;
  hint?: string;
  unauthorizedHost?: string;
}

export function formatFirebaseAuthError(error: unknown): AuthErrorDetail {
  const fbErr = error as Partial<FirebaseError> | null;
  const code = typeof fbErr?.code === 'string' ? fbErr.code : undefined;
  const rawMessage = error instanceof Error ? error.message : String(error ?? '');
  const currentHost =
    typeof window !== 'undefined' ? window.location.hostname : '';

  switch (code) {
    case 'auth/popup-blocked':
      return {
        title: 'Pop-up Log Masuk Disekat',
        message:
          'Pelayar anda menyekat tetingkap log masuk Google DELIMa.',
        hint:
          'Benarkan pop-up pada bar alamat pelayar atau buka pautan aplikasi ini dalam tab Chrome/Safari baharu, kemudian cuba semula.',
        code,
      };
    case 'auth/popup-closed-by-user':
      return {
        title: 'Log Masuk Dibatalkan',
        message:
          'Tetingkap log masuk Google telah ditutup sebelum pengesahan selesai.',
        hint:
          'Klik semula butang log masuk dan pilih akaun rasmi DELIMa (@moe-dl.edu.my) anda.',
        code,
      };
    case 'auth/cancelled-popup-request':
      return {
        title: 'Permintaan Log Masuk Bertindih',
        message:
          'Terdapat tetingkap log masuk lain yang sedang dibuka.',
        hint:
          'Sila tunggu sebentar dan klik butang log masuk sekali sahaja.',
        code,
      };
    case 'auth/unauthorized-domain':
      return {
        title: 'Domain Belum Dibenarkan',
        message: `Domain "${currentHost || 'semasa'}" belum didaftarkan sebagai domain sah dalam Firebase Authentication.`,
        hint:
          'Buka Firebase Console → Authentication → Settings → Authorized domains dan tambah domain ini, atau akses aplikasi melalui pautan rasmi yang dibenarkan.',
        code,
        unauthorizedHost: currentHost || undefined,
      };
    case 'auth/operation-not-allowed':
      return {
        title: 'Log Masuk Google Belum Diaktifkan',
        message:
          'Penyedia Google Sign-In belum dihidupkan dalam projek Firebase aplikasi ini.',
        hint:
          'Pentadbir perlu mengaktifkan Google di Firebase Console → Authentication → Sign-in method.',
        code,
      };
    case 'auth/network-request-failed':
      return {
        title: 'Ralat Sambungan Rangkaian',
        message:
          'Gagal menghubungi pelayan pengesahan Google. Sila semak sambungan internet anda.',
        hint:
          'Pastikan rangkaian sekolah/firewall tidak menyekat google.com atau firebaseapp.com, dan kuki pihak ketiga tidak disekat.',
        code,
      };
    case 'auth/user-disabled':
      return {
        title: 'Akaun Dinyahaktifkan',
        message:
          'Akaun ini telah dinyahaktifkan oleh pentadbir sistem.',
        hint:
          'Sila hubungi Ketua Panitia (Admin) untuk bantuan lanjut.',
        code,
      };
    case 'auth/internal-error':
      return {
        title: 'Ralat Dalaman Pelayar',
        message:
          'Pengesahan Google tidak dapat diselesaikan dalam paparan ini.',
        hint:
          'Jika dibuka daripada WhatsApp, Telegram atau iframe terhad, sila buka pautan aplikasi dalam pelayar penuh (Chrome/Edge/Safari).',
        code,
      };
    case 'auth/account-exists-with-different-credential':
      return {
        title: 'Akaun Wujud dengan Kaedah Lain',
        message:
          'E-mel ini telah berdaftar menggunakan kaedah log masuk yang berbeza.',
        code,
      };
    default:
      return {
        title: 'Log Masuk Google Gagal',
        message:
          rawMessage || 'Pengesahan tidak dapat diselesaikan. Sila cuba lagi.',
        hint:
          'Pastikan anda menggunakan akaun rasmi DELIMa (@moe-dl.edu.my) dan pop-up pelayar dibenarkan.',
        code,
      };
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Sila semak konfigurasi Firebase anda. Sambungan luar talian dikesan.');
    }
  }
}

void testConnection();
