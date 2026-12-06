import { useEffect, useState, type ChangeEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import { PREMIUM_EASE } from './MotionPrimitives';

interface ParsedMuridRow {
  nama: string;
  tingkatan: number;
  kelas: string;
  jantina: 'Lelaki' | 'Perempuan';
  status: 'Aktif' | 'Kelab dan Bakat' | 'Berpindah';
  pencapaianPBD: string;
  catatan: string;
  tahunAkademik: number;
}

interface CsvImportModalProps {
  open: boolean;
  defaultAcademicYear: number;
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

export function CsvImportModal({
  open,
  defaultAcademicYear,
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
      '\uFEFFNama,Tingkatan,Kelas,Jantina,Status,Tahap PBD,Catatan\n' +
      'Aiman Hakim bin Roslan,1,1 Bestari,Lelaki,Aktif,Tahap 4,Aktif dalam lukisan asas\n' +
      'Siti Nurhaliza binti Daud,4,4 Seni,Perempuan,Kelab dan Bakat,Tahap 5,Wakil daerah Kota Marudu\n';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'templat-import-murid-psv.csv';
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
        setErrorMsg('Fail CSV mestilah mempunyai baris tajuk dan sekurang-kurangnya satu rekod murid.');
        return;
      }

      const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
      const hasIcCol = headers.some(
        (h) => h.includes('ic') || h.includes('kp') || h.includes('kad pengenalan')
      );
      if (hasIcCol) {
        setIcWarning(true);
      }

      const idxNama = headers.findIndex((h) => h.includes('nama'));
      const idxTingkatan = headers.findIndex((h) => h.includes('tingkatan') || h === 'form');
      const idxKelas = headers.findIndex((h) => h.includes('kelas'));
      const idxJantina = headers.findIndex((h) => h.includes('jantina'));
      const idxStatus = headers.findIndex((h) => h.includes('status'));
      const idxPbd = headers.findIndex((h) => h.includes('pbd') || h.includes('tahap'));
      const idxCatatan = headers.findIndex((h) => h.includes('catatan'));

      if (idxNama === -1) {
        setErrorMsg('Lajur "Nama" tidak dijumpai dalam baris tajuk CSV.');
        return;
      }

      const validRows: ParsedMuridRow[] = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = splitCsvLine(lines[i]);
        const nama = (cols[idxNama] ?? '').trim();
        if (nama.length < 2) continue;

        const rawTingkatan = parseInt(String(cols[idxTingkatan] ?? '1').replace(/\D/g, ''), 10);
        const tingkatan =
          Number.isFinite(rawTingkatan) && rawTingkatan >= 1 && rawTingkatan <= 5
            ? rawTingkatan
            : 1;

        const kelas = (idxKelas >= 0 ? cols[idxKelas] : '') || `${tingkatan} Bestari`;

        const rawJantina = (idxJantina >= 0 ? cols[idxJantina] : '').toLowerCase();
        const jantina: 'Lelaki' | 'Perempuan' =
          rawJantina.startsWith('p') ? 'Perempuan' : 'Lelaki';

        const rawStatus = (idxStatus >= 0 ? cols[idxStatus] : '').toLowerCase();
        let status: 'Aktif' | 'Kelab dan Bakat' | 'Berpindah' = 'Aktif';
        if (rawStatus.includes('kelab') || rawStatus.includes('bakat')) {
          status = 'Kelab dan Bakat';
        } else if (rawStatus.includes('pindah')) {
          status = 'Berpindah';
        }

        const rawPbd = idxPbd >= 0 ? cols[idxPbd] : '4';
        const pbdDigit = parseInt(String(rawPbd).replace(/\D/g, ''), 10);
        const pbdNum = Number.isFinite(pbdDigit) && pbdDigit >= 1 && pbdDigit <= 6 ? pbdDigit : 4;
        const pencapaianPBD = `Tahap ${pbdNum}`;

        const catatan = (idxCatatan >= 0 ? cols[idxCatatan] : '').slice(0, 500);

        validRows.push({
          nama: nama.slice(0, 150),
          tingkatan,
          kelas: kelas.slice(0, 60),
          jantina,
          status,
          pencapaianPBD,
          catatan,
          tahunAkademik: defaultAcademicYear,
        });
      }

      if (validRows.length === 0) {
        setErrorMsg('Tiada baris murid yang sah dapat dibaca daripada fail ini.');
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
        err instanceof Error ? err.message : 'Gagal mengimport senarai murid.'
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
            className="glass-modal w-full max-w-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
            <h3
              id="csv-import-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Import Senarai Murid (CSV)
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
                Gunakan templat CSV rasmi Unit Seni Visual
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Lajur disokong: Nama, Tingkatan, Kelas, Jantina, Status, Tahap PBD, Catatan. Tiada No. IC disimpan.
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
              Lajur No. Kad Pengenalan dikesan dalam fail CSV dan telah diabaikan secara automatik demi keselamatan privasi murid.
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
                Pratonton Data ({parsedRows.length} murid sedia diimport ke Tahun {defaultAcademicYear}):
              </p>
              <div className="max-h-52 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 dark:bg-slate-900/70 sticky top-0 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Nama</th>
                      <th className="px-3 py-2 font-semibold">Tingkatan</th>
                      <th className="px-3 py-2 font-semibold">Kelas</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                      <th className="px-3 py-2 font-semibold">PBD</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {parsedRows.slice(0, 15).map((r, i) => (
                      <tr key={i}>
                        <td className="px-3 py-2 font-medium">{r.nama}</td>
                        <td className="px-3 py-2 tabular-nums">T{r.tingkatan}</td>
                        <td className="px-3 py-2">{r.kelas}</td>
                        <td className="px-3 py-2">{r.status}</td>
                        <td className="px-3 py-2">{r.pencapaianPBD}</td>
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
