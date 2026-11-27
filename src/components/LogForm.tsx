import React, { useEffect, useState } from 'react';
import { Minus, Plus, RotateCcw, UserPlus } from 'lucide-react';
import { BmiStandard, MeasurementEntry, Student } from '../types/health';
import {
  calculateBmi,
  classifyBmi,
  formatClassRoom,
  getCurrentTimeLocal,
  getGenderLabel,
  getTodayLocalIso,
} from '../utils/bmi';
import { StudentSticker } from './StudentSticker';

interface LogFormProps {
  student: Student | null;
  latestWeightKg: number;
  latestHeightCm: number;
  bmiStandard: BmiStandard;
  editingEntry: MeasurementEntry | null;
  weightInputRef?: React.RefObject<HTMLInputElement | null>;
  onSave: (data: {
    id?: string;
    studentId: string;
    date: string;
    time: string;
    weightKg: number;
    heightCm: number;
    note: string;
  }) => void;
  onCancelEdit: () => void;
  onAddStudent: () => void;
}

const QUICK_NOTES = [
  'ชั่งตอนเช้าหลังเข้าแถว',
  'หลังชั่วโมงพละ',
  'ตรวจสุขภาพประจำเดือน',
  'ห้องพยาบาล',
];

export const LogForm: React.FC<LogFormProps> = ({
  student,
  latestWeightKg,
  latestHeightCm,
  bmiStandard,
  editingEntry,
  weightInputRef,
  onSave,
  onCancelEdit,
  onAddStudent,
}) => {
  const [date, setDate] = useState<string>(getTodayLocalIso());
  const [time, setTime] = useState<string>(getCurrentTimeLocal());
  const [weightStr, setWeightStr] = useState<string>(latestWeightKg.toFixed(1));
  const [heightStr, setHeightStr] = useState<string>(latestHeightCm.toFixed(1));
  const [note, setNote] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (editingEntry) {
      setDate(editingEntry.date);
      setTime(editingEntry.time);
      setWeightStr(editingEntry.weightKg.toFixed(1));
      setHeightStr(editingEntry.heightCm.toFixed(1));
      setNote(editingEntry.note ?? '');
      setError(null);
    } else {
      setDate(getTodayLocalIso());
      setTime(getCurrentTimeLocal());
      setWeightStr(latestWeightKg.toFixed(1));
      setHeightStr(latestHeightCm.toFixed(1));
      setNote('');
      setError(null);
    }
  }, [editingEntry, student?.id, latestWeightKg, latestHeightCm]);

  const parsedWeight = parseFloat(weightStr);
  const parsedHeight = parseFloat(heightStr);
  const previewBmi =
    Number.isFinite(parsedWeight) &&
    Number.isFinite(parsedHeight) &&
    parsedWeight > 0 &&
    parsedHeight > 0
      ? calculateBmi(parsedWeight, parsedHeight)
      : null;
  const previewClass = previewBmi ? classifyBmi(previewBmi, bmiStandard) : null;

  const stepWeight = (delta: number) => {
    const base = Number.isFinite(parsedWeight) ? parsedWeight : latestWeightKg;
    const next = Math.min(350, Math.max(5, Number((base + delta).toFixed(1))));
    setWeightStr(next.toFixed(1));
    setError(null);
  };

  const stepHeight = (delta: number) => {
    const base = Number.isFinite(parsedHeight) ? parsedHeight : latestHeightCm;
    const next = Math.min(260, Math.max(40, Number((base + delta).toFixed(1))));
    setHeightStr(next.toFixed(1));
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!student) {
      setError('กรุณาเลือกนักเรียนก่อนบันทึกข้อมูล');
      return;
    }
    if (!date) {
      setError('กรุณาเลือกวันที่ที่ต้องการบันทึก');
      return;
    }
    if (!Number.isFinite(parsedWeight) || parsedWeight < 5 || parsedWeight > 350) {
      setError('กรุณากรอกน้ำหนักระหว่าง 5.0 ถึง 350.0 กก.');
      return;
    }
    if (!Number.isFinite(parsedHeight) || parsedHeight < 40 || parsedHeight > 260) {
      setError('กรุณากรอกส่วนสูงระหว่าง 40.0 ถึง 260.0 ซม.');
      return;
    }

    onSave({
      id: editingEntry?.id,
      studentId: editingEntry?.studentId ?? student.id,
      date,
      time: time || getCurrentTimeLocal(),
      weightKg: Number(parsedWeight.toFixed(1)),
      heightCm: Number(parsedHeight.toFixed(1)),
      note: note.trim(),
    });

    if (!editingEntry) {
      setNote('');
      setTime(getCurrentTimeLocal());
    }
    setError(null);
  };

  return (
    <section
      id="log-form"
      aria-label={editingEntry ? 'แก้ไขบันทึก' : 'บันทึกน้ำหนักและส่วนสูง'}
      className="rounded-3xl border border-stone-200/80 bg-white p-5 sm:p-6 shadow-[0_6px_22px_-12px_rgba(244,63,94,0.14)]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3.5">
          {student && <StudentSticker gender={student.gender} size="lg" />}
          <div>
            <h2 className="font-display text-xl font-bold text-stone-800">
              {editingEntry ? 'แก้ไขรายการบันทึก' : 'บันทึกค่าน้ำหนักและส่วนสูง'}
            </h2>
            {student ? (
              <p className="mt-0.5 text-sm text-stone-600">
                สำหรับ{' '}
                <span className="font-semibold text-stone-800">{student.name}</span>{' '}
                <span className="text-stone-400">·</span>{' '}
                <span
                  className={`font-medium ${
                    student.gender === 'male' ? 'text-sky-700' : 'text-rose-600'
                  }`}
                >
                  {getGenderLabel(student.gender)}
                </span>{' '}
                <span className="text-stone-400">·</span>{' '}
                <span>{formatClassRoom(student.grade, student.room)}</span>
              </p>
            ) : (
              <p className="mt-0.5 text-sm text-stone-500">
                กรุณาเลือกหรือเพิ่มนักเรียนเพื่อเริ่มต้นบันทึก
              </p>
            )}
          </div>
        </div>

        {editingEntry && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-50 hover:text-stone-900 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>ยกเลิก</span>
          </button>
        )}
      </div>

      {!student ? (
        <div className="mt-5 rounded-2xl border border-dashed border-stone-200 bg-[#FFFBF7] p-6 text-center">
          <p className="text-sm font-medium text-stone-700">
            ยังไม่ได้เลือกนักเรียนจากรายชื่อ
          </p>
          <p className="mt-1 text-xs text-stone-500">
            คลิกเลือกนักเรียนจากรายการด้านซ้าย หรือเพิ่มนักเรียนใหม่เข้าระบบ
          </p>
          <button
            type="button"
            onClick={onAddStudent}
            className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-xl bg-rose-500 px-4 text-xs font-semibold text-white hover:bg-rose-600 cursor-pointer"
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>เพิ่มนักเรียนใหม่</span>
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Date & Time Row */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="entry-date" className="block text-xs font-medium text-stone-700">
                วันที่
              </label>
              <input
                id="entry-date"
                type="date"
                value={date}
                max={getTodayLocalIso()}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 bg-[#FFFBF7] px-3 text-sm text-stone-800 tabular-nums focus:border-rose-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20"
              />
            </div>
            <div>
              <label htmlFor="entry-time" className="block text-xs font-medium text-stone-700">
                เวลา
              </label>
              <input
                id="entry-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 bg-[#FFFBF7] px-3 text-sm text-stone-800 tabular-nums focus:border-rose-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20"
              />
            </div>
          </div>

          {/* Weight & Height side by side on wider layout */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Weight Input with Stepper */}
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="entry-weight" className="block text-xs font-medium text-stone-700">
                  น้ำหนัก (กก.)
                </label>
                <span className="text-xs text-stone-400">±0.1 กก.</span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => stepWeight(-0.1)}
                  aria-label="ลดน้ำหนัก 0.1 กิโลกรัม"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-[#FFFBF7] text-stone-700 transition-colors hover:border-rose-200 hover:bg-rose-50 active:scale-95 cursor-pointer"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <div className="relative flex-1">
                  <input
                    ref={weightInputRef}
                    id="entry-weight"
                    type="number"
                    step="0.1"
                    min="5"
                    max="350"
                    inputMode="decimal"
                    value={weightStr}
                    onChange={(e) => {
                      setWeightStr(e.target.value);
                      setError(null);
                    }}
                    className="h-11 w-full rounded-xl border border-stone-200 bg-white px-3 pr-10 text-center font-mono text-lg font-semibold text-stone-800 tabular-nums focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                  />
                  <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-stone-400">
                    กก.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => stepWeight(0.1)}
                  aria-label="เพิ่มน้ำหนัก 0.1 กิโลกรัม"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-[#FFFBF7] text-stone-700 transition-colors hover:border-rose-200 hover:bg-rose-50 active:scale-95 cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Height Input with Stepper */}
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="entry-height" className="block text-xs font-medium text-stone-700">
                  ส่วนสูง (ซม.)
                </label>
                <span className="text-xs text-stone-400">±0.5 ซม.</span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => stepHeight(-0.5)}
                  aria-label="ลดส่วนสูง 0.5 เซนติเมตร"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-[#FFFBF7] text-stone-700 transition-colors hover:border-amber-200 hover:bg-amber-50 active:scale-95 cursor-pointer"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <div className="relative flex-1">
                  <input
                    id="entry-height"
                    type="number"
                    step="0.1"
                    min="40"
                    max="260"
                    inputMode="decimal"
                    value={heightStr}
                    onChange={(e) => {
                      setHeightStr(e.target.value);
                      setError(null);
                    }}
                    className="h-11 w-full rounded-xl border border-stone-200 bg-white px-3 pr-10 text-center font-mono text-lg font-semibold text-stone-800 tabular-nums focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                  />
                  <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-stone-400">
                    ซม.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => stepHeight(0.5)}
                  aria-label="เพิ่มส่วนสูง 0.5 เซนติเมตร"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-[#FFFBF7] text-stone-700 transition-colors hover:border-amber-200 hover:bg-amber-50 active:scale-95 cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Live BMI Preview */}
          <div className="flex items-center justify-between rounded-2xl bg-[#FFFBF7] px-4 py-3 border border-stone-200/70">
            <span className="text-xs font-medium text-stone-600">BMI ที่คำนวณได้</span>
            {previewBmi !== null && previewClass ? (
              <div className="flex items-center gap-2 text-right">
                <span className="font-mono text-base font-semibold text-stone-800 tabular-nums">
                  {previewBmi.toFixed(1)}
                </span>
                <span className={`text-xs font-semibold ${previewClass.textColorClass}`}>
                  · {previewClass.label}
                </span>
              </div>
            ) : (
              <span className="text-xs text-stone-400">—</span>
            )}
          </div>

          {/* Optional Note + Quick-Tap Chips */}
          <div>
            <label htmlFor="entry-note" className="block text-xs font-medium text-stone-700">
              หมายเหตุเพิ่มเติม (ไม่บังคับ)
            </label>
            <input
              id="entry-note"
              type="text"
              maxLength={120}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น ชั่งตอนเช้าหลังเข้าแถว"
              className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 bg-[#FFFBF7] px-3 text-sm text-stone-800 placeholder:text-stone-400 focus:border-rose-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20"
            />
            <div className="mt-2 flex flex-wrap gap-1.5" aria-label="ตัวเลือกหมายเหตุลัด">
              {QUICK_NOTES.map((quick) => {
                const selected = note === quick;
                return (
                  <button
                    key={quick}
                    type="button"
                    onClick={() => setNote(selected ? '' : quick)}
                    className={`whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs transition-colors cursor-pointer ${
                      selected
                        ? 'border-rose-300 bg-rose-50 font-medium text-rose-700'
                        : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:bg-stone-50'
                    }`}
                  >
                    {quick}
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-rose-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="flex h-12 w-full items-center justify-center rounded-xl bg-rose-500 px-4 text-sm font-semibold text-white shadow-xs transition-all duration-150 hover:bg-rose-600 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 cursor-pointer"
          >
            {editingEntry ? 'บันทึกการแก้ไข' : `บันทึกข้อมูลให้ ${student.name}`}
          </button>
        </form>
      )}
    </section>
  );
};
