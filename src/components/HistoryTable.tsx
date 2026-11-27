import React, { useMemo, useState } from 'react';
import { Download, Pencil, Search, Trash2, Check, X, Scale } from 'lucide-react';
import { BmiStandard, MeasurementEntry, Student } from '../types/health';
import {
  calculateBmi,
  classifyBmi,
  exportEntriesToCsv,
  formatClassRoom,
  formatThaiDate,
  getGenderLabel,
  sortEntriesAscending,
  sortEntriesDescending,
} from '../utils/bmi';
import { StudentSticker } from './StudentSticker';

interface HistoryTableProps {
  entries: MeasurementEntry[];
  studentsById: Map<string, Student>;
  selectedStudent: Student | null;
  filteredStudentIds: Set<string>;
  bmiStandard: BmiStandard;
  onEdit: (entry: MeasurementEntry) => void;
  onDelete: (id: string) => void;
  onLoadSample: () => void;
  onFocusLogForm: () => void;
}

const COMPANION_IMG = '/src/assets/images/cute_wellness_companion_1795744573160.jpg';

export const HistoryTable: React.FC<HistoryTableProps> = ({
  entries,
  studentsById,
  selectedStudent,
  filteredStudentIds,
  bmiStandard,
  onEdit,
  onDelete,
  onLoadSample,
  onFocusLogForm,
}) => {
  const [scope, setScope] = useState<'cohort' | 'student'>('cohort');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  // Compute weight delta per student chronologically!
  const deltaMap = useMemo(() => {
    const byStudent = new Map<string, MeasurementEntry[]>();
    entries.forEach((entry) => {
      const list = byStudent.get(entry.studentId) ?? [];
      list.push(entry);
      byStudent.set(entry.studentId, list);
    });

    const map = new Map<string, number | null>();
    byStudent.forEach((list) => {
      const asc = sortEntriesAscending(list);
      asc.forEach((entry, idx) => {
        if (idx === 0) {
          map.set(entry.id, null);
        } else {
          map.set(entry.id, Number((entry.weightKg - asc[idx - 1].weightKg).toFixed(1)));
        }
      });
    });
    return map;
  }, [entries]);

  const scopedEntries = useMemo(() => {
    if (scope === 'student' && selectedStudent) {
      return entries.filter((e) => e.studentId === selectedStudent.id);
    }
    return entries.filter((e) => filteredStudentIds.has(e.studentId));
  }, [entries, scope, selectedStudent, filteredStudentIds]);

  const enrichedRows = useMemo(() => {
    const desc = sortEntriesDescending(scopedEntries);
    return desc.map((entry) => {
      const student = studentsById.get(entry.studentId) ?? null;
      const bmi = calculateBmi(entry.weightKg, entry.heightCm);
      const bmiClass = classifyBmi(bmi, bmiStandard);
      return {
        entry,
        student,
        bmi,
        bmiClass,
        weightDelta: deltaMap.get(entry.id) ?? null,
      };
    });
  }, [scopedEntries, studentsById, bmiStandard, deltaMap]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return enrichedRows;
    return enrichedRows.filter((row) => {
      const dateStr = formatThaiDate(row.entry.date).toLowerCase();
      const noteStr = (row.entry.note ?? '').toLowerCase();
      const statusStr = row.bmiClass.label.toLowerCase();
      const studentName = (row.student?.name ?? '').toLowerCase();
      const classStr = row.student
        ? formatClassRoom(row.student.grade, row.student.room).toLowerCase()
        : '';
      const genderStr = row.student ? getGenderLabel(row.student.gender) : '';
      return (
        dateStr.includes(q) ||
        row.entry.date.includes(q) ||
        noteStr.includes(q) ||
        statusStr.includes(q) ||
        studentName.includes(q) ||
        classStr.includes(q) ||
        genderStr.includes(q) ||
        row.entry.weightKg.toFixed(1).includes(q)
      );
    });
  }, [enrichedRows, searchQuery]);

  const handleExportCsv = () => {
    if (scopedEntries.length === 0) return;
    const csv = exportEntriesToCsv(scopedEntries, studentsById, bmiStandard);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `somdul-students-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      id="history"
      aria-label="สมุดบันทึกย้อนหลัง"
      className="rounded-3xl border border-stone-200/80 bg-white overflow-hidden"
    >
      <div className="flex flex-col gap-4 border-b border-stone-100 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h2 className="font-display text-xl font-bold text-stone-800">สมุดบันทึกย้อนหลัง</h2>
          <p className="mt-0.5 text-sm text-stone-500 tabular-nums">
            แสดง {filteredRows.length} รายการ
            {scope === 'student' && selectedStudent ? ` ของ ${selectedStudent.name}` : ' (ตามตัวกรองห้อง/เพศ)'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {selectedStudent && (
            <div
              role="tablist"
              aria-label="ขอบเขตข้อมูลในสมุดบันทึก"
              className="inline-flex items-center rounded-xl bg-stone-100 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={scope === 'cohort'}
                onClick={() => setScope('cohort')}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  scope === 'cohort'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                ทั้งห้องที่กรอง
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={scope === 'student'}
                onClick={() => setScope('student')}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  scope === 'student'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                เฉพาะคนที่เลือก
              </button>
            </div>
          )}

          {entries.length > 0 && (
            <>
              <div className="relative flex-1 sm:w-56 sm:flex-none">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหาชื่อ ชั้น วันที่..."
                  aria-label="ค้นหาประวัติบันทึก"
                  className="h-10 w-full rounded-xl border border-stone-200 bg-[#FFFBF7] pl-9 pr-3 text-sm text-stone-800 placeholder:text-stone-400 focus:border-rose-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                />
              </div>

              <button
                type="button"
                onClick={handleExportCsv}
                disabled={scopedEntries.length === 0}
                className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 hover:text-stone-900 disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>ส่งออก CSV</span>
              </button>
            </>
          )}
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          {!imgFailed ? (
            <img
              src={COMPANION_IMG}
              alt="น้องหมีสมดุลพร้อมสายวัดและต้นอ่อน"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="mb-4 h-28 w-28 rounded-2xl object-cover border border-stone-200/70"
            />
          ) : (
            <div className="mb-4 flex h-24 w-24 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
              <Scale className="h-10 w-10" aria-hidden="true" />
            </div>
          )}
          <h3 className="font-display text-lg font-bold text-stone-800">
            สมุดบันทึกยังว่างอยู่เลย
          </h3>
          <p className="mt-1.5 max-w-md text-sm text-stone-500">
            เพิ่มรายชื่อนักเรียนและบันทึกค่าน้ำหนัก-ส่วนสูง หรือโหลดข้อมูลตัวอย่างห้องเรียนเพื่อดูตัวอย่างการใช้งาน
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onFocusLogForm}
              className="inline-flex h-10 items-center rounded-xl bg-rose-500 px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-rose-600 cursor-pointer"
            >
              เริ่มจดบันทึก
            </button>
            <button
              type="button"
              onClick={onLoadSample}
              className="inline-flex h-10 items-center rounded-xl border border-stone-200 bg-white px-4 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50 cursor-pointer"
            >
              โหลดข้อมูลตัวอย่างห้องเรียน
            </button>
          </div>
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <p className="text-sm font-medium text-stone-700">
            ไม่พบรายการบันทึกในเงื่อนไขที่เลือก
          </p>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-2 text-xs font-medium text-rose-600 hover:underline cursor-pointer"
            >
              ล้างคำค้นหา
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-stone-100 bg-[#FFFBF7] text-xs font-medium text-stone-500">
                  <th className="py-3 pl-6 pr-3">นักเรียน</th>
                  <th className="px-3 py-3">ชั้น / เพศ</th>
                  <th className="px-3 py-3">วันที่และเวลา</th>
                  <th className="px-3 py-3 text-right">น้ำหนัก</th>
                  <th className="px-3 py-3 text-right">เปลี่ยน</th>
                  <th className="px-3 py-3 text-right">ส่วนสูง</th>
                  <th className="px-3 py-3 text-right">BMI</th>
                  <th className="px-3 py-3">เกณฑ์สุขภาพ</th>
                  <th className="px-3 py-3">หมายเหตุ</th>
                  <th className="py-3 pl-3 pr-6 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredRows.map(({ entry, student, bmi, bmiClass, weightDelta }) => {
                  const isConfirming = confirmDeleteId === entry.id;
                  return (
                    <tr
                      key={entry.id}
                      className="transition-colors hover:bg-[#FFFBF7]/80"
                    >
                      <td className="whitespace-nowrap py-3 pl-6 pr-3 font-medium text-stone-800">
                        <div className="flex items-center gap-2.5">
                          {student && <StudentSticker gender={student.gender} size="xs" />}
                          <span>{student?.name ?? 'ไม่พบชื่อ'}</span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs">
                        {student ? (
                          <span>
                            <span className="font-medium text-stone-700">
                              {formatClassRoom(student.grade, student.room)}
                            </span>
                            <span className="mx-1 text-stone-300" aria-hidden="true">
                              ·
                            </span>
                            <span
                              className={`font-semibold ${
                                student.gender === 'male' ? 'text-sky-700' : 'text-rose-600'
                              }`}
                            >
                              {getGenderLabel(student.gender)}
                            </span>
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-stone-600 tabular-nums">
                        <span className="font-medium text-stone-800">
                          {formatThaiDate(entry.date)}
                        </span>
                        <span className="ml-1.5 text-stone-400">{entry.time} น.</span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-mono font-medium text-stone-800 tabular-nums">
                        {entry.weightKg.toFixed(1)} กก.
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-xs tabular-nums">
                        {weightDelta === null ? (
                          <span className="text-stone-400">—</span>
                        ) : weightDelta === 0 ? (
                          <span className="text-stone-400">0.0</span>
                        ) : (
                          <span
                            className={
                              weightDelta < 0
                                ? 'font-medium text-teal-700'
                                : 'font-medium text-amber-700'
                            }
                          >
                            {weightDelta > 0
                              ? `+${weightDelta.toFixed(1)}`
                              : weightDelta.toFixed(1)}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-mono text-stone-700 tabular-nums">
                        {entry.heightCm.toFixed(1)} ซม.
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-mono font-semibold text-stone-800 tabular-nums">
                        {bmi.toFixed(1)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs font-medium">
                        <span className={bmiClass.textColorClass}>{bmiClass.label}</span>
                      </td>
                      <td className="max-w-[160px] truncate px-3 py-3 text-xs text-stone-500">
                        {entry.note || '—'}
                      </td>
                      <td className="whitespace-nowrap py-2.5 pl-3 pr-6 text-right">
                        {isConfirming ? (
                          <div className="inline-flex items-center gap-1">
                            <span className="mr-1 text-xs text-rose-600 font-medium">
                              ยืนยันลบ?
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                onDelete(entry.id);
                                setConfirmDeleteId(null);
                              }}
                              aria-label="ยืนยันการลบรายการนี้"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              aria-label="ยกเลิกการลบ"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-100 cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEdit(entry)}
                              aria-label={`แก้ไขรายการวันที่ ${formatThaiDate(entry.date)}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(entry.id)}
                              aria-label={`ลบรายการวันที่ ${formatThaiDate(entry.date)}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List */}
          <div className="divide-y divide-stone-100 md:hidden">
            {filteredRows.map(({ entry, student, bmi, bmiClass, weightDelta }) => {
              const isConfirming = confirmDeleteId === entry.id;
              return (
                <div key={entry.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      {student && <StudentSticker gender={student.gender} size="sm" className="mt-0.5" />}
                      <div>
                        <div className="text-sm font-semibold text-stone-800">
                          {student?.name ?? 'ไม่พบชื่อ'}
                        </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-stone-500 tabular-nums">
                        {student && (
                          <>
                            <span className="font-medium text-stone-700">
                              {formatClassRoom(student.grade, student.room)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-semibold ${
                                student.gender === 'male' ? 'text-sky-700' : 'text-rose-600'
                              }`}
                            >
                              {getGenderLabel(student.gender)}
                            </span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span>
                          {formatThaiDate(entry.date)} {entry.time} น.
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm tabular-nums">
                        <span className="font-mono font-semibold text-stone-800">
                          {entry.weightKg.toFixed(1)} กก.
                        </span>
                        <span className="font-mono text-stone-600">
                          {entry.heightCm.toFixed(1)} ซม.
                        </span>
                        <span className="font-mono text-stone-700">
                          BMI {bmi.toFixed(1)}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                        <span className={`font-medium ${bmiClass.textColorClass}`}>
                          {bmiClass.label}
                        </span>
                        {weightDelta !== null && weightDelta !== 0 && (
                          <span
                            className={`font-mono tabular-nums ${
                              weightDelta < 0 ? 'text-teal-700' : 'text-amber-700'
                            }`}
                          >
                            ({weightDelta > 0 ? `+${weightDelta.toFixed(1)}` : weightDelta.toFixed(1)} กก.)
                          </span>
                        )}
                      </div>
                      {entry.note && (
                        <p className="mt-1.5 text-xs text-stone-500">{entry.note}</p>
                      )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {isConfirming ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onDelete(entry.id);
                              setConfirmDeleteId(null);
                            }}
                            aria-label="ยืนยันการลบ"
                            className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-600 text-white cursor-pointer"
                          >
                            <Check className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            aria-label="ยกเลิก"
                            className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200 text-stone-600 cursor-pointer"
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onEdit(entry)}
                            aria-label="แก้ไข"
                            className="flex h-10 w-10 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-900 cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(entry.id)}
                            aria-label="ลบ"
                            className="flex h-10 w-10 items-center justify-center rounded-xl text-stone-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
};
