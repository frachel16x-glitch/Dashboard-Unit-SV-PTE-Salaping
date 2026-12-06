import { useEffect, useState, type ChangeEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import {
  computeStpmResult,
  parseNullableMark,
  type GredSTPM,
  type MuridStatus,
  type PenggalSTPM,
  type StatusPBS,
} from '../types/panitia';
import { PREMIUM_EASE } from './MotionPrimitives';

interface ParsedMuridRow {
  nama: string;
  penggal: PenggalSTPM;
  kelas: string;
  jantina: 'Lelaki' | 'Perempuan';
  status: MuridStatus;
  markahP1: number | null;
  markahP2: number | null;
  markahP3: number | null;
  markahKeseluruhan: number | null;
  gredSTPM: GredSTPM;
  ngmp: number;
  statusPBS: StatusPBS;
  catatan: string;
  tahunAkademik: number;
}

interface CsvImportModalProps {
  open: boolean;
  defaultAcademicYear: number;
  defaultPenggal?: PenggalSTPM;
  onClose: () => void;
  onImport: (rows: Record<string, unknown>[]) => Promise<void>;
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseStatusPBS(raw: string): StatusPBS {
  const norm = raw.trim().toLowerCase();
  if (norm.includes('sah')) return 'Disahkan';
  if (norm.includes('selesai') || norm.includes('siap')) return 'Selesai';
  if (norm.includes('proses') || norm.includes('sedang')) return 'Dalam Proses';
  return 'Belum Mula';
}

export function CsvImportModal({
  open,
  defaultAcademicYear,
  defaultPenggal = 1,
  onClose,
  onImport,
}: CsvImportModalProps) {
  const [parsedRows, setParsedRows] = useState<ParsedMuridRow[]>([]);
  const [icWarning, setIcWarning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setParsedRows([]);
    setIcWarning(false);
    setErrorMsg(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !importing) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, importing, onClose]);

  const handleDownloadTemplate = () => {
    const csv =
      '\uFEFFNama,Penggal,Kelas,Jantina,Status,Markah 970/1,Markah 970/2,Markah 970/3,Status PBS,Catatan\n' +
      'Elvira Jane Gompul,3,6 Seni 1,Perempuan,Aktif,82,78,86,Disahkan,Catan akrilik motif warisan Rungus\n' +
      'Mohd Syafiq bin Roslan,2,6 Seni 2,Lelaki,Aktif,68,72,,Dalam Proses,Kajian lukisan alam benda\n' +
      'Vanessa binti Majin,1,6 Seni 1,Perempuan,Calon Ulangan,58,,,Belum Mula,Ulangan kertas 970/1\n';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'templat-import-pelajar-stpm-970.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setIcWarning(false);

    try {
      const text = await file.text();
      const lines = text
        .replace(/^\uFEFF/, '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      if (lines.length < 2) {
        setErrorMsg(
          'Fail CSV mestilah mempunyai baris tajuk dan sekurang-kurangnya satu rekod pelajar.'
        );
        return;
      }

      const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
      const hasIcCol = headers.some(
        (h) =>
          h.includes('ic') ||
          h.includes('nric') ||
          h.includes('no. kp') ||
          h.includes('no kp') ||
          h === 'kp' ||
          h.includes('kad pengenalan')
      );
      if (hasIcCol) {
        setIcWarning(true);
      }

      const idxNama = headers.findIndex((h) => h.includes('nama'));
      const idxPenggal = headers.findIndex(
        (h) => h.includes('penggal') || h.includes('semester') || h === 'sem'
      );
      const idxKelas = headers.findIndex((h) => h.includes('kelas') || h.includes('aliran'));
      const idxJantina = headers.findIndex((h) => h.includes('jantina'));
      const idxStatus = headers.findIndex(
        (h) => h.includes('status') && !h.includes('pbs')
      );
      const idxP1 = headers.findIndex(
        (h) => h.includes('970/1') || h.includes('p1') || h.includes('apresiasi')
      );
      const idxP2 = headers.findIndex(
        (h) => h.includes('970/2') || h.includes('p2') || h.includes('lukisan')
      );
      const idxP3 = headers.findIndex(
        (h) =>
          h.includes('970/3') ||
          h.includes('p3') ||
          h.includes('karya') ||
          (h.includes('markah') && h.includes('pbs'))
      );
      const idxStatusPbs = headers.findIndex(
        (h) => h.includes('pbs') && !h.includes('markah') && !h.includes('970/3')
      );
      const idxCatatan = headers.findIndex((h) => h.includes('catatan') || h.includes('tajuk'));

      if (idxNama === -1) {
        setErrorMsg('Lajur "Nama" tidak dijumpai dalam baris tajuk CSV.');
        return;
      }

      const validRows: ParsedMuridRow[] = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = splitCsvLine(lines[i]);
        const nama = (cols[idxNama] ?? '').trim();
        if (nama.length < 2) continue;

        const rawPenggal =
          idxPenggal >= 0
            ? parseInt(String(cols[idxPenggal] ?? '').replace(/\D/g, ''), 10)
            : defaultPenggal;
        const penggal: PenggalSTPM =
          rawPenggal === 2 ? 2 : rawPenggal === 3 ? 3 : rawPenggal === 1 ? 1 : defaultPenggal;

        const kelas = (idxKelas >= 0 ? cols[idxKelas] : '') || '6 Seni 1';

        const rawJantina = (idxJantina >= 0 ? cols[idxJantina] : '').toLowerCase();
        const jantina: 'Lelaki' | 'Perempuan' =
          rawJantina.startsWith('p') ? 'Perempuan' : 'Lelaki';

        const rawStatus = (idxStatus >= 0 ? cols[idxStatus] : '').toLowerCase();
        let status: MuridStatus = 'Aktif';
        if (rawStatus.includes('ulang')) {
          status = 'Calon Ulangan';
        } else if (rawStatus.includes('pindah')) {
          status = 'Berpindah';
        }

        const markahP1 = idxP1 >= 0 ? parseNullableMark(cols[idxP1]) : null;
        const markahP2 = idxP2 >= 0 ? parseNullableMark(cols[idxP2]) : null;
        const markahP3 = idxP3 >= 0 ? parseNullableMark(cols[idxP3]) : null;

        const computed = computeStpmResult(markahP1, markahP2, markahP3);
        const statusPBS: StatusPBS =
          idxStatusPbs >= 0
            ? parseStatusPBS(cols[idxStatusPbs] ?? '')
            : markahP3 !== null
              ? 'Selesai'
              : 'Belum Mula';

        const catatan = (idxCatatan >= 0 ? cols[idxCatatan] : '').slice(0, 500);

        validRows.push({
          nama: nama.slice(0, 150),
          penggal,
          kelas: kelas.slice(0, 60),
          jantina,
          status,
          markahP1,
          markahP2,
          markahP3,
          markahKeseluruhan: computed.markahKeseluruhan,
          gredSTPM: computed.gredSTPM,
          ngmp: computed.ngmp,
          statusPBS,
          catatan,
          tahunAkademik: defaultAcademicYear,
        });
      }

      if (validRows.length === 0) {
        setErrorMsg('Tiada baris pelajar yang sah dapat dibaca daripada fail ini.');
        return;
      }

      setParsedRows(validRows);
    } catch {
      setErrorMsg('Gagal membaca fail CSV. Pastikan fail berformat UTF-8 yang sah.');
    }
  };

  const handleConfirmImport = async () => {
    if (parsedRows.length === 0) return;
    setImporting(true);
    setErrorMsg(null);
    try {
      await onImport(parsedRows as unknown as Record<string, unknown>[]);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal mengimport senarai pelajar.'
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={() => {
            if (!importing) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="csv-import-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: 0.22, ease: PREMIUM_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="glass-modal w-full max-w-3xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <FileSpreadsheet
                  className="w-5 h-5 text-blue-700 dark:text-blue-400"
                  aria-hidden="true"
                />
                <h3
                  id="csv-import-title"
                  className="text-lg font-semibold text-slate-900 dark:text-slate-100"
                >
                  Import Pelajar & Markah STPM 970 (CSV)
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={importing}
                aria-label="Tutup dialog import"
                className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    Gunakan templat CSV STPM Seni Visual (970)
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Lajur: Nama, Penggal (1–3), Kelas, Jantina, Status, Markah 970/1, Markah 970/2,
                    Markah 970/3, Status PBS, Catatan. Gred &amp; NGMP dikira automatik; tiada No. IC
                    disimpan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Muat Turun Templat
                </button>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="csv-murid-input"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Pilih Fail CSV (.csv)
                </label>
                <input
                  id="csv-murid-input"
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileUpload}
                  className="block w-full text-sm text-slate-700 dark:text-slate-300 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 dark:file:bg-blue-950/60 dark:file:text-blue-300 hover:file:bg-blue-100 dark:hover:file:bg-blue-900/60 cursor-pointer"
                />
              </div>

              {icWarning && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
                  Lajur No. Kad Pengenalan dikesan dalam fail CSV dan telah diabaikan secara
                  automatik demi keselamatan privasi pelajar.
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-300"
                >
                  {errorMsg}
                </div>
              )}

              {parsedRows.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    Pratonton Data ({parsedRows.length} pelajar sedia diimport ke Kohort{' '}
                    {defaultAcademicYear}):
                  </p>
                  <div className="max-h-56 overflow-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-50 dark:bg-slate-900/70 sticky top-0 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="px-3 py-2 font-semibold">Nama</th>
                          <th className="px-2.5 py-2 font-semibold">Penggal</th>
                          <th className="px-2.5 py-2 font-semibold">Kelas</th>
                          <th className="px-2.5 py-2 font-semibold text-right">970/1</th>
                          <th className="px-2.5 py-2 font-semibold text-right">970/2</th>
                          <th className="px-2.5 py-2 font-semibold text-right">970/3</th>
                          <th className="px-2.5 py-2 font-semibold text-right">Skor</th>
                          <th className="px-2.5 py-2 font-semibold text-center">Gred</th>
                          <th className="px-2.5 py-2 font-semibold">PBS</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {parsedRows.slice(0, 15).map((r, i) => (
                          <tr key={i}>
                            <td className="px-3 py-2 font-medium whitespace-nowrap">{r.nama}</td>
                            <td className="px-2.5 py-2 font-mono tabular-nums">P{r.penggal}</td>
                            <td className="px-2.5 py-2 whitespace-nowrap">{r.kelas}</td>
                            <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                              {r.markahP1 === null ? '-' : r.markahP1}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                              {r.markahP2 === null ? '-' : r.markahP2}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                              {r.markahP3 === null ? '-' : r.markahP3}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono tabular-nums font-semibold">
                              {r.markahKeseluruhan === null
                                ? '-'
                                : `${r.markahKeseluruhan.toFixed(1)}%`}
                            </td>
                            <td className="px-2.5 py-2 text-center font-mono tabular-nums font-semibold">
                              {r.gredSTPM === 'TH'
                                ? 'TH'
                                : `${r.gredSTPM} (${r.ngmp.toFixed(2)})`}
                            </td>
                            <td className="px-2.5 py-2 whitespace-nowrap">{r.statusPBS}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {parsedRows.length > 15 && (
                    <p className="text-xs text-slate-500">
                      Menunjukkan 15 daripada {parsedRows.length} rekod.
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 px-6 py-4 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={onClose}
                disabled={importing}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={importing || parsedRows.length === 0}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg whitespace-nowrap"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                {importing ? 'Mengimport...' : `Import ${parsedRows.length || ''} Rekod`}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
