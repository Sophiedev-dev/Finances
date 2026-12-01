import React, { useState } from 'react';
import { formatXAF } from '../../utils/formatters';

interface BarSeriesItem {
  label: string;
  income?: number;
  expense: number;
  saved?: number;
}

export const MonthlyBarChart: React.FC<{
  data: BarSeriesItem[];
  hideSensitive?: boolean;
  showIncome?: boolean;
  showSaved?: boolean;
  height?: number;
}> = ({ data, hideSensitive = false, showIncome = true, showSaved = false, height = 220 }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="flex h-44 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        Aucune donnée sur cette période.
      </div>
    );
  }

  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.expense, showIncome ? d.income ?? 0 : 0, showSaved ? d.saved ?? 0 : 0))
  );

  const w = 720;
  const h = height;
  const padLeft = 10;
  const padRight = 10;
  const padTop = 20;
  const padBottom = 28;
  const chartW = w - padLeft - padRight;
  const chartH = h - padTop - padBottom;
  const slotW = chartW / data.length;

  return (
    <div className="w-full">
      <div className="relative">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto overflow-visible">
          {[0.25, 0.5, 0.75, 1].map((tick) => {
            const y = padTop + chartH * (1 - tick);
            return (
              <line
                key={tick}
                x1={padLeft}
                x2={w - padRight}
                y1={y}
                y2={y}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeDasharray="3 3"
              />
            );
          })}

          {data.map((item, idx) => {
            const centerX = padLeft + idx * slotW + slotW / 2;
            const barsCount = 1 + (showIncome ? 1 : 0) + (showSaved ? 1 : 0);
            const barWidth = Math.min(18, Math.max(4, (slotW * 0.65) / barsCount));
            const groupWidth = barWidth * barsCount + (barsCount - 1) * 3;
            let curX = centerX - groupWidth / 2;

            const incomeH = showIncome ? ((item.income ?? 0) / maxVal) * chartH : 0;
            const expenseH = (item.expense / maxVal) * chartH;
            const savedH = showSaved ? ((item.saved ?? 0) / maxVal) * chartH : 0;

            return (
              <g
                key={item.label}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={padLeft + idx * slotW}
                  y={padTop}
                  width={slotW}
                  height={chartH}
                  fill="transparent"
                />

                {showIncome && (
                  <>
                    <rect
                      x={curX}
                      y={padTop + chartH - incomeH}
                      width={barWidth}
                      height={Math.max(incomeH, 2)}
                      rx={3}
                      className="fill-emerald-500/85 dark:fill-emerald-400/85 transition-opacity"
                    />
                    {(() => {
                      curX += barWidth + 3;
                      return null;
                    })()}
                  </>
                )}

                <rect
                  x={curX}
                  y={padTop + chartH - expenseH}
                  width={barWidth}
                  height={Math.max(expenseH, 2)}
                  rx={3}
                  className="fill-rose-500/85 dark:fill-rose-400/85 transition-opacity"
                />

                {showSaved && (
                  <rect
                    x={curX + barWidth + 3}
                    y={padTop + chartH - savedH}
                    width={barWidth}
                    height={Math.max(savedH, 2)}
                    rx={3}
                    className="fill-sky-500/85 dark:fill-sky-400/85 transition-opacity"
                  />
                )}

                {(data.length <= 14 || idx % Math.ceil(data.length / 10) === 0) && (
                  <text
                    x={centerX}
                    y={h - 6}
                    textAnchor="middle"
                    className="fill-slate-500 dark:fill-slate-400 text-[10px]"
                  >
                    {item.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {hoveredIdx !== null && data[hoveredIdx] && (
          <div className="mt-2 flex flex-wrap items-center gap-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs">
            <span className="font-semibold text-slate-900 dark:text-slate-100">{data[hoveredIdx].label}</span>
            {showIncome && (
              <span className="text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
                Revenus : {formatXAF(data[hoveredIdx].income ?? 0, hideSensitive)}
              </span>
            )}
            <span className="text-rose-600 dark:text-rose-400 font-mono tabular-nums">
              Dépenses : {formatXAF(data[hoveredIdx].expense, false)}
            </span>
            {showSaved && (
              <span className="text-sky-600 dark:text-sky-400 font-mono tabular-nums">
                Épargne : {formatXAF(data[hoveredIdx].saved ?? 0, hideSensitive)}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
        {showIncome && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
            Revenus
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
          Dépenses
        </span>
        {showSaved && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-sky-500" />
            Épargne
          </span>
        )}
      </div>
    </div>
  );
};

export const CategoryDonutChart: React.FC<{
  items: { name: string; color: string; value: number; percentage: number }[];
}> = ({ items }) => {
  if (items.length === 0) {
    return (
      <div className="flex h-44 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        Aucune dépense enregistrée sur cette période.
      </div>
    );
  }

  const total = items.reduce((s, i) => s + i.value, 0);
  const topItems = items.slice(0, 6);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let accumulated = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative h-40 w-40 shrink-0">
        <svg viewBox="0 0 150 150" className="h-full w-full -rotate-90">
          <circle
            cx="75"
            cy="75"
            r={radius}
            fill="none"
            strokeWidth="18"
            className="stroke-slate-100 dark:stroke-slate-800"
          />
          {topItems.map((item) => {
            const fraction = total > 0 ? item.value / total : 0;
            const strokeLen = fraction * circumference;
            const dashOffset = -accumulated;
            accumulated += strokeLen;
            return (
              <circle
                key={item.name}
                cx="75"
                cy="75"
                r={radius}
                fill="none"
                stroke={item.color}
                strokeWidth="18"
                strokeDasharray={`${strokeLen} ${circumference}`}
                strokeDashoffset={dashOffset}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">Total</span>
          <span className="text-xs font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 px-2">
            {new Intl.NumberFormat('fr-FR').format(total)}
          </span>
          <span className="text-[10px] text-slate-400">XAF</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2">
        {topItems.map((item) => (
          <div key={item.name} className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ backgroundColor: item.color }} />
              <span className="truncate text-slate-700 dark:text-slate-300">{item.name}</span>
            </div>
            <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
              <span className="text-slate-500 dark:text-slate-400">{Math.round(item.percentage)} %</span>
              <span className="font-medium text-slate-900 dark:text-slate-100">{formatXAF(item.value)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
