import React, { useState } from 'react';
import { Check, Pencil, Search, Trash2, UserPlus, X } from 'lucide-react';
import {
  BmiStandard,
  GenderFilter,
  MeasurementEntry,
  Student,
} from '../types/health';
import {
  calculateBmi,
  classifyBmi,
  formatClassRoom,
  getGenderLabel,
} from '../utils/bmi';
import { StudentSticker } from './StudentSticker';

interface StudentDirectoryProps {
  students: Student[];
  filteredStudents: Student[];
  selectedStudentId: string | null;
  latestByStudentId: Map<string, MeasurementEntry>;
  bmiStandard: BmiStandard;
  gradeOptions: string[];
  roomOptions: string[];
  selectedGrade: string;
  selectedRoom: string;
  genderFilter: GenderFilter;
  searchQuery: string;
  onSelectGrade: (grade: string) => void;
  onSelectRoom: (room: string) => void;
  onChangeGenderFilter: (gender: GenderFilter) => void;
  onChangeSearchQuery: (q: string) => void;
  onSelectStudent: (id: string) => void;
  onAddStudent: () => void;
  onEditStudent: (student: Student) => void;
  onDeleteStudent: (id: string) => void;
}

export const StudentDirectory: React.FC<StudentDirectoryProps> = ({
  students,
  filteredStudents,
  selectedStudentId,
  latestByStudentId,
  bmiStandard,
  gradeOptions,
  roomOptions,
  selectedGrade,
  selectedRoom,
  genderFilter,
  searchQuery,
  onSelectGrade,
  onSelectRoom,
  onChangeGenderFilter,
  onChangeSearchQuery,
  onSelectStudent,
  onAddStudent,
  onEditStudent,
  onDeleteStudent,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  return (
    <section
      id="students"
      aria-label="รายชื่อนักเรียน"
      className="rounded-3xl border border-stone-200/80 bg-white p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-stone-800">รายชื่อนักเรียน</h2>
          <p className="mt-0.5 text-xs text-stone-500 tabular-nums">
            แสดง {filteredStudents.length} จาก {students.length} คน
          </p>
        </div>

        <button
          type="button"
          onClick={onAddStudent}
          className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-rose-500 px-3 text-xs font-semibold text-white transition-colors hover:bg-rose-600 cursor-pointer"
        >
          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>เพิ่มนักเรียน</span>
        </button>
      </div>

      {/* Filters: Grade / Room / Gender / Search */}
      <div className="mt-4 space-y-2.5">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="filter-grade" className="sr-only">
              กรองตามระดับชั้น
            </label>
            <select
              id="filter-grade"
              value={selectedGrade}
              onChange={(e) => onSelectGrade(e.target.value)}
              className="h-10 w-full rounded-xl border border-stone-200 bg-[#FFFBF7] px-2.5 text-xs font-medium text-stone-800 focus:border-rose-400 focus:bg-white focus:outline-none"
            >
              <option value="all">ทุกระดับชั้น</option>
              {gradeOptions.map((g) => (
                <option key={g} value={g}>
                  ชั้น {g}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-room" className="sr-only">
              กรองตามห้องเรียน
            </label>
            <select
              id="filter-room"
              value={selectedRoom}
              onChange={(e) => onSelectRoom(e.target.value)}
              className="h-10 w-full rounded-xl border border-stone-200 bg-[#FFFBF7] px-2.5 text-xs font-medium text-stone-800 focus:border-rose-400 focus:bg-white focus:outline-none"
            >
              <option value="all">ทุกห้อง</option>
              {roomOptions.map((r) => (
                <option key={r} value={r}>
                  ห้อง {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Gender Filter Segmented Tabs */}
        <div
          role="tablist"
          aria-label="แยกแสดงตามเพศ"
          className="grid grid-cols-3 rounded-xl bg-stone-100 p-1"
        >
          {(
            [
              { id: 'all', label: 'ทั้งหมด' },
              { id: 'male', label: 'ชาย' },
              { id: 'female', label: 'หญิง' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={genderFilter === tab.id}
              onClick={() => onChangeGenderFilter(tab.id)}
              className={`whitespace-nowrap rounded-lg py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                genderFilter === tab.id
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onChangeSearchQuery(e.target.value)}
            placeholder="ค้นหาชื่อหรือเลขที่..."
            aria-label="ค้นหารายชื่อนักเรียน"
            className="h-10 w-full rounded-xl border border-stone-200 bg-[#FFFBF7] pl-8.5 pr-3 text-xs text-stone-800 placeholder:text-stone-400 focus:border-rose-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20"
          />
        </div>
      </div>

      {/* Student List */}
      <div className="mt-4 max-h-[520px] space-y-2 overflow-y-auto pr-0.5">
        {students.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-200 bg-[#FFFBF7] p-6 text-center">
            <p className="text-sm font-medium text-stone-700">ยังไม่มีรายชื่อนักเรียน</p>
            <p className="mt-1 text-xs text-stone-500">
              กดปุ่ม &ldquo;เพิ่มนักเรียน&rdquo; เพื่อเริ่มสร้างห้องเรียนของคุณ
            </p>
            <button
              type="button"
              onClick={onAddStudent}
              className="mt-3 inline-flex h-9 items-center rounded-xl bg-rose-500 px-3.5 text-xs font-semibold text-white hover:bg-rose-600 cursor-pointer"
            >
              เพิ่มนักเรียนคนแรก
            </button>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-200 bg-[#FFFBF7] p-6 text-center">
            <p className="text-xs font-medium text-stone-600">
              ไม่พบนักเรียนที่ตรงกับเงื่อนไขที่เลือก
            </p>
            <button
              type="button"
              onClick={() => {
                onSelectGrade('all');
                onSelectRoom('all');
                onChangeGenderFilter('all');
                onChangeSearchQuery('');
              }}
              className="mt-2 text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
            >
              ล้างตัวกรองทั้งหมด
            </button>
          </div>
        ) : (
          filteredStudents.map((student) => {
            const isSelected = student.id === selectedStudentId;
            const latest = latestByStudentId.get(student.id) ?? null;
            const bmi = latest ? calculateBmi(latest.weightKg, latest.heightCm) : null;
            const bmiInfo = bmi ? classifyBmi(bmi, bmiStandard) : null;
            const isConfirming = confirmDeleteId === student.id;

            return (
              <div
                key={student.id}
                className={`group rounded-2xl border p-3.5 transition-all duration-150 ${
                  isSelected
                    ? 'border-rose-400 bg-rose-50/45 shadow-xs'
                    : 'border-stone-200/80 bg-[#FFFBF7]/60 hover:border-stone-300 hover:bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => onSelectStudent(student.id)}
                    className="flex min-w-0 flex-1 items-start gap-3 text-left cursor-pointer focus-visible:outline-none"
                  >
                    <StudentSticker gender={student.gender} size="md" className="mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-stone-800">
                          {student.name}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
                        <span
                          className={`font-semibold ${
                            student.gender === 'male' ? 'text-sky-700' : 'text-rose-600'
                          }`}
                        >
                          {getGenderLabel(student.gender)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-stone-700">
                          {formatClassRoom(student.grade, student.room)}
                        </span>
                        {student.studentNumber && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">เลขที่ {student.studentNumber}</span>
                          </>
                        )}
                      </div>

                      {latest && bmi !== null && bmiInfo ? (
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs tabular-nums">
                          <span className="font-mono font-semibold text-stone-800">
                            {latest.weightKg.toFixed(1)} กก.
                          </span>
                          <span className="text-stone-300" aria-hidden="true">
                            /
                          </span>
                          <span className="font-mono text-stone-600">
                            {latest.heightCm.toFixed(1)} ซม.
                          </span>
                          <span className="text-stone-300" aria-hidden="true">
                            ·
                          </span>
                          <span className={`font-medium ${bmiInfo.textColorClass}`}>
                            BMI {bmi.toFixed(1)}
                          </span>
                        </div>
                      ) : (
                        <div className="mt-1.5 text-xs text-stone-400">
                          ยังไม่มีบันทึกน้ำหนัก-ส่วนสูง
                        </div>
                      )}
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1">
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteStudent(student.id);
                            setConfirmDeleteId(null);
                          }}
                          aria-label={`ยืนยันลบ ${student.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          aria-label="ยกเลิกการลบ"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600 hover:bg-stone-50 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onEditStudent(student)}
                          aria-label={`แก้ไขข้อมูล ${student.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-800 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(student.id)}
                          aria-label={`ลบ ${student.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};
