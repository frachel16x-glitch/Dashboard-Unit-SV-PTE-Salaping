import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Calculator, Save, X } from 'lucide-react';
import type { FieldConfig } from '../config/modules';
import { computeStpmResult, parseNullableMark, type GredSTPM } from '../types/panitia';
import { PREMIUM_EASE } from './MotionPrimitives';

interface GenericFormModalProps {
  open: boolean;
  title: string;
  fields: FieldConfig[];
  initialValues?: Record<string, unknown> | null;
  defaultAcademicYear: number;
  defaultPenggal?: 1 | 2 | 3;
  saving?: boolean;
  onClose: () => void;
  onSubmit: (values: Record<string, unknown>) => Promise<void>;
}

function getPreviewGradeTone(gred: GredSTPM): string {
  if (gred === 'A' || gred === 'A-') return 'text-fuchsia-700 dark:text-fuchsia-400';
  if (gred === 'B+' || gred === 'B' || gred === 'B-') return 'text-blue-700 dark:text-blue-400';
  if (gred === 'C+' || gred === 'C') return 'text-emerald-700 dark:text-emerald-400';
  if (gred === 'C-' || gred === 'D+' || gred === 'D') return 'text-amber-700 dark:text-amber-400';
  if (gred === 'F') return 'text-rose-700 dark:text-rose-400';
  return 'text-slate-500 dark:text-slate-400';
}

export function GenericFormModal({
  open,
  title,
  fields,
  initialValues,
  defaultAcademicYear,
  defaultPenggal,
  saving = false,
  onClose,
  onSubmit,
}: GenericFormModalProps) {
  const [values, setValues] = useState<Record<string, string | number>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const next: Record<string, string | number> = {};
    for (const field of fields) {
      const existingVal = initialValues?.[field.name];
      if (existingVal !== undefined && existingVal !== null) {
        next[field.name] =
          typeof existingVal === 'number' ? existingVal : String(existingVal);
      } else if (field.name === 'tahunAkademik') {
        next[field.name] = defaultAcademicYear;
      } else if (field.name === 'penggal' && defaultPenggal !== undefined) {
        const hasNumericOptions = field.options?.some((opt) => typeof opt.value === 'number');
        next[field.name] = hasNumericOptions ? defaultPenggal : `Penggal ${defaultPenggal}`;
      } else if (field.defaultValue !== undefined) {
        next[field.name] = field.defaultValue;
      } else {
        next[field.name] = field.type === 'number' && !field.nullable ? 0 : '';
      }
    }
    setValues(next);
    setErrorMsg(null);
  }, [open, fields, initialValues, defaultAcademicYear, defaultPenggal]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, saving, onClose]);

  const isStpmStudentForm = useMemo(
    () => fields.some((f) => f.name === 'markahP1'),
    [fields]
  );

  const stpmPreview = useMemo(() => {
    if (!isStpmStudentForm) return null;
    const p1 = parseNullableMark(values.markahP1);
    const p2 = parseNullableMark(values.markahP2);
    const p3 = parseNullableMark(values.markahP3);
    return computeStpmResult(p1, p2, p3);
  }, [isStpmStudentForm, values.markahP1, values.markahP2, values.markahP3]);

  const handleChange = (name: string, val: string) => {
    setValues((prev) => ({ ...prev, [name]: val }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const payload: Record<string, unknown> = {};

    for (const field of fields) {
      const rawVal = values[field.name];
      const strVal = String(rawVal ?? '').trim();

      if (field.required && strVal === '') {
        setErrorMsg(`Medan "${field.label}" wajib diisi.`);
        return;
      }
      if (field.minLength && strVal.length > 0 && strVal.length < field.minLength) {
        setErrorMsg(`"${field.label}" mestilah sekurang-kurangnya ${field.minLength} aksara.`);
        return;
      }
      if (field.maxLength && strVal.length > field.maxLength) {
        setErrorMsg(`"${field.label}" tidak boleh melebihi ${field.maxLength} aksara.`);
        return;
      }
      if (field.type === 'number' && strVal !== '') {
        const num = Number(strVal);
        if (!Number.isFinite(num)) {
          setErrorMsg(`"${field.label}" mestilah nombor yang sah.`);
          return;
        }
        if (field.min !== undefined && num < field.min) {
          setErrorMsg(`"${field.label}" mestilah sekurang-kurangnya ${field.min}.`);
          return;
        }
        if (field.max !== undefined && num > field.max) {
          setErrorMsg(`"${field.label}" tidak boleh melebihi ${field.max}.`);
          return;
        }
      }
      if (field.pattern && strVal !== '') {
        const re = new RegExp(field.pattern);
        if (!re.test(strVal)) {
          setErrorMsg(field.patternMessage || `Format "${field.label}" tidak sah.`);
          return;
        }
      }

      if (field.type === 'number' && field.nullable && strVal === '') {
        payload[field.name] = null;
      } else {
        payload[field.name] = rawVal ?? '';
      }
    }

    // Extra validation for Program date range
    if (values.tarikhMula && values.tarikhTamat) {
      if (String(values.tarikhTamat) < String(values.tarikhMula)) {
        setErrorMsg('Tarikh Tamat tidak boleh lebih awal daripada Tarikh Mula.');
        return;
      }
    }

    try {
      await onSubmit(payload);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan rekod. Sila semak data dan cuba semula.'
      );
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
            if (!saving) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="generic-form-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: 0.22, ease: PREMIUM_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="glass-modal w-full max-w-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-auto"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3
                id="generic-form-title"
                className="text-lg font-semibold text-slate-900 dark:text-slate-100"
              >
                {title}
              </h3>
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                aria-label="Tutup borang"
                className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="divide-y divide-slate-200 dark:divide-slate-800">
              <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[70vh] overflow-y-auto">
                {errorMsg && (
                  <div
                    role="alert"
                    className="sm:col-span-2 p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-300"
                  >
                    {errorMsg}
                  </div>
                )}

                {fields.map((field) => {
                  const inputId = `field-${field.name}`;
                  const val = values[field.name] ?? '';
                  const spanClass = field.colSpan === 2 ? 'sm:col-span-2' : 'sm:col-span-1';

                  return (
                    <div key={field.name} className={`contents`}>
                      <div className={`space-y-1.5 ${spanClass}`}>
                        <label
                          htmlFor={inputId}
                          className="block text-sm font-medium text-slate-700 dark:text-slate-200"
                        >
                          {field.label}
                          {field.required && (
                            <span
                              className="text-rose-600 dark:text-rose-400 ml-1"
                              aria-hidden="true"
                            >
                              *
                            </span>
                          )}
                        </label>

                        {field.type === 'select' ? (
                          <select
                            id={inputId}
                            value={String(val)}
                            onChange={(e) => handleChange(field.name, e.target.value)}
                            required={field.required}
                            className="w-full min-h-[42px] px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                          >
                            {field.options?.map((opt) => (
                              <option key={String(opt.value)} value={String(opt.value)}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        ) : field.type === 'textarea' ? (
                          <textarea
                            id={inputId}
                            rows={3}
                            value={String(val)}
                            onChange={(e) => handleChange(field.name, e.target.value)}
                            placeholder={field.placeholder}
                            maxLength={field.maxLength}
                            required={field.required}
                            className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                          />
                        ) : (
                          <input
                            id={inputId}
                            type={field.type}
                            value={String(val)}
                            onChange={(e) => handleChange(field.name, e.target.value)}
                            placeholder={field.placeholder}
                            maxLength={field.maxLength}
                            min={field.min}
                            max={field.max}
                            step={field.step}
                            required={field.required}
                            className="w-full min-h-[42px] px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                          />
                        )}

                        {field.helperText && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {field.helperText}
                          </p>
                        )}
                      </div>

                      {field.name === 'statusPBS' && stpmPreview && (
                        <div className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/70 p-3.5 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                              <Calculator
                                className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400"
                                aria-hidden="true"
                              />
                              Pratonton Kiraan STPM Seni Visual (970)
                            </span>
                            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              {stpmPreview.bilKertasDiisi === 0
                                ? 'Tiada markah diisi'
                                : stpmPreview.isLengkap
                                  ? 'Lengkap 3/3 kertas (40/30/30)'
                                  : `Anggaran ${stpmPreview.bilKertasDiisi}/3 kertas dinormalkan`}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 border-t border-slate-200/80 dark:border-slate-800">
                            <div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                Skor Berwajaran
                              </p>
                              <p className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                                {stpmPreview.markahKeseluruhan === null
                                  ? '-'
                                  : `${stpmPreview.markahKeseluruhan.toFixed(1)}%`}
                              </p>
                            </div>
                            <div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                Gred STPM
                              </p>
                              <p
                                className={`text-base font-bold font-mono tabular-nums ${getPreviewGradeTone(stpmPreview.gredSTPM)}`}
                              >
                                {stpmPreview.gredSTPM}
                              </p>
                            </div>
                            <div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                NGMP
                              </p>
                              <p className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                                {stpmPreview.gredSTPM === 'TH'
                                  ? '-'
                                  : stpmPreview.ngmp.toFixed(2)}
                              </p>
                            </div>
                            <div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                Taraf
                              </p>
                              <p
                                className={`text-sm font-semibold mt-0.5 ${getPreviewGradeTone(stpmPreview.gredSTPM)}`}
                              >
                                {stpmPreview.taraf}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-end gap-3 px-6 py-4 bg-slate-50 dark:bg-slate-900/50">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={saving}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  {saving ? 'Menyimpan...' : 'Simpan Rekod'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
