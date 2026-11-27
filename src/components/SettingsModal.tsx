import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { BmiStandard, UserSettings } from '../types/health';

interface SettingsModalProps {
  isOpen: boolean;
  settings: UserSettings;
  studentCount: number;
  entryCount: number;
  onClose: () => void;
  onSaveSettings: (next: UserSettings) => void;
  onLoadSampleData: () => void;
  onClearAllData: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  settings,
  studentCount,
  entryCount,
  onClose,
  onSaveSettings,
  onLoadSampleData,
  onClearAllData,
}) => {
  const [bmiStandard, setBmiStandard] = useState<BmiStandard>(settings.bmiStandard);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setBmiStandard(settings.bmiStandard);
      setConfirmClear(false);
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      bmiStandard,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/35 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between gap-4">
          <h2 id="settings-modal-title" className="font-display text-xl font-bold text-stone-800">
            ตั้งค่าเกณฑ์และข้อมูลห้องเรียน
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างตั้งค่า"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-900 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div>
            <span className="block text-sm font-medium text-stone-700">
              เกณฑ์ประเมินค่า BMI
            </span>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setBmiStandard('asian')}
                className={`rounded-2xl border p-3 text-left transition-colors cursor-pointer ${
                  bmiStandard === 'asian'
                    ? 'border-rose-400 bg-rose-50/70 text-stone-900'
                    : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                }`}
              >
                <div className="text-xs font-semibold">เกณฑ์เอเชีย (กรมอนามัย)</div>
                <div className="mt-0.5 text-[11px] text-stone-500">สมส่วน 18.5 – 22.9</div>
              </button>
              <button
                type="button"
                onClick={() => setBmiStandard('who')}
                className={`rounded-2xl border p-3 text-left transition-colors cursor-pointer ${
                  bmiStandard === 'who'
                    ? 'border-rose-400 bg-rose-50/70 text-stone-900'
                    : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                }`}
              >
                <div className="text-xs font-semibold">เกณฑ์สากล (WHO)</div>
                <div className="mt-0.5 text-[11px] text-stone-500">สมส่วน 18.5 – 24.9</div>
              </button>
            </div>
          </div>

          <div className="border-t border-stone-100 pt-4">
            <span className="block text-xs font-medium text-stone-500">
              จัดการข้อมูลนักเรียนและบันทึก ({studentCount} คน · {entryCount} รายการ)
            </span>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onLoadSampleData();
                  onClose();
                }}
                className="inline-flex h-9 items-center rounded-xl border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
              >
                โหลดข้อมูลตัวอย่างห้องเรียน
              </button>

              {(studentCount > 0 || entryCount > 0) && !confirmClear && (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex h-9 items-center rounded-xl border border-rose-200 bg-rose-50/70 px-3 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  ล้างข้อมูลทั้งหมด
                </button>
              )}

              {confirmClear && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllData();
                      onClose();
                    }}
                    className="inline-flex h-9 items-center rounded-xl bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                  >
                    ยืนยันล้างข้อมูลทั้งหมด
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="inline-flex h-9 items-center rounded-xl border border-stone-200 px-3 text-xs font-medium text-stone-600 hover:bg-stone-50 cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-stone-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-xl border border-stone-200 px-4 text-sm font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
            >
              ปิด
            </button>
            <button
              type="submit"
              className="h-10 rounded-xl bg-rose-500 px-4 text-sm font-semibold text-white hover:bg-rose-600 cursor-pointer"
            >
              บันทึกการตั้งค่า
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
