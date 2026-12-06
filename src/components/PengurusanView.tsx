import { useState, type ChangeEvent } from 'react';
import {
  Database,
  Download,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  clearSampleData,
  importBackupJson,
  logActivity,
  seedSampleData,
  updateUserRole,
  type BackupPayload,
} from '../services/panitiaService';
import type {
  GuruRecord,
  KewanganRecord,
  MuridRecord,
  PortalUser,
  ProgramRecord,
  UserProfile,
  UserRole,
} from '../types/panitia';

interface PengurusanViewProps {
  currentUser: PortalUser;
  userRole: UserRole;
  usersList: UserProfile[];
  murid: MuridRecord[];
  guru: GuruRecord[];
  program: ProgramRecord[];
  kewangan: KewanganRecord[];
  selectedYear: number;
  hasSampleData: boolean;
  onDataMutated?: () => Promise<void> | void;
}

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin (Ketua Panitia)',
  guru: 'Guru PSV (Editor)',
  lihat: 'Lihat Sahaja (Pentadbir)',
};

export function PengurusanView({
  currentUser,
  userRole,
  usersList,
  murid,
  guru,
  program,
  kewangan,
  selectedYear,
  hasSampleData,
  onDataMutated,
}: PengurusanViewProps) {
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const isAdmin = userRole === 'admin';

  const handleSeedSample = async () => {
    setBusyAction('seed');
    setFeedback(null);
    try {
      await seedSampleData(currentUser, selectedYear);
      await onDataMutated?.();
      setFeedback({
        type: 'success',
        text: `Data contoh berjaya diisi untuk tahun ${selectedYear} (5 murid, 2 guru, 3 program, 3 transaksi kewangan).`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengisi data contoh.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleClearSample = async () => {
    setBusyAction('clear');
    setFeedback(null);
    try {
      const count = await clearSampleData(currentUser);
      await onDataMutated?.();
      setFeedback({
        type: 'success',
        text:
          count > 0
            ? `${count} rekod data contoh telah dipadam sekali gus.`
            : 'Tiada rekod data contoh dijumpai.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memadam data contoh.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportJson = async () => {
    const payload: BackupPayload = {
      exportedAt: new Date().toISOString(),
      school: 'PTE SMK Salaping, Kota Marudu',
      version: '1.0',
      data: {
        murid,
        guru,
        program,
        kewangan,
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sandaran-panitia-psv-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);

    if (isAdmin || userRole === 'guru') {
      try {
        await logActivity(
          currentUser,
          'Sandaran',
          'SISTEM',
          'Mengeksport sandaran penuh data Unit Seni Visual (JSON)'
        );
      } catch {
        // Non-blocking audit log
      }
    }
  };

  const handleImportJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusyAction('import');
    setFeedback(null);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (!parsed || !parsed.data) {
        throw new Error('Format fail sandaran JSON tidak sah.');
      }
      const total = await importBackupJson(parsed, currentUser, selectedYear);
      await onDataMutated?.();
      setFeedback({
        type: 'success',
        text: `Berjaya memulihkan ${total} rekod daripada fail sandaran JSON.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengimport fail sandaran JSON.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRoleChange = async (target: UserProfile, nextRole: UserRole) => {
    if (target.uid === currentUser.uid && nextRole !== 'admin') {
      setFeedback({
        type: 'error',
        text: 'Anda tidak boleh menurunkan peranan admin akaun sendiri.',
      });
      return;
    }
    setBusyAction(`role-${target.uid}`);
    setFeedback(null);
    try {
      await updateUserRole(target.uid, nextRole, target.displayName, currentUser);
      await onDataMutated?.();
      setFeedback({
        type: 'success',
        text: `Peranan ${target.displayName} telah dikemas kini kepada ${ROLE_LABELS[nextRole]}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menukar peranan pengguna.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Pengurusan Pengguna & Sandaran Data
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Kawal akses guru, isi atau padam data contoh ujian, serta eksport dan pulih sandaran JSON.
        </p>
      </div>

      {feedback && (
        <div
          role="status"
          className={`p-4 rounded-xl border text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Sample Data & Backup Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sample Data Card */}
        <div className="studio-panel bg-white/82 dark:bg-[#0C1322]/78 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/60 rounded-xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Data Contoh Pengujian
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Isi rekod rekaan PTE SMK Salaping (5 murid, 2 guru, 3 program, 3 transaksi kewangan) bagi tahun {selectedYear} untuk menguji paparan carta dan jadual. Semua data contoh boleh dipadam sekali gus.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleSeedSample}
              disabled={!isAdmin || busyAction !== null}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Database className="w-4 h-4" aria-hidden="true" />
              {busyAction === 'seed' ? 'Mengisi data...' : 'Isi Data Contoh'}
            </button>

            <button
              type="button"
              onClick={handleClearSample}
              disabled={!isAdmin || !hasSampleData || busyAction !== null}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              {busyAction === 'clear' ? 'Memadam...' : 'Padam Data Contoh'}
            </button>
          </div>
          {!isAdmin && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Hanya Ketua Panitia (Admin) boleh mengisi atau memadam data contoh.
            </p>
          )}
        </div>

        {/* JSON Backup Card */}
        <div className="studio-panel bg-white/82 dark:bg-[#0C1322]/78 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/60 rounded-xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <Database className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Sandaran & Pemulihan (JSON)
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Muat turun salinan lengkap semua modul sebagai fail JSON untuk simpanan panitia, atau import semula fail sandaran sedia ada.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              Eksport Sandaran JSON
            </button>

            {isAdmin && (
              <label className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer transition-colors whitespace-nowrap">
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>{busyAction === 'import' ? 'Memulihkan...' : 'Import Sandaran JSON'}</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportJson}
                  disabled={busyAction !== null}
                  className="sr-only"
                />
              </label>
            )}
          </div>
        </div>
      </div>

      {/* User Role Management Table (Admin Only) */}
      <div className="studio-panel bg-white/82 dark:bg-[#0C1322]/78 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/60 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Senarai Pengguna & Peranan Akses
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Hanya akaun rasmi DELIMa (@moe-dl.edu.my) dan Admin Utama dibenarkan log masuk secara terus. Pengguna baharu bermula sebagai &ldquo;Lihat Sahaja&rdquo; sehingga dinaik taraf oleh Admin.
              </p>
            </div>
          </div>
        </div>

        {!isAdmin ? (
          <div className="p-6 text-sm text-slate-600 dark:text-slate-400">
            Pengurusan peranan pengguna lain hanya dibuka kepada akaun Ketua Panitia (Admin).
          </div>
        ) : usersList.length === 0 ? (
          <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
            Tiada pengguna berdaftar buat masa ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60">
                  <th className="px-5 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Nama Pengguna
                  </th>
                  <th className="px-5 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    E-mel DELIMa / Google
                  </th>
                  <th className="px-5 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Peranan Semasa
                  </th>
                  <th className="px-5 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 text-right">
                    Ubah Peranan
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {usersList.map((u) => (
                  <tr key={u.uid} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                      {u.displayName}
                      {u.uid === currentUser.uid && (
                        <span className="ml-2 text-xs text-blue-700 dark:text-blue-400">
                          (Anda)
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-slate-600 dark:text-slate-300 font-mono-tabular text-xs">
                      {u.email}
                    </td>
                    <td className="px-5 py-3 text-slate-800 dark:text-slate-200">
                      {ROLE_LABELS[u.role]}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <label htmlFor={`role-select-${u.uid}`} className="sr-only">
                        Peranan untuk {u.displayName}
                      </label>
                      <select
                        id={`role-select-${u.uid}`}
                        value={u.role}
                        disabled={busyAction === `role-${u.uid}` || u.uid === currentUser.uid}
                        onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                        className="min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 disabled:opacity-50"
                      >
                        <option value="admin">Admin (Ketua Panitia)</option>
                        <option value="guru">Guru PSV (Editor)</option>
                        <option value="lihat">Lihat Sahaja (Pentadbir)</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
