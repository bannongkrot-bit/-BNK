import React from 'react';
import { BmiStandard } from '../types/health';
import { classifyBmi, getBmiSegments, getHealthyWeightRange } from '../utils/bmi';

interface BmiSpectrumProps {
  weightKg: number | null;
  heightCm: number | null;
  bmi: number | null;
  standard: BmiStandard;
  onChangeStandard: (std: BmiStandard) => void;
}

export const BmiSpectrum: React.FC<BmiSpectrumProps> = ({
  weightKg,
  heightCm,
  bmi,
  standard,
  onChangeStandard,
}) => {
  const segments = getBmiSegments(standard);
  const classification = bmi !== null ? classifyBmi(bmi, standard) : null;
  const healthyRange =
    heightCm !== null ? getHealthyWeightRange(heightCm, standard) : null;

  const minScale = 14;
  const maxScale = 36;
  const markerPercent =
    bmi !== null
      ? Math.min(100, Math.max(0, ((bmi - minScale) / (maxScale - minScale)) * 100))
      : null;

  return (
    <section
      id="bmi-guide"
      aria-label="เกณฑ์ดัชนีมวลกาย"
      className="rounded-3xl border border-stone-200/80 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-stone-800">
            เกณฑ์ดัชนีมวลกาย (BMI)
          </h2>
          <p className="mt-0.5 text-sm text-stone-500">
            เช็กความสมดุลของน้ำหนักเทียบกับส่วนสูงอย่างอ่อนโยน
          </p>
        </div>

        <div
          role="tablist"
          aria-label="เลือกเกณฑ์การประเมิน BMI"
          className="inline-flex self-start rounded-xl bg-stone-100 p-1 sm:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={standard === 'asian'}
            onClick={() => onChangeStandard('asian')}
            className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              standard === 'asian'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            เกณฑ์เอเชีย (กรมอนามัย)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={standard === 'who'}
            onClick={() => onChangeStandard('who')}
            className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              standard === 'who'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            เกณฑ์สากล (WHO)
          </button>
        </div>
      </div>

      {/* Spectrum Bar */}
      <div className="mt-6">
        <div className="relative pt-8">
          {markerPercent !== null && bmi !== null && (
            <div
              className="absolute top-0 -translate-x-1/2 flex flex-col items-center transition-all duration-200"
              style={{ left: `${markerPercent}%` }}
            >
              <span className="whitespace-nowrap rounded-lg bg-stone-800 px-2.5 py-0.5 font-mono text-xs font-semibold text-white tabular-nums shadow-xs">
                {bmi.toFixed(1)}
              </span>
              <span
                aria-hidden="true"
                className="h-0 w-0 border-x-4 border-t-4 border-x-transparent border-t-stone-800"
              />
            </div>
          )}

          <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-stone-100 p-0.5">
            {segments.map((seg) => {
              const widthPct = ((seg.max - seg.min) / (maxScale - minScale)) * 100;
              return (
                <div
                  key={seg.key}
                  style={{ width: `${widthPct}%` }}
                  className={`${seg.color} first:rounded-l-full last:rounded-r-full border-r border-white last:border-r-0`}
                  title={`${seg.label} (${seg.range})`}
                />
              );
            })}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:items-center sm:justify-between">
            {segments.map((seg) => (
              <div key={seg.key} className="flex items-center gap-1.5 text-xs text-stone-600">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-sm ${seg.color}`} aria-hidden="true" />
                <span className="font-medium text-stone-800">{seg.label}</span>
                <span className="font-mono text-stone-400 tabular-nums">{seg.range}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Interpretation & Healthy Weight Range */}
      <div className="mt-5 grid grid-cols-1 gap-4 rounded-2xl bg-[#FFFBF7] p-4 border border-stone-200/70 sm:grid-cols-2">
        <div>
          <span className="text-xs font-medium text-stone-500">ผลการประเมินปัจจุบัน</span>
          {classification && bmi !== null ? (
            <div className="mt-1">
              <p className={`text-sm font-semibold ${classification.textColorClass}`}>
                {classification.label} (BMI {bmi.toFixed(1)})
              </p>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">
                {classification.description}
              </p>
            </div>
          ) : (
            <p className="mt-1 text-sm text-stone-400">
              บันทึกน้ำหนักและส่วนสูงเพื่อดูคำแนะนำเฉพาะคุณ
            </p>
          )}
        </div>

        <div>
          <span className="text-xs font-medium text-stone-500">
            ช่วงน้ำหนักสมส่วนสำหรับส่วนสูงของคุณ
          </span>
          {healthyRange && heightCm !== null && healthyRange.maxKg > 0 ? (
            <div className="mt-1">
              <p className="font-mono text-sm font-semibold text-stone-800 tabular-nums">
                {healthyRange.minKg.toFixed(1)} – {healthyRange.maxKg.toFixed(1)} กก.
              </p>
              <p className="mt-1 text-xs leading-relaxed text-stone-600 tabular-nums">
                อ้างอิงจากส่วนสูง {heightCm.toFixed(1)} ซม.{' '}
                {weightKg !== null && weightKg > healthyRange.maxKg
                  ? `(สูงกว่าเกณฑ์บน ${(weightKg - healthyRange.maxKg).toFixed(1)} กก.)`
                  : weightKg !== null && weightKg < healthyRange.minKg
                  ? `(ต่ำกว่าเกณฑ์ล่าง ${(healthyRange.minKg - weightKg).toFixed(1)} กก.)`
                  : weightKg !== null
                  ? '(อยู่ในช่วงน้ำหนักที่พอดีเลย)'
                  : ''}
              </p>
            </div>
          ) : (
            <p className="mt-1 text-sm text-stone-400">
              ระบุส่วนสูงเพื่อคำนวณช่วงน้ำหนักที่เหมาะสม
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
