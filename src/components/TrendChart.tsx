import React, { useMemo, useState } from 'react';
import { TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { MeasurementEntry, MetricTab, TimeRange } from '../types/health';
import { calculateBmi, formatThaiDate, sortEntriesAscending } from '../utils/bmi';

interface TrendChartProps {
  entries: MeasurementEntry[];
  targetWeightKg: number | null;
  studentName?: string;
}

const METRIC_OPTIONS: Array<{ id: MetricTab; label: string; unit: string }> = [
  { id: 'weight', label: 'น้ำหนัก', unit: 'กก.' },
  { id: 'height', label: 'ส่วนสูง', unit: 'ซม.' },
  { id: 'bmi', label: 'ค่า BMI', unit: '' },
];

const RANGE_OPTIONS: Array<{ id: TimeRange; label: string; days: number | null }> = [
  { id: '7d', label: '7 วัน', days: 7 },
  { id: '30d', label: '30 วัน', days: 30 },
  { id: '90d', label: '90 วัน', days: 90 },
  { id: 'all', label: 'ทั้งหมด', days: null },
];

const MS_PER_DAY = 86_400_000;

function parseEntryTimestamp(date: string, time: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = (time || '00:00').split(':').map(Number);
  if (!y || !m || !d) return Date.now();
  return new Date(y, m - 1, d, hh || 0, mm || 0).getTime();
}

function formatTimestampShortThai(ms: number): string {
  return new Intl.DateTimeFormat('th-TH', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(ms));
}

export const TrendChart: React.FC<TrendChartProps> = ({
  entries,
  targetWeightKg,
  studentName,
}) => {
  const [metric, setMetric] = useState<MetricTab>('weight');
  const [range, setRange] = useState<TimeRange>('30d');
  const [showProjectedTrend, setShowProjectedTrend] = useState<boolean>(true);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const allSortedAsc = useMemo(() => sortEntriesAscending(entries), [entries]);

  const filteredData = useMemo(() => {
    if (allSortedAsc.length === 0) return [];

    const selectedRange = RANGE_OPTIONS.find((r) => r.id === range);
    if (!selectedRange?.days) return allSortedAsc;

    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - selectedRange.days);
    const cutoffIso = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, '0')}-${String(
      cutoff.getDate()
    ).padStart(2, '0')}`;

    const withinRange = allSortedAsc.filter((e) => e.date >= cutoffIso);
    return withinRange.length > 0 ? withinRange : allSortedAsc.slice(-5);
  }, [allSortedAsc, range]);

  const points = useMemo(() => {
    return filteredData.map((entry) => {
      const bmi = calculateBmi(entry.weightKg, entry.heightCm);
      const value =
        metric === 'weight'
          ? entry.weightKg
          : metric === 'height'
          ? entry.heightCm
          : bmi;
      const timestamp = parseEntryTimestamp(entry.date, entry.time);
      return {
        entry,
        bmi,
        value,
        timestamp,
      };
    });
  }, [filteredData, metric]);

  // Linear regression on the last 5 weight entries (in days)
  const projection = useMemo(() => {
    if (metric !== 'weight' || allSortedAsc.length < 2) return null;

    const recent5 = allSortedAsc.slice(-5);
    const timestamps = recent5.map((e) => parseEntryTimestamp(e.date, e.time));
    const t0 = timestamps[0];
    const xs = timestamps.map((t) => (t - t0) / MS_PER_DAY);
    const ys = recent5.map((e) => e.weightKg);

    const n = xs.length;
    const meanX = xs.reduce((a, b) => a + b, 0) / n;
    const meanY = ys.reduce((a, b) => a + b, 0) / n;

    let ssXX = 0;
    let ssXY = 0;
    for (let i = 0; i < n; i++) {
      const dx = xs[i] - meanX;
      const dy = ys[i] - meanY;
      ssXX += dx * dx;
      ssXY += dx * dy;
    }

    if (ssXX < 1e-6) return null;

    const slopePerDay = ssXY / ssXX;
    const intercept = meanY - slopePerDay * meanX;
    const weeklyRate = slopePerDay * 7;

    const lastIndex = n - 1;
    const tLast = timestamps[lastIndex];
    const xLast = xs[lastIndex];
    const lastActualWeight = ys[lastIndex];

    const projectionDays = range === '7d' ? 7 : range === '30d' ? 14 : 21;
    const tFuture = tLast + projectionDays * MS_PER_DAY;
    const xFuture = xLast + projectionDays;

    const startFitWeight = Math.max(5, intercept);
    const lastFitWeight = Math.max(5, slopePerDay * xLast + intercept);
    const endProjectedWeight = Math.max(5, slopePerDay * xFuture + intercept);

    let targetInsight = '';
    let isOnTrack: boolean | null = null;

    if (targetWeightKg !== null) {
      const diff = lastActualWeight - targetWeightKg;
      if (Math.abs(diff) < 0.1) {
        targetInsight = 'น้ำหนักปัจจุบันถึงเป้าหมายที่ตั้งไว้แล้ว';
        isOnTrack = true;
      } else {
        const movingTowardTarget =
          (diff > 0 && slopePerDay < -0.005) || (diff < 0 && slopePerDay > 0.005);

        if (movingTowardTarget) {
          isOnTrack = true;
          const xTarget = (targetWeightKg - intercept) / slopePerDay;
          const daysRemaining = Math.ceil(xTarget - xLast);
          if (daysRemaining <= 0) {
            targetInsight = `แนวโน้มกำลังเข้าใกล้เป้าหมาย (${
              weeklyRate > 0 ? '+' : ''
            }${weeklyRate.toFixed(2)} กก./สัปดาห์)`;
          } else if (daysRemaining <= 365) {
            const etaMs = tLast + daysRemaining * MS_PER_DAY;
            targetInsight = `ตามแนวโน้มปัจจุบัน คาดว่าจะถึงเป้า ${targetWeightKg.toFixed(
              1
            )} กก. ในอีก ~${daysRemaining} วัน (${formatTimestampShortThai(etaMs)})`;
          } else {
            targetInsight = `กำลังขยับเข้าหาเป้าหมายอย่างต่อเนื่อง (${
              weeklyRate > 0 ? '+' : ''
            }${weeklyRate.toFixed(2)} กก./สัปดาห์)`;
          }
        } else if (Math.abs(slopePerDay) <= 0.005) {
          isOnTrack = false;
          targetInsight = `แนวโน้มช่วง 5 ครั้งล่าสุดค่อนข้างคงที่ (เป้าหมาย ${targetWeightKg.toFixed(
            1
          )} กก.)`;
        } else {
          isOnTrack = false;
          targetInsight = `แนวโน้ม${
            weeklyRate > 0 ? 'เพิ่มขึ้น' : 'ลดลง'
          } ${Math.abs(weeklyRate).toFixed(2)} กก./สัปดาห์ (สวนทางกับเป้าหมาย ${targetWeightKg.toFixed(
            1
          )} กก.)`;
        }
      }
    }

    return {
      sampleCount: n,
      tStart: t0,
      tLast,
      tFuture,
      projectionDays,
      startFitWeight,
      lastFitWeight,
      endProjectedWeight,
      slopePerDay,
      weeklyRate,
      targetInsight,
      isOnTrack,
    };
  }, [metric, allSortedAsc, range, targetWeightKg]);

  const projectionActive = metric === 'weight' && showProjectedTrend && projection !== null;

  const activeMetricInfo = METRIC_OPTIONS.find((m) => m.id === metric)!;

  // Chart dimensions
  const width = 720;
  const height = 285;
  const padLeft = 48;
  const padRight = 24;
  const padTop = 26;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const { minVal, maxVal, yTicks } = useMemo(() => {
    if (points.length === 0) {
      return { minVal: 0, maxVal: 100, yTicks: [0, 25, 50, 75, 100] };
    }
    const vals = points.map((p) => p.value);
    if (metric === 'weight' && targetWeightKg !== null) {
      vals.push(targetWeightKg);
    }
    if (projectionActive && projection) {
      vals.push(
        projection.startFitWeight,
        projection.lastFitWeight,
        projection.endProjectedWeight
      );
    }
    const rawMin = Math.min(...vals);
    const rawMax = Math.max(...vals);
    const span = Math.max(rawMax - rawMin, metric === 'height' ? 2 : 3);
    const padding = span * 0.18;
    const min = Math.max(0, Math.floor((rawMin - padding) * 2) / 2);
    const max = Math.ceil((rawMax + padding) * 2) / 2;
    const step = (max - min) / 4;
    const ticks = [0, 1, 2, 3, 4].map((i) => Number((min + step * i).toFixed(1)));
    return { minVal: min, maxVal: max, yTicks: ticks };
  }, [points, metric, targetWeightKg, projectionActive, projection]);

  const { minTime, maxTime } = useMemo(() => {
    if (points.length === 0) return { minTime: 0, maxTime: 1 };
    const firstT = points[0].timestamp;
    const lastT = points[points.length - 1].timestamp;
    const endT =
      projectionActive && projection ? Math.max(lastT, projection.tFuture) : lastT;
    return {
      minTime: firstT,
      maxTime: Math.max(endT, firstT + 1),
    };
  }, [points, projectionActive, projection]);

  const timeToX = (t: number): number => {
    if (points.length === 1 && !projectionActive) {
      return padLeft + plotW / 2;
    }
    const span = Math.max(maxTime - minTime, 1);
    return padLeft + ((t - minTime) / span) * plotW;
  };

  const valToY = (val: number): number => {
    const rangeY = Math.max(maxVal - minVal, 0.1);
    return padTop + plotH - ((val - minVal) / rangeY) * plotH;
  };

  const coords = points.map((p) => ({
    ...p,
    x: timeToX(p.timestamp),
    y: valToY(p.value),
  }));

  const linePath = useMemo(() => {
    if (coords.length === 0) return '';
    return coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
  }, [coords]);

  const areaPath = useMemo(() => {
    if (coords.length < 2) return '';
    const bottomY = padTop + plotH;
    return `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${bottomY} L ${coords[0].x.toFixed(
      1
    )} ${bottomY} Z`;
  }, [coords, linePath, plotH]);

  const targetY = useMemo(() => {
    if (metric !== 'weight' || targetWeightKg === null) return null;
    const y = valToY(targetWeightKg);
    if (y < padTop || y > padTop + plotH) return null;
    return y;
  }, [metric, targetWeightKg, minVal, maxVal, plotH]);

  const projectionCoords = useMemo(() => {
    if (!projectionActive || !projection) return null;
    const clampedStartT = Math.max(projection.tStart, minTime);
    const startX = timeToX(clampedStartT);
    const startOffsetDays = (clampedStartT - projection.tStart) / MS_PER_DAY;
    const startWeight = Math.max(
      5,
      projection.startFitWeight + projection.slopePerDay * startOffsetDays
    );
    const startY = valToY(startWeight);
    const lastX = timeToX(projection.tLast);
    const lastY = valToY(projection.lastFitWeight);
    const endX = timeToX(projection.tFuture);
    const endY = valToY(projection.endProjectedWeight);

    return {
      startX,
      startY,
      lastX,
      lastY,
      endX,
      endY,
    };
  }, [projectionActive, projection, minTime, maxTime, minVal, maxVal]);

  const activePoint =
    hoverIndex !== null && coords[hoverIndex]
      ? coords[hoverIndex]
      : coords.length > 0
      ? coords[coords.length - 1]
      : null;

  const minRecorded = points.length > 0 ? Math.min(...points.map((p) => p.value)) : null;
  const maxRecorded = points.length > 0 ? Math.max(...points.map((p) => p.value)) : null;
  const avgRecorded =
    points.length > 0
      ? points.reduce((sum, p) => sum + p.value, 0) / points.length
      : null;

  return (
    <section
      id="trends"
      aria-label="กราฟแนวโน้ม"
      className="rounded-3xl border border-stone-200/80 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-stone-800">กราฟแนวโน้ม</h2>
          <p className="mt-0.5 text-sm text-stone-500">
            {studentName
              ? `แนวโน้ม${activeMetricInfo.label}ของ ${studentName}`
              : `ดูการเปลี่ยนแปลงของ${activeMetricInfo.label}ในแต่ละช่วงเวลา`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Metric Segmented Control */}
          <div
            role="tablist"
            aria-label="เลือกค่าที่แสดงบนกราฟ"
            className="inline-flex items-center rounded-xl bg-stone-100 p-1"
          >
            {METRIC_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                role="tab"
                type="button"
                aria-selected={metric === opt.id}
                onClick={() => {
                  setMetric(opt.id);
                  setHoverIndex(null);
                }}
                className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  metric === opt.id
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Time Range Segmented Control */}
          <div
            role="tablist"
            aria-label="เลือกช่วงเวลา"
            className="inline-flex items-center rounded-xl bg-stone-100 p-1"
          >
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                role="tab"
                type="button"
                aria-selected={range === opt.id}
                onClick={() => {
                  setRange(opt.id);
                  setHoverIndex(null);
                }}
                className={`whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  range === opt.id
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Projected Trend Toggle (available on weight view with 2+ records) */}
          {metric === 'weight' && allSortedAsc.length >= 2 && (
            <button
              type="button"
              aria-pressed={showProjectedTrend}
              onClick={() => setShowProjectedTrend((v) => !v)}
              className={`whitespace-nowrap shrink-0 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                showProjectedTrend
                  ? 'border-sky-300 bg-sky-50 text-sky-800'
                  : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50 hover:text-stone-900'
              }`}
            >
              เส้นคาดการณ์
            </button>
          )}
        </div>
      </div>

      {/* Selected Point Summary Bar */}
      {activePoint && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#FFFBF7] px-4 py-2.5 text-xs border border-stone-200/60">
          <div className="flex flex-wrap items-center gap-3 text-stone-600">
            <span className="font-medium text-stone-800">
              {formatThaiDate(activePoint.entry.date)} · {activePoint.entry.time} น.
            </span>
            <span aria-hidden="true" className="text-stone-300">
              |
            </span>
            <span className="tabular-nums">
              น้ำหนัก{' '}
              <strong className="font-mono text-stone-800">
                {activePoint.entry.weightKg.toFixed(1)}
              </strong>{' '}
              กก.
            </span>
            <span aria-hidden="true" className="text-stone-300">
              ·
            </span>
            <span className="tabular-nums">
              ส่วนสูง{' '}
              <strong className="font-mono text-stone-800">
                {activePoint.entry.heightCm.toFixed(1)}
              </strong>{' '}
              ซม.
            </span>
            <span aria-hidden="true" className="text-stone-300">
              ·
            </span>
            <span className="tabular-nums">
              BMI <strong className="font-mono text-stone-800">{activePoint.bmi.toFixed(1)}</strong>
            </span>
          </div>

          {minRecorded !== null && maxRecorded !== null && avgRecorded !== null && (
            <div className="flex items-center gap-3 text-stone-500 tabular-nums">
              <span>ต่ำสุด {minRecorded.toFixed(1)}</span>
              <span>เฉลี่ย {avgRecorded.toFixed(1)}</span>
              <span>สูงสุด {maxRecorded.toFixed(1)}</span>
            </div>
          )}
        </div>
      )}

      {/* Chart Canvas */}
      <div className="mt-4">
        {points.length === 0 ? (
          <div className="flex h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-[#FFFBF7] px-4 text-center">
            <p className="text-sm font-medium text-stone-700">ยังไม่มีข้อมูลสำหรับแสดงกราฟ</p>
            <p className="mt-1 text-xs text-stone-500">
              บันทึกน้ำหนักและส่วนสูงในแบบฟอร์มด้านข้างเพื่อเริ่มต้นดูแนวโน้ม
            </p>
          </div>
        ) : (
          <div className="relative w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="h-auto w-full select-none"
              role="img"
              aria-label={`กราฟแนวโน้ม${activeMetricInfo.label}`}
              onMouseLeave={() => setHoverIndex(null)}
            >
              <defs>
                <linearGradient id="somdulAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0D9488" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#0D9488" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Shaded Future Projection Zone */}
              {projectionCoords && projection && (
                <g>
                  <rect
                    x={projectionCoords.lastX}
                    y={padTop}
                    width={Math.max(0, width - padRight - projectionCoords.lastX)}
                    height={plotH}
                    rx="8"
                    fill="#FFFBF7"
                  />
                  <line
                    x1={projectionCoords.lastX}
                    y1={padTop}
                    x2={projectionCoords.lastX}
                    y2={padTop + plotH}
                    stroke="#D6D3D1"
                    strokeWidth="1"
                  />
                  <text
                    x={(projectionCoords.lastX + projectionCoords.endX) / 2}
                    y={padTop + 13}
                    textAnchor="middle"
                    className="fill-stone-400 text-[10px] font-medium"
                  >
                    คาดการณ์ +{projection.projectionDays} วัน
                  </text>
                </g>
              )}

              {/* Horizontal Grid Lines & Y-axis Labels */}
              {yTicks.map((tick) => {
                const y = valToY(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={width - padRight}
                      y2={y}
                      stroke="#F5F5F4"
                      strokeWidth="1"
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-stone-400 font-mono text-[11px]"
                    >
                      {tick.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {/* Target Weight Line */}
              {targetY !== null && targetWeightKg !== null && (
                <g>
                  <line
                    x1={padLeft}
                    y1={targetY}
                    x2={width - padRight}
                    y2={targetY}
                    stroke="#E11D48"
                    strokeWidth="1.25"
                    strokeDasharray="4 4"
                    opacity="0.65"
                  />
                  <text
                    x={padLeft + 4}
                    y={targetY - 6}
                    textAnchor="start"
                    className="fill-rose-600 text-[11px] font-medium"
                  >
                    เป้าหมาย {targetWeightKg.toFixed(1)} กก.
                  </text>
                </g>
              )}

              {/* Area Fill */}
              {coords.length >= 2 && <path d={areaPath} fill="url(#somdulAreaFill)" />}

              {/* Line Stroke */}
              {coords.length >= 2 && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#0D9488"
                  strokeWidth="2.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Linear Regression Fit (over last 5 entries) & Projected Trend Line */}
              {projectionCoords && projection && (
                <g>
                  {/* Regression fit across the last 5 recorded entries */}
                  <line
                    x1={projectionCoords.startX}
                    y1={projectionCoords.startY}
                    x2={projectionCoords.lastX}
                    y2={projectionCoords.lastY}
                    stroke="#0284C7"
                    strokeWidth="1.5"
                    strokeDasharray="3 3"
                    opacity="0.55"
                  />
                  {/* Future Projected Trend extension */}
                  <line
                    x1={projectionCoords.lastX}
                    y1={projectionCoords.lastY}
                    x2={projectionCoords.endX}
                    y2={projectionCoords.endY}
                    stroke="#0284C7"
                    strokeWidth="2.25"
                    strokeDasharray="6 4"
                    strokeLinecap="round"
                  />
                  <circle
                    cx={projectionCoords.endX}
                    cy={projectionCoords.endY}
                    r="4.5"
                    fill="#FFFFFF"
                    stroke="#0284C7"
                    strokeWidth="2.25"
                  />
                  <text
                    x={projectionCoords.endX}
                    y={
                      projectionCoords.endY < padTop + 26
                        ? projectionCoords.endY + 18
                        : projectionCoords.endY - 10
                    }
                    textAnchor="end"
                    className="fill-sky-700 font-mono text-[11px] font-semibold"
                  >
                    {projection.endProjectedWeight.toFixed(1)} กก.
                  </text>
                </g>
              )}

              {/* Active Crosshair */}
              {activePoint && (
                <line
                  x1={activePoint.x}
                  y1={padTop}
                  x2={activePoint.x}
                  y2={padTop + plotH}
                  stroke="#A8A29E"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
              )}

              {/* X-axis Labels (spaced cleanly to prevent overlap) */}
              {coords.map((c, idx) => {
                const maxLabels = projectionActive ? 4 : 6;
                const step = Math.max(1, Math.ceil(coords.length / maxLabels));
                const showLabel =
                  idx === 0 || idx === coords.length - 1 || idx % step === 0;
                if (!showLabel) return null;
                if (idx !== coords.length - 1 && coords.length - 1 - idx < step * 0.6) {
                  return null;
                }
                return (
                  <text
                    key={c.entry.id}
                    x={c.x}
                    y={height - 10}
                    textAnchor="middle"
                    className="fill-stone-400 text-[11px]"
                  >
                    {formatThaiDate(c.entry.date, false)}
                  </text>
                );
              })}

              {/* Future End Date X-axis Label */}
              {projectionCoords && projection && (
                <text
                  x={projectionCoords.endX}
                  y={height - 10}
                  textAnchor="end"
                  className="fill-sky-700 text-[11px] font-medium"
                >
                  {formatTimestampShortThai(projection.tFuture)}
                </text>
              )}

              {/* Data Points + Hit Targets */}
              {coords.map((c, idx) => {
                const isActive =
                  hoverIndex === idx || (hoverIndex === null && idx === coords.length - 1);
                return (
                  <g key={c.entry.id}>
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={isActive ? 5.5 : 4}
                      fill={isActive ? '#0D9488' : '#FFFFFF'}
                      stroke="#0D9488"
                      strokeWidth={isActive ? 2.5 : 2}
                    />
                    <rect
                      x={c.x - 16}
                      y={padTop}
                      width={32}
                      height={plotH}
                      fill="transparent"
                      className="cursor-crosshair"
                      onMouseEnter={() => setHoverIndex(idx)}
                      onClick={() => setHoverIndex(idx)}
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>

      {/* Legend & Linear Regression Projection Summary */}
      {metric === 'weight' && points.length >= 2 && (
        <div className="mt-3 flex flex-col gap-2.5 border-t border-stone-100 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-4 text-xs text-stone-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full bg-teal-600" aria-hidden="true" />
              <span>น้ำหนักที่บันทึกจริง</span>
            </span>
            {projectionActive && projection && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-0.5 w-4 border-t-2 border-dashed border-sky-600"
                  aria-hidden="true"
                />
                <span>แนวโน้มคาดการณ์ ({projection.sampleCount} ครั้งล่าสุด)</span>
              </span>
            )}
            {targetWeightKg !== null && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-0.5 w-4 border-t border-dashed border-rose-600"
                  aria-hidden="true"
                />
                <span>เป้าหมาย</span>
              </span>
            )}
          </div>

          {projectionActive && projection && (
            <div className="flex items-center gap-2 text-xs">
              {projection.weeklyRate < -0.03 ? (
                <TrendingDown className="h-3.5 w-3.5 shrink-0 text-sky-700" aria-hidden="true" />
              ) : projection.weeklyRate > 0.03 ? (
                <TrendingUp className="h-3.5 w-3.5 shrink-0 text-sky-700" aria-hidden="true" />
              ) : (
                <Minus className="h-3.5 w-3.5 shrink-0 text-stone-500" aria-hidden="true" />
              )}
              <span
                className={`font-medium tabular-nums ${
                  projection.isOnTrack === true
                    ? 'text-teal-700'
                    : projection.isOnTrack === false
                    ? 'text-amber-700'
                    : 'text-stone-600'
                }`}
              >
                {projection.targetInsight ||
                  `อัตราเฉลี่ย ${
                    projection.weeklyRate > 0 ? '+' : ''
                  }${projection.weeklyRate.toFixed(2)} กก./สัปดาห์`}
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
};

