import React, { useMemo } from 'react';
import { Heart, Ruler, Scale, Users } from 'lucide-react';
import { BmiStandard, MeasurementEntry, Student } from '../types/health';
import { calculateBmi, classifyBmi } from '../utils/bmi';
import { StudentSticker } from './StudentSticker';

interface ClassroomSummaryProps {
  filteredStudents: Student[];
  latestByStudentId: Map<string, MeasurementEntry>;
  bmiStandard: BmiStandard;
  filterLabel: string;
}

export const ClassroomSummary: React.FC<ClassroomSummaryProps> = ({
  filteredStudents,
  latestByStudentId,
  bmiStandard,
  filterLabel,
}) => {
  const stats = useMemo(() => {
    const total = filteredStudents.length;
    const males = filteredStudents.filter((s) => s.gender === 'male');
    const females = filteredStudents.filter((s) => s.gender === 'female');

    const getLatestList = (list: Student[]) =>
      list
        .map((s) => latestByStudentId.get(s.id))
        .filter((e): e is MeasurementEntry => Boolean(e));

    const allLatest = getLatestList(filteredStudents);
    const maleLatest = getLatestList(males);
    const femaleLatest = getLatestList(females);

    const avg = (arr: number[]) =>
      arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : null;

    const avgWeightAll = avg(allLatest.map((e) => e.weightKg));
    const avgWeightMale = avg(maleLatest.map((e) => e.weightKg));
    const avgWeightFemale = avg(femaleLatest.map((e) => e.weightKg));

    const avgHeightAll = avg(allLatest.map((e) => e.heightCm));
    const avgHeightMale = avg(maleLatest.map((e) => e.heightCm));
    const avgHeightFemale = avg(femaleLatest.map((e) => e.heightCm));

    const normalCount = allLatest.filter((e) => {
      const bmi = calculateBmi(e.weightKg, e.heightCm);
      return classifyBmi(bmi, bmiStandard).key === 'normal';
    }).length;

    const normalPct =
      allLatest.length > 0 ? Math.round((normalCount / allLatest.length) * 100) : null;

    return {
      total,
      maleCount: males.length,
      femaleCount: females.length,
      measuredCount: allLatest.length,
      avgWeightAll,
      avgWeightMale,
      avgWeightFemale,
      avgHeightAll,
      avgHeightMale,
      avgHeightFemale,
      normalCount,
      normalPct,
    };
  }, [filteredStudents, latestByStudentId, bmiStandard]);

  return (
    <section
      id="overview"
      aria-label="สรุปข้อมูลนักเรียน"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {/* 1. Student Count (Male / Female split with cute stickers) */}
      <div className="rounded-3xl border border-rose-200/80 bg-gradient-to-br from-white to-[#FFF5F7] p-5 sm:p-6 shadow-[0_6px_20px_-10px_rgba(244,63,94,0.18)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-rose-100/80 text-rose-500">
              <Users className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold text-stone-700">นักเรียนทั้งหมด</span>
          </div>
          <span className="max-w-[100px] truncate text-xs text-stone-400">{filterLabel}</span>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="font-mono text-3xl font-semibold tracking-tight text-stone-800 tabular-nums">
            {stats.total}
          </span>
          <span className="text-sm font-medium text-stone-500">คน</span>
        </div>
        <div className="mt-2.5 flex items-center gap-3 text-xs tabular-nums">
          <span className="inline-flex items-center gap-1.5 font-semibold text-sky-700">
            <StudentSticker gender="male" size="xs" />
            ชาย {stats.maleCount}
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-rose-600">
            <StudentSticker gender="female" size="xs" />
            หญิง {stats.femaleCount}
          </span>
        </div>
      </div>

      {/* 2. Average Weight (Male vs Female) */}
      <div className="rounded-3xl border border-amber-200/80 bg-gradient-to-br from-white to-[#FFFBF0] p-5 sm:p-6 shadow-[0_6px_20px_-10px_rgba(217,119,6,0.14)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-amber-100/80 text-amber-600">
              <Scale className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold text-stone-700">น้ำหนักเฉลี่ย</span>
          </div>
          <span className="text-xs text-stone-400 tabular-nums">
            วัดแล้ว {stats.measuredCount} คน
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="font-mono text-3xl font-semibold tracking-tight text-stone-800 tabular-nums">
            {stats.avgWeightAll !== null ? stats.avgWeightAll.toFixed(1) : '—'}
          </span>
          <span className="text-sm font-medium text-stone-500">กก.</span>
        </div>
        <div className="mt-3 min-h-[24px] text-xs text-stone-600 tabular-nums">
          <span>
            ชาย {stats.avgWeightMale !== null ? `${stats.avgWeightMale.toFixed(1)}` : '—'}
          </span>
          <span className="mx-1.5 text-stone-300" aria-hidden="true">
            ·
          </span>
          <span>
            หญิง {stats.avgWeightFemale !== null ? `${stats.avgWeightFemale.toFixed(1)}` : '—'} กก.
          </span>
        </div>
      </div>

      {/* 3. Average Height (Male vs Female) */}
      <div className="rounded-3xl border border-sky-200/80 bg-gradient-to-br from-white to-[#F2F9FF] p-5 sm:p-6 shadow-[0_6px_20px_-10px_rgba(2,132,199,0.14)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-sky-100/80 text-sky-600">
              <Ruler className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold text-stone-700">ส่วนสูงเฉลี่ย</span>
          </div>
          <span className="text-xs text-stone-400">แยกชาย/หญิง</span>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="font-mono text-3xl font-semibold tracking-tight text-stone-800 tabular-nums">
            {stats.avgHeightAll !== null ? stats.avgHeightAll.toFixed(1) : '—'}
          </span>
          <span className="text-sm font-medium text-stone-500">ซม.</span>
        </div>
        <div className="mt-3 min-h-[24px] text-xs text-stone-600 tabular-nums">
          <span>
            ชาย {stats.avgHeightMale !== null ? `${stats.avgHeightMale.toFixed(1)}` : '—'}
          </span>
          <span className="mx-1.5 text-stone-300" aria-hidden="true">
            ·
          </span>
          <span>
            หญิง {stats.avgHeightFemale !== null ? `${stats.avgHeightFemale.toFixed(1)}` : '—'} ซม.
          </span>
        </div>
      </div>

      {/* 4. Healthy BMI Ratio */}
      <div className="rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-white to-[#F1FBF6] p-5 sm:p-6 shadow-[0_6px_20px_-10px_rgba(16,185,129,0.14)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-emerald-100/80 text-emerald-600">
              <Heart className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold text-stone-700">สมส่วน (BMI ปกติ)</span>
          </div>
          <span className="text-xs text-stone-400">
            {bmiStandard === 'asian' ? 'กรมอนามัย' : 'WHO'}
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="font-mono text-3xl font-semibold tracking-tight text-stone-800 tabular-nums">
            {stats.normalCount}
          </span>
          <span className="text-sm font-medium text-stone-500 tabular-nums">
            / {stats.measuredCount} คน
          </span>
        </div>
        <div className="mt-3 min-h-[24px] text-xs">
          {stats.normalPct !== null ? (
            <span className="font-semibold text-teal-700 tabular-nums">
              คิดเป็น {stats.normalPct}% ของเด็กๆ ที่วัดผล
            </span>
          ) : (
            <span className="text-stone-400">รอข้อมูลการวัดครั้งแรก</span>
          )}
        </div>
      </div>
    </section>
  );
};
