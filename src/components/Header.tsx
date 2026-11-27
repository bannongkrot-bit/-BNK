import React from 'react';
import { UserPlus } from 'lucide-react';

interface HeaderProps {
  onAddStudentClick: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onAddStudentClick }) => {
  return (
    <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#FFFBF7]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        <a
          href="#overview"
          className="font-display shrink-0 whitespace-nowrap text-2xl font-bold tracking-tight text-stone-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 rounded-lg"
        >
          สมดุล
        </a>

        <nav
          aria-label="เมนูหลัก"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-600"
        >
          <a
            href="#overview"
            className="whitespace-nowrap shrink-0 py-1 hover:text-rose-600 hover:underline hover:underline-offset-4 transition-colors"
          >
            ภาพรวม
          </a>
          <a
            href="#grade-dashboard"
            className="whitespace-nowrap shrink-0 py-1 hover:text-rose-600 hover:underline hover:underline-offset-4 transition-colors"
          >
            สรุป อ.1–ป.6
          </a>
          <a
            href="#students"
            className="whitespace-nowrap shrink-0 py-1 hover:text-rose-600 hover:underline hover:underline-offset-4 transition-colors"
          >
            รายชื่อนักเรียน
          </a>
          <a
            href="#history"
            className="whitespace-nowrap shrink-0 py-1 hover:text-rose-600 hover:underline hover:underline-offset-4 transition-colors"
          >
            สมุดบันทึก
          </a>
        </nav>

        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={onAddStudentClick}
            className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-rose-500 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-all duration-150 hover:bg-rose-600 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 cursor-pointer"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>เพิ่มนักเรียน</span>
          </button>
        </div>
      </div>
    </header>
  );
};
