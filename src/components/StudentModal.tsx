import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Gender, Student } from '../types/health';
import { PRESET_GRADES } from '../utils/bmi';
import { StudentSticker } from './StudentSticker';

interface StudentModalProps {
  isOpen: boolean;
  editingStudent: Student | null;
  defaultGrade?: string;
  defaultRoom?: string;
  onClose: () => void;
  onSave: (data: {
    id?: string;
    name: string;
    studentNumber: string;
    gender: Gender;
    grade: string;
    room: string;
    targetWeightKg: number | null;
    initialWeightKg?: number;
    initialHeightCm?: number;
  }) => void;
}

export const StudentModal: React.FC<StudentModalProps> = ({
  isOpen,
  editingStudent,
  defaultGrade = 'ป.6',
  defaultRoom = '1',
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [studentNumber, setStudentNumber] = useState('');
  const [gender, setGender] = useState<Gender>('female');
  const [grade, setGrade] = useState(defaultGrade);
  const [customGrade, setCustomGrade] = useState('');
  const [room, setRoom] = useState(defaultRoom);
  const [targetWeightStr, setTargetWeightStr] = useState('');
  const [initialWeightStr, setInitialWeightStr] = useState('');
  const [initialHeightStr, setInitialHeightStr] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingStudent) {
      setName(editingStudent.name);
      setStudentNumber(editingStudent.studentNumber ?? '');
      setGender(editingStudent.gender);
      const isPreset = PRESET_GRADES.includes(editingStudent.grade);
      setGrade(isPreset ? editingStudent.grade : '__custom__');
      setCustomGrade(isPreset ? '' : editingStudent.grade);
      setRoom(editingStudent.room);
      setTargetWeightStr(
        editingStudent.targetWeightKg !== null
          ? editingStudent.targetWeightKg.toFixed(1)
          : ''
      );
      setInitialWeightStr('');
      setInitialHeightStr('');
    } else {
      setName('');
      setStudentNumber('');
      setGender('female');
      const initGrade = defaultGrade && defaultGrade !== 'all' ? defaultGrade : 'ป.6';
      const isPreset = PRESET_GRADES.includes(initGrade);
      setGrade(isPreset ? initGrade : '__custom__');
      setCustomGrade(isPreset ? '' : initGrade);
      setRoom(defaultRoom && defaultRoom !== 'all' ? defaultRoom : '1');
      setTargetWeightStr('');
      setInitialWeightStr('');
      setInitialHeightStr('');
    }
    setError(null);
  }, [isOpen, editingStudent, defaultGrade, defaultRoom]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const finalGrade = (grade === '__custom__' ? customGrade : grade).trim();
    const finalRoom = room.trim() || '1';

    if (!cleanName) {
      setError('กรุณากรอกชื่อ-นามสกุล หรือชื่อเล่นของนักเรียน');
      return;
    }
    if (!finalGrade) {
      setError('กรุณาระบุระดับชั้น');
      return;
    }

    let parsedTarget: number | null = null;
    if (targetWeightStr.trim() !== '') {
      const val = parseFloat(targetWeightStr);
      if (!Number.isFinite(val) || val < 5 || val > 300) {
        setError('กรุณากรอกเป้าหมายน้ำหนักระหว่าง 5.0 ถึง 300.0 กก.');
        return;
      }
      parsedTarget = Number(val.toFixed(1));
    }

    let initialWeightKg: number | undefined;
    let initialHeightCm: number | undefined;

    if (!editingStudent && (initialWeightStr.trim() !== '' || initialHeightStr.trim() !== '')) {
      const w = parseFloat(initialWeightStr);
      const h = parseFloat(initialHeightStr);
      if (!Number.isFinite(w) || w < 5 || w > 350) {
        setError('หากระบุน้ำหนักเริ่มต้น กรุณากรอกระหว่าง 5.0 ถึง 350.0 กก.');
        return;
      }
      if (!Number.isFinite(h) || h < 40 || h > 260) {
        setError('หากระบุส่วนสูงเริ่มต้น กรุณากรอกระหว่าง 40.0 ถึง 260.0 ซม.');
        return;
      }
      initialWeightKg = Number(w.toFixed(1));
      initialHeightCm = Number(h.toFixed(1));
    }

    onSave({
      id: editingStudent?.id,
      name: cleanName,
      studentNumber: studentNumber.trim(),
      gender,
      grade: finalGrade,
      room: finalRoom,
      targetWeightKg: parsedTarget,
      initialWeightKg,
      initialHeightCm,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/35 p-4 backdrop-blur-xs overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-3xl border border-stone-200 bg-white p-6 shadow-xl my-auto">
        <div className="flex items-center justify-between gap-4">
          <h2 id="student-modal-title" className="font-display text-xl font-bold text-stone-800">
            {editingStudent ? 'แก้ไขข้อมูลนักเรียน' : 'เพิ่มนักเรียนใหม่'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-900 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Name & Student Number */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="student-name" className="block text-xs font-medium text-stone-700">
                ชื่อ-นามสกุล นักเรียน *
              </label>
              <input
                id="student-name"
                type="text"
                maxLength={80}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError(null);
                }}
                placeholder="เช่น ด.ญ. มะลิ ใจดี"
                className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 bg-[#FFFBF7] px-3 text-sm text-stone-800 placeholder:text-stone-400 focus:border-rose-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20"
              />
            </div>

            <div>
              <label htmlFor="student-number" className="block text-xs font-medium text-stone-700">
                เลขที่ / รหัส
              </label>
              <input
                id="student-number"
                type="text"
                maxLength={20}
                value={studentNumber}
                onChange={(e) => setStudentNumber(e.target.value)}
                placeholder="เช่น 12"
                className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 bg-[#FFFBF7] px-3 text-sm text-stone-800 placeholder:text-stone-400 tabular-nums focus:border-rose-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20"
              />
            </div>
          </div>

          {/* Gender */}
          <div>
            <span className="block text-xs font-medium text-stone-700">เพศ *</span>
            <div className="mt-1.5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setGender('male')}
                className={`flex h-13 items-center justify-center gap-2.5 rounded-2xl border text-sm font-semibold transition-all cursor-pointer ${
                  gender === 'male'
                    ? 'border-sky-400 bg-sky-50 text-sky-800 shadow-xs'
                    : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                }`}
              >
                <StudentSticker gender="male" size="sm" />
                <span>นักเรียนชาย</span>
              </button>
              <button
                type="button"
                onClick={() => setGender('female')}
                className={`flex h-13 items-center justify-center gap-2.5 rounded-2xl border text-sm font-semibold transition-all cursor-pointer ${
                  gender === 'female'
                    ? 'border-rose-400 bg-rose-50 text-rose-700 shadow-xs'
                    : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                }`}
              >
                <StudentSticker gender="female" size="sm" />
                <span>นักเรียนหญิง</span>
              </button>
            </div>
          </div>

          {/* Grade & Room */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="student-grade" className="block text-xs font-medium text-stone-700">
                ระดับชั้น *
              </label>
              <select
                id="student-grade"
                value={grade}
                onChange={(e) => {
                  setGrade(e.target.value);
                  setError(null);
                }}
                className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 bg-[#FFFBF7] px-3 text-sm text-stone-800 focus:border-rose-400 focus:bg-white focus:outline-none"
              >
                {PRESET_GRADES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
                <option value="__custom__">ระบุระดับชั้นเอง...</option>
              </select>
              {grade === '__custom__' && (
                <input
                  type="text"
                  maxLength={20}
                  value={customGrade}
                  onChange={(e) => setCustomGrade(e.target.value)}
                  placeholder="เช่น ปวช.1"
                  aria-label="ระบุระดับชั้นเอง"
                  className="mt-2 h-10 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm text-stone-800 focus:border-rose-400 focus:outline-none"
                />
              )}
            </div>

            <div>
              <label htmlFor="student-room" className="block text-xs font-medium text-stone-700">
                ห้อง *
              </label>
              <input
                id="student-room"
                type="text"
                maxLength={15}
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="เช่น 1, 2, A"
                className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 bg-[#FFFBF7] px-3 text-sm text-stone-800 placeholder:text-stone-400 focus:border-rose-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20"
              />
            </div>
          </div>

          {/* Target Weight */}
          <div>
            <label htmlFor="student-target" className="block text-xs font-medium text-stone-700">
              เป้าหมายน้ำหนัก (กก. · ไม่บังคับ)
            </label>
            <input
              id="student-target"
              type="number"
              step="0.1"
              min="5"
              max="300"
              value={targetWeightStr}
              onChange={(e) => setTargetWeightStr(e.target.value)}
              placeholder="เช่น 45.0"
              className="mt-1.5 h-11 w-full rounded-xl border border-stone-200 bg-[#FFFBF7] px-3 font-mono text-sm text-stone-800 tabular-nums placeholder:text-stone-400 focus:border-rose-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20"
            />
          </div>

          {/* Optional Initial Measurement on Creation */}
          {!editingStudent && (
            <div className="rounded-2xl border border-stone-200/80 bg-[#FFFBF7] p-4">
              <p className="text-xs font-semibold text-stone-700">
                บันทึกค่าน้ำหนัก-ส่วนสูงเริ่มต้นทันที (ไม่บังคับ)
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="init-weight" className="block text-[11px] text-stone-500">
                    น้ำหนัก (กก.)
                  </label>
                  <input
                    id="init-weight"
                    type="number"
                    step="0.1"
                    min="5"
                    max="350"
                    value={initialWeightStr}
                    onChange={(e) => setInitialWeightStr(e.target.value)}
                    placeholder="เช่น 42.5"
                    className="mt-1 h-10 w-full rounded-xl border border-stone-200 bg-white px-3 font-mono text-sm text-stone-800 tabular-nums focus:border-rose-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="init-height" className="block text-[11px] text-stone-500">
                    ส่วนสูง (ซม.)
                  </label>
                  <input
                    id="init-height"
                    type="number"
                    step="0.1"
                    min="40"
                    max="260"
                    value={initialHeightStr}
                    onChange={(e) => setInitialHeightStr(e.target.value)}
                    placeholder="เช่น 150.0"
                    className="mt-1 h-10 w-full rounded-xl border border-stone-200 bg-white px-3 font-mono text-sm text-stone-800 tabular-nums focus:border-rose-400 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs font-medium text-rose-600">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-stone-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-xl border border-stone-200 px-4 text-sm font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="h-10 rounded-xl bg-rose-500 px-5 text-sm font-semibold text-white hover:bg-rose-600 cursor-pointer"
            >
              {editingStudent ? 'บันทึกการแก้ไข' : 'เพิ่มนักเรียน'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
