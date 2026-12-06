import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatRM } from '../config/modules';
import {
  AnimatedNumber,
  PREMIUM_EASE,
  SpotlightCard,
  StudioPanel,
  StudioTooltipContainer,
} from './MotionPrimitives';
import type { KewanganRecord } from '../types/panitia';

interface KewanganSummaryAndChartProps {
  records: KewanganRecord[];
}

const BULAN_LABELS = [
  'Jan',
  'Feb',
  'Mac',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Ogo',
  'Sep',
  'Okt',
  'Nov',
  'Dis',
];

const CAT_COLORS: Record<string, string> = {
  'Bahan seni': '#2563EB',
  Program: '#C026D3',
  Peralatan: '#D97706',
  'Lain-lain': '#059669',
};

type ViewMode = 'bar' | 'area' | 'kategori';

export function KewanganSummaryAndChart({ records }: KewanganSummaryAndChartProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('bar');

  const { totalTerimaan, totalBelanja, baki, burnPct, monthlyData, categoryData } = useMemo(() => {
    let terimaan = 0;
    let belanja = 0;
    const months = BULAN_LABELS.map((bulan) => ({
      bulan,
      Terimaan: 0,
      Belanja: 0,
    }));
    const catTotals: Record<string, number> = {
      'Bahan seni': 0,
      Program: 0,
      Peralatan: 0,
      'Lain-lain': 0,
    };

    for (const rec of records) {
      const amaun = Number(rec.amaun) || 0;
      if (rec.jenis === 'Terimaan') {
        terimaan += amaun;
      } else {
        belanja += amaun;
        catTotals[rec.kategori] = (catTotals[rec.kategori] ?? 0) + amaun;
      }

      if (/^\d{4}-\d{2}-\d{2}$/.test(rec.tarikh)) {
        const monthIdx = parseInt(rec.tarikh.slice(5, 7), 10) - 1;
        if (monthIdx >= 0 && monthIdx < 12) {
          if (rec.jenis === 'Terimaan') {
            months[monthIdx].Terimaan += amaun;
          } else {
            months[monthIdx].Belanja += amaun;
          }
        }
      }
    }

    const cats = Object.entries(catTotals)
      .map(([name, value]) => ({
        name,
        value: Math.round(value * 100) / 100,
        color: CAT_COLORS[name] ?? '#64748b',
        pct: belanja > 0 ? Math.round((value / belanja) * 100) : 0,
      }))
      .sort((a, b) => b.value - a.value);

    return {
      totalTerimaan: terimaan,
      totalBelanja: belanja,
      baki: terimaan - belanja,
      burnPct: terimaan > 0 ? Math.min(100, Math.round((belanja / terimaan) * 100)) : 0,
      monthlyData: months,
      categoryData: cats,
    };
  }, [records]);

  const nonZeroCategories = categoryData.filter((c) => c.value > 0);

  return (
    <div className="space-y-6">
      {/* Spotlight Financial Totals Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SpotlightCard tone="emerald" delay={0.02} className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Jumlah Terimaan
          </p>
          <AnimatedNumber
            value={totalTerimaan}
            format={formatRM}
            className="block text-2xl font-bold text-emerald-700 dark:text-emerald-400 font-mono-tabular tabular-nums mt-1.5"
          />
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Peruntukan PCG & sumbangan diterima
          </p>
        </SpotlightCard>

        <SpotlightCard tone="magenta" delay={0.06} className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Jumlah Belanja
          </p>
          <AnimatedNumber
            value={totalBelanja}
            format={formatRM}
            className="block text-2xl font-bold text-fuchsia-700 dark:text-fuchsia-400 font-mono-tabular tabular-nums mt-1.5"
          />
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {burnPct}% daripada jumlah terimaan
          </p>
        </SpotlightCard>

        <SpotlightCard tone={baki >= 0 ? 'blue' : 'rose'} delay={0.1} className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Baki Semasa Unit
          </p>
          <AnimatedNumber
            value={baki}
            format={formatRM}
            className={`block text-2xl font-bold font-mono-tabular tabular-nums mt-1.5 ${
              baki >= 0
                ? 'text-blue-700 dark:text-blue-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          />
          <div className="mt-2 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(0, 100 - burnPct)}%` }}
              transition={{ duration: 0.6, ease: PREMIUM_EASE }}
              className={`h-full rounded-full ${baki >= 0 ? 'bg-blue-600' : 'bg-rose-600'}`}
            />
          </div>
        </SpotlightCard>
      </div>

      {/* Interactive Chart Panel */}
      <StudioPanel delay={0.12} className="p-5 no-print">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {viewMode === 'kategori'
                ? 'Pecahan Perbelanjaan Mengikut Kategori'
                : 'Carta Terimaan dan Belanja Mengikut Bulan'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pecahan bulanan aliran tunai Unit Seni Visual (RM)
            </p>
          </div>

          <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900/90 self-start">
            {(
              [
                { id: 'bar', label: 'Bar Bulanan' },
                { id: 'area', label: 'Trend Kawasan' },
                { id: 'kategori', label: 'Kategori' },
              ] as { id: ViewMode; label: string }[]
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setViewMode(mode.id)}
                className={`relative px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  viewMode === mode.id
                    ? 'text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {viewMode === mode.id && (
                  <motion.span
                    layoutId="kewangan-chart-mode"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 bg-white dark:bg-slate-800 rounded-md shadow-xs"
                  />
                )}
                <span className="relative z-10">{mode.label}</span>
              </button>
            ))}
          </div>
        </div>

        {viewMode === 'kategori' ? (
          nonZeroCategories.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              Belum ada rekod perbelanjaan untuk dianalisis mengikut kategori.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              <div className="md:col-span-5 h-60 relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={nonZeroCategories}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={88}
                      paddingAngle={3}
                      animationDuration={450}
                    >
                      {nonZeroCategories.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} stroke="transparent" />
                      ))}
                    </Pie>
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const row = payload[0].payload as (typeof nonZeroCategories)[number];
                        return (
                          <StudioTooltipContainer
                            label={row.name}
                            rows={[
                              {
                                name: 'Amaun',
                                value: `${formatRM(row.value)} (${row.pct}%)`,
                                color: row.color,
                              },
                            ]}
                          />
                        );
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Belanja</span>
                  <span className="text-sm font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
                    {formatRM(totalBelanja)}
                  </span>
                </div>
              </div>

              <div className="md:col-span-7 space-y-3.5">
                {categoryData.map((cat) => (
                  <div key={cat.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        {cat.name}
                      </span>
                      <span className="font-mono-tabular text-slate-700 dark:text-slate-300">
                        {formatRM(cat.value)} · {cat.pct}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${cat.pct}%` }}
                        transition={{ duration: 0.5, ease: PREMIUM_EASE }}
                        className="h-full rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {viewMode === 'bar' ? (
                <BarChart data={monthlyData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(148, 163, 184, 0.22)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="bulan"
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `RM${v}`}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(148,163,184,0.1)' }}
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      return (
                        <StudioTooltipContainer
                          label={`Bulan ${label}`}
                          rows={payload.map((p) => ({
                            name: String(p.name),
                            value: formatRM(Number(p.value ?? 0)),
                            color: String(p.color),
                          }))}
                        />
                      );
                    }}
                  />
                  <Bar
                    dataKey="Terimaan"
                    fill="#059669"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={28}
                    animationDuration={450}
                  />
                  <Bar
                    dataKey="Belanja"
                    fill="#C026D3"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={28}
                    animationDuration={450}
                  />
                </BarChart>
              ) : (
                <AreaChart data={monthlyData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                  <defs>
                    <linearGradient id="kewGradTerimaan" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="kewGradBelanja" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#C026D3" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#C026D3" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(148, 163, 184, 0.22)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="bulan"
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `RM${v}`}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      return (
                        <StudioTooltipContainer
                          label={`Bulan ${label}`}
                          rows={payload.map((p) => ({
                            name: String(p.name),
                            value: formatRM(Number(p.value ?? 0)),
                            color: String(p.color),
                          }))}
                        />
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="Terimaan"
                    stroke="#059669"
                    strokeWidth={2.3}
                    fill="url(#kewGradTerimaan)"
                    activeDot={{ r: 5 }}
                    animationDuration={450}
                  />
                  <Area
                    type="monotone"
                    dataKey="Belanja"
                    stroke="#C026D3"
                    strokeWidth={2.3}
                    fill="url(#kewGradBelanja)"
                    activeDot={{ r: 5 }}
                    animationDuration={450}
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        )}
      </StudioPanel>
    </div>
  );
}
