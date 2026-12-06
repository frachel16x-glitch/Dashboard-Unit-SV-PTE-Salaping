import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowDownUp,
  Download,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
} from 'lucide-react';
import type { ModuleConfig } from '../config/modules';
import type { BaseAuditFields, UserRole } from '../types/panitia';
import { SchoolBadge } from './SchoolBadge';

interface GenericDataTableProps<T extends BaseAuditFields> {
  config: ModuleConfig<T>;
  data: T[];
  loading: boolean;
  userRole: UserRole;
  currentUid: string;
  academicYearLabel: string;
  extraToolbarActions?: ReactNode;
  topSlot?: ReactNode;
  onAdd: () => void;
  onEdit: (item: T) => void;
  onDelete: (item: T) => void;
  renderCell?: (item: T, key: keyof T & string) => ReactNode;
}

export function GenericDataTable<T extends BaseAuditFields>({
  config,
  data,
  loading,
  userRole,
  currentUid,
  academicYearLabel,
  extraToolbarActions,
  topSlot,
  onAdd,
  onEdit,
  onDelete,
  renderCell,
}: GenericDataTableProps<T>) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [sortKey, setSortKey] = useState<keyof T & string>(config.defaultSortKey);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(config.defaultSortDir);

  const canCreate = userRole === 'admin' || userRole === 'guru';

  const canModifyRow = (row: T): boolean => {
    if (userRole === 'admin') return true;
    if (userRole === 'guru') return row.createdBy === currentUid;
    return false;
  };

  const filteredData = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = data.filter((item) => {
      for (const filter of config.filters) {
        const selected = filterValues[filter.key];
        if (selected && selected !== '__all__') {
          if (String(item[filter.key]) !== selected) {
            return false;
          }
        }
      }

      if (q) {
        const matched = config.searchKeys.some((key) =>
          String(item[key] ?? '')
            .toLowerCase()
            .includes(q)
        );
        if (!matched) return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      const valA = a[sortKey];
      const valB = b[sortKey];
      const aEmpty = valA === null || valA === undefined || valA === '';
      const bEmpty = valB === null || valB === undefined || valB === '';
      if (aEmpty && bEmpty) return 0;
      if (aEmpty) return 1;
      if (bEmpty) return -1;
      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortDir === 'asc' ? valA - valB : valB - valA;
      }
      const strA = String(valA).toLowerCase();
      const strB = String(valB).toLowerCase();
      return sortDir === 'asc'
        ? strA.localeCompare(strB, 'ms')
        : strB.localeCompare(strA, 'ms');
    });
  }, [data, searchQuery, filterValues, sortKey, sortDir, config]);

  const handleSort = (key: keyof T & string) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const handleExportCsv = () => {
    const headers = config.columns.map((c) => `"${c.label.replace(/"/g, '""')}"`);
    const rows = filteredData.map((row) =>
      config.columns
        .map((col) => {
          const val = col.csvValue ? col.csvValue(row) : row[col.key];
          return `"${String(val ?? '').replace(/"/g, '""')}"`;
        })
        .join(',')
    );
    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `panitia-psv-${config.id}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Print-only Official School Header */}
      <div className="hidden print-only border-b-2 border-slate-900 pb-3 mb-4">
        <div className="flex items-center gap-4">
          <SchoolBadge className="w-16 h-16" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              PTE SMK Salaping, Peti Surat 550, 89108 Kota Marudu, Sabah
            </p>
            <h1 className="text-xl font-bold text-slate-900 mt-0.5">
              {config.title} — Tahun Akademik {academicYearLabel}
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              Pengurusan Unit Seni Visual · Dicetak pada {new Date().toLocaleDateString('ms-MY')} · Jumlah rekod: {filteredData.length}
            </p>
          </div>
        </div>
      </div>

      {/* Module Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 no-print">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {config.title}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {config.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {extraToolbarActions}

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredData.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/80 disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Eksport CSV
          </button>

          <button
            type="button"
            onClick={handlePrint}
            disabled={filteredData.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/80 disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            Cetak
          </button>

          {canCreate && (
            <button
              type="button"
              onClick={onAdd}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {config.addButtonLabel}
            </button>
          )}
        </div>
      </div>

      {/* Optional module-specific summary or chart slot */}
      {topSlot}

      {/* Search and Filter Bar */}
      <div className="studio-panel bg-white/82 dark:bg-[#0C1322]/78 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/60 rounded-xl p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3 no-print">
        <div className="relative flex-1 min-w-[220px]">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor={`search-${config.id}`} className="sr-only">
            {config.searchPlaceholder}
          </label>
          <input
            id={`search-${config.id}`}
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={config.searchPlaceholder}
            className="glass-control w-full min-h-[40px] pl-9 pr-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {config.filters.map((filter) => (
            <div key={filter.key} className="min-w-[150px]">
              <label htmlFor={`filter-${config.id}-${filter.key}`} className="sr-only">
                {filter.label}
              </label>
              <select
                id={`filter-${config.id}-${filter.key}`}
                value={filterValues[filter.key] ?? '__all__'}
                onChange={(e) =>
                  setFilterValues((prev) => ({ ...prev, [filter.key]: e.target.value }))
                }
                className="glass-control w-full min-h-[40px] px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="__all__">{filter.allLabel}</option>
                {filter.options.map((opt) => (
                  <option key={String(opt.value)} value={String(opt.value)}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          ))}

          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums px-1 whitespace-nowrap">
            {filteredData.length} rekod
          </span>
        </div>
      </div>

      {/* Table Surface */}
      <div className="studio-panel bg-white/82 dark:bg-[#0C1322]/78 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/60 rounded-xl overflow-hidden print-table-wrap">
        {loading ? (
          <div className="p-6 space-y-3" aria-busy="true" aria-label="Memuatkan data">
            {[1, 2, 3, 4, 5].map((idx) => (
              <div
                key={idx}
                className="h-10 rounded-lg bg-slate-100 dark:bg-slate-800/70 animate-pulse"
              />
            ))}
          </div>
        ) : filteredData.length === 0 ? (
          <div className="px-6 py-14 text-center space-y-3">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {config.emptyTitle}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
              {config.emptyMessage}
            </p>
            {canCreate && data.length === 0 && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onAdd}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  {config.addButtonLabel}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60">
                  {config.columns.map((col) => (
                    <th
                      key={col.key}
                      scope="col"
                      className={`px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap ${
                        col.align === 'right'
                          ? 'text-right'
                          : col.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                      }`}
                    >
                      {col.sortable ? (
                        <button
                          type="button"
                          onClick={() => handleSort(col.key)}
                          className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white focus-visible:outline-none focus-visible:underline"
                        >
                          <span>{col.label}</span>
                          <ArrowDownUp className="w-3.5 h-3.5 opacity-60 no-print" aria-hidden="true" />
                        </button>
                      ) : (
                        col.label
                      )}
                    </th>
                  ))}
                  {userRole !== 'lihat' && (
                    <th
                      scope="col"
                      className="px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 text-right whitespace-nowrap no-print"
                    >
                      Tindakan
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-sm">
                {filteredData.map((row) => {
                  const editable = canModifyRow(row);
                  return (
                    <tr
                      key={row.id}
                      className="hover:bg-slate-50/90 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {config.columns.map((col) => (
                        <td
                          key={col.key}
                          className={`px-4 py-3 text-slate-800 dark:text-slate-200 align-middle ${
                            col.align === 'right'
                              ? 'text-right'
                              : col.align === 'center'
                                ? 'text-center'
                                : 'text-left'
                          } ${col.mono ? 'font-mono-tabular tabular-nums text-[13px]' : ''}`}
                        >
                          {renderCell
                            ? renderCell(row, col.key)
                            : col.render
                              ? col.render(row)
                              : String(row[col.key] ?? '-')}
                        </td>
                      ))}

                      {userRole !== 'lihat' && (
                        <td className="px-4 py-3 text-right whitespace-nowrap no-print">
                          {editable ? (
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => onEdit(row)}
                                aria-label={`Sunting ${config.singularLabel}`}
                                title="Sunting rekod"
                                className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDelete(row)}
                                aria-label={`Padam ${config.singularLabel}`}
                                title="Padam rekod"
                                className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 dark:text-slate-500">
                              Milik {row.createdByName.split(' ')[0]}
                            </span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
