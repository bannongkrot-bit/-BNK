import React, { useMemo } from 'react';
import { MeasurementEntry, Student } from '../types/health';
import { PRIMARY_GRADE_LEVELS } from '../utils/bmi';
import { StudentSticker } from './StudentSticker';

interface GradeDashboardProps {
  students: Student[];
  latestByStudentId: Map<string, MeasurementEntry>;
  selectedGrade: string;
  onSelectGrade: (grade: string) => void;
}

export const GradeDashboard: React.FC<GradeDashboardProps> = ({
  students,
  latestByStudentId,
  selectedGrade,
  onSelectGrade,
}) => {
  const { rows, maxTotal, totals } = useMemo(() => {
    const computed = PRIMARY_GRADE_LEVELS.map((level) => {
      const inGrade = students.filter((s) => s.grade === level.code);
      const males = inGrade.filter((s) => s.gender === 'male');
      const females = inGrade.filter((s) => s.gender === 'female');
      const rooms = new Set(inGrade.map((s) => s.room.trim()).filter(Boolean));

      const maleEntries = males
        .map((s) => latestByStudentId.get(s.id))
        .filter((e): e is MeasurementEntry => Boolean(e));
      const femaleEntries = females
        .map((s) => latestByStudentId.get(s.id))
        .filter((e): e is MeasurementEntry => Boolean(e));

      const avg = (arr: number[]) =>
        arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : null;

      return {
        code: level.code,
        fullName: level.fullName,
        total: inGrade.length,
        maleCount: males.length,
        femaleCount: females.length,
        roomCount: rooms.size,
        avgMaleWeight: avg(maleEntries.map((e) => e.weightKg)),
        avgFemaleWeight: avg(femaleEntries.map((e) => e.weightKg)),
        avgMaleHeight: avg(maleEntries.map((e) => e.heightCm)),
        avgFemaleHeight: avg(femaleEntries.map((e) => e.heightCm)),
      };
    });

    const maxCount = Math.max(1, ...computed.map((r) => r.total));
    const totalAll = computed.reduce((s, r) => s + r.total, 0);
    const totalMale = computed.reduce((s, r) => s + r.maleCount, 0);
    const totalFemale = computed.reduce((s, r) => s + r.femaleCount, 0);

    return {
      rows: computed,
      maxTotal: maxCount,
      totals: {
        total: totalAll,
        male: totalMale,
        female: totalFemale,
      },
    };
  }, [students, latestByStudentId]);

  const handleRowClick = (code: string) => {
    onSelectGrade(selectedGrade === code ? 'all' : code);
  };

  return (
    <section
      id="grade-dashboard"
      aria-label="แดชบอร์ดสรุปตามระดับชั้น อนุบาล 1 ถึง ประถมศึกษาปีที่ 6"
      className="rounded-3xl border border-stone-200/80 bg-white p-5 sm:p-6 shadow-[0_6px_22px_-12px_rgba(120,113,108,0.16)]"
    >
      {/* Section Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-stone-800">
            สรุปจำนวนนักเรียนตามชั้น อนุบาล 1 – ประถมศึกษาปีที่ 6
          </h2>
          <p className="mt-0.5 text-sm text-stone-500">
            เปรียบเทียบจำนวนนักเรียนหญิงและชายแต่ละระดับชั้น คลิกที่ชั้นเรียนเพื่อกรองรายชื่อได้ทันที
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3.5 text-xs tabular-nums">
          <div className="flex items-center gap-1.5">
            <StudentSticker gender="male" size="xs" />
            <span className="h-2.5 w-2.5 rounded-full bg-sky-400" aria-hidden="true" />
            <span className="font-semibold text-sky-800">ชาย {totals.male} คน</span>
          </div>
          <div className="flex items-center gap-1.5">
            <StudentSticker gender="female" size="xs" />
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400" aria-hidden="true" />
            <span className="font-semibold text-rose-700">หญิง {totals.female} คน</span>
          </div>
          <span className="text-stone-300" aria-hidden="true">
            |
          </span>
          <span className="font-semibold text-stone-800">
            รวม อ.1–ป.6 ทั้งหมด {totals.total} คน
          </span>
          {selectedGrade !== 'all' && (
            <button
              type="button"
              onClick={() => onSelectGrade('all')}
              className="font-semibold text-rose-600 hover:underline cursor-pointer"
            >
              แสดงทุกชั้น
            </button>
          )}
        </div>
      </div>

      {/* Visual Column Chart across อ.1 – ป.6 */}
      <div className="mt-5 rounded-2xl border border-stone-200/70 bg-[#FFFBF7] p-4 sm:p-5">
        <div className="grid grid-cols-9 gap-2 sm:gap-3 items-end">
          {rows.map((row) => {
            const isActive = selectedGrade === row.code;
            const malePct = (row.maleCount / maxTotal) * 100;
            const femalePct = (row.femaleCount / maxTotal) * 100;
            return (
              <button
                key={row.code}
                type="button"
                onClick={() => handleRowClick(row.code)}
                aria-pressed={isActive}
                title={`${row.fullName}: ชาย ${row.maleCount} คน, หญิง ${row.femaleCount} คน`}
                className={`group flex flex-col items-center rounded-2xl p-1.5 transition-all duration-150 cursor-pointer ${
                  isActive
                    ? 'bg-rose-50 ring-1 ring-rose-300'
                    : 'hover:bg-white hover:-translate-y-0.5'
                }`}
              >
                <span className="mb-1.5 font-mono text-[11px] font-semibold text-stone-700 tabular-nums">
                  {row.total}
                </span>

                <div className="flex h-28 w-full max-w-[36px] items-end justify-center gap-1">
                  {/* Male bar */}
                  <div className="flex h-full w-1/2 items-end">
                    <div
                      style={{ height: row.maleCount > 0 ? `${Math.max(12, malePct)}%` : '3px' }}
                      className={`w-full rounded-t-lg transition-all duration-200 ${
                        row.maleCount > 0 ? 'bg-sky-400 group-hover:bg-sky-500' : 'bg-stone-200'
                      }`}
                    />
                  </div>
                  {/* Female bar */}
                  <div className="flex h-full w-1/2 items-end">
                    <div
                      style={{ height: row.femaleCount > 0 ? `${Math.max(12, femalePct)}%` : '3px' }}
                      className={`w-full rounded-t-lg transition-all duration-200 ${
                        row.femaleCount > 0 ? 'bg-rose-400 group-hover:bg-rose-500' : 'bg-stone-200'
                      }`}
                    />
                  </div>
                </div>

                <span
                  className={`mt-2 text-xs font-semibold ${
                    isActive ? 'text-rose-700' : 'text-stone-700'
                  }`}
                >
                  {row.code}
                </span>
                <span className="mt-0.5 hidden text-[10px] text-stone-400 tabular-nums sm:inline">
                  ช {row.maleCount} · ญ {row.femaleCount}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Detailed Grade Breakdown Table (Desktop) */}
      <div className="mt-5 hidden md:block overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-stone-200 text-xs font-medium text-stone-500">
              <th className="py-2.5 pl-3 pr-3">ระดับชั้น</th>
              <th className="px-3 py-2.5 text-center">จำนวนห้อง</th>
              <th className="px-3 py-2.5 text-right text-sky-700">ชาย (คน)</th>
              <th className="px-3 py-2.5 text-right text-rose-600">หญิง (คน)</th>
              <th className="px-3 py-2.5 text-right">รวม (คน)</th>
              <th className="px-4 py-2.5">สัดส่วน ชาย / หญิง</th>
              <th className="px-3 py-2.5 text-right">น้ำหนักเฉลี่ย (ช / ญ)</th>
              <th className="py-2.5 pl-3 pr-3 text-right">ส่วนสูงเฉลี่ย (ช / ญ)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {rows.map((row) => {
              const isActive = selectedGrade === row.code;
              const maleShare = row.total > 0 ? (row.maleCount / row.total) * 100 : 0;
              const femaleShare = row.total > 0 ? (row.femaleCount / row.total) * 100 : 0;
              return (
                <tr
                  key={row.code}
                  onClick={() => handleRowClick(row.code)}
                  className={`cursor-pointer transition-colors ${
                    isActive ? 'bg-rose-50/55' : 'hover:bg-[#FFFBF7]'
                  }`}
                >
                  <td className="whitespace-nowrap py-3 pl-3 pr-3 font-medium text-stone-800">
                    <span>{row.fullName}</span>
                    <span className="ml-2 text-xs text-stone-400">({row.code})</span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-center font-mono text-xs text-stone-600 tabular-nums">
                    {row.roomCount > 0 ? `${row.roomCount} ห้อง` : '—'}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-mono font-semibold text-sky-700 tabular-nums">
                    {row.maleCount}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-mono font-semibold text-rose-600 tabular-nums">
                    {row.femaleCount}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-mono font-semibold text-stone-800 tabular-nums">
                    {row.total}
                  </td>
                  <td className="px-4 py-3 min-w-[140px]">
                    {row.total > 0 ? (
                      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-stone-100">
                        <div
                          style={{ width: `${maleShare}%` }}
                          className="bg-sky-500"
                          title={`ชาย ${row.maleCount} คน (${Math.round(maleShare)}%)`}
                        />
                        <div
                          style={{ width: `${femaleShare}%` }}
                          className="bg-rose-400"
                          title={`หญิง ${row.femaleCount} คน (${Math.round(femaleShare)}%)`}
                        />
                      </div>
                    ) : (
                      <div className="h-2.5 w-full rounded-full bg-stone-100" />
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-xs text-stone-600 tabular-nums">
                    {row.avgMaleWeight !== null || row.avgFemaleWeight !== null
                      ? `${row.avgMaleWeight !== null ? row.avgMaleWeight.toFixed(1) : '—'} / ${
                          row.avgFemaleWeight !== null ? row.avgFemaleWeight.toFixed(1) : '—'
                        } กก.`
                      : '—'}
                  </td>
                  <td className="whitespace-nowrap py-3 pl-3 pr-3 text-right font-mono text-xs text-stone-600 tabular-nums">
                    {row.avgMaleHeight !== null || row.avgFemaleHeight !== null
                      ? `${row.avgMaleHeight !== null ? row.avgMaleHeight.toFixed(1) : '—'} / ${
                          row.avgFemaleHeight !== null ? row.avgFemaleHeight.toFixed(1) : '—'
                        } ซม.`
                      : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t border-stone-200 bg-[#FFFBF7] font-semibold text-stone-800">
              <td className="py-3 pl-3 pr-3">รวมทั้งหมด (อ.1 – ป.6)</td>
              <td className="px-3 py-3 text-center text-xs text-stone-500">9 ระดับชั้น</td>
              <td className="px-3 py-3 text-right font-mono text-sky-700 tabular-nums">
                {totals.male}
              </td>
              <td className="px-3 py-3 text-right font-mono text-rose-600 tabular-nums">
                {totals.female}
              </td>
              <td className="px-3 py-3 text-right font-mono tabular-nums">{totals.total}</td>
              <td className="px-4 py-3 text-xs font-normal text-stone-500 tabular-nums">
                {totals.total > 0
                  ? `ชาย ${Math.round((totals.male / totals.total) * 100)}% · หญิง ${Math.round(
                      (totals.female / totals.total) * 100
                    )}%`
                  : 'ยังไม่มีข้อมูล'}
              </td>
              <td className="px-3 py-3" colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Mobile Grade Cards */}
      <div className="mt-4 grid grid-cols-1 gap-2.5 md:hidden">
        {rows.map((row) => {
          const isActive = selectedGrade === row.code;
          const maleShare = row.total > 0 ? (row.maleCount / row.total) * 100 : 0;
          const femaleShare = row.total > 0 ? (row.femaleCount / row.total) * 100 : 0;
          return (
            <button
              key={row.code}
              type="button"
              onClick={() => handleRowClick(row.code)}
              className={`w-full rounded-2xl border p-3.5 text-left transition-colors cursor-pointer ${
                isActive
                  ? 'border-rose-400 bg-rose-50/50'
                  : 'border-stone-200/80 bg-[#FFFBF7]/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-stone-800">
                  {row.fullName}{' '}
                  <span className="text-xs font-normal text-stone-400">({row.code})</span>
                </span>
                <span className="font-mono text-sm font-semibold text-stone-800 tabular-nums">
                  {row.total} คน
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between text-xs tabular-nums">
                <div className="flex items-center gap-3">
                  <span className="font-medium text-sky-700">ชาย {row.maleCount} คน</span>
                  <span className="font-medium text-rose-600">หญิง {row.femaleCount} คน</span>
                </div>
                {row.roomCount > 0 && (
                  <span className="text-stone-400">{row.roomCount} ห้อง</span>
                )}
              </div>
              <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-stone-100">
                {row.total > 0 && (
                  <>
                    <div style={{ width: `${maleShare}%` }} className="bg-sky-500" />
                    <div style={{ width: `${femaleShare}%` }} className="bg-rose-400" />
                  </>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
