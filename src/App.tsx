import { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { CheckCircle2, FileSpreadsheet, Heart, SlidersHorizontal } from 'lucide-react';
import { motion } from 'motion/react';
import { Header } from './components/Header';
import { ClassroomSummary } from './components/ClassroomSummary';
import { GradeDashboard } from './components/GradeDashboard';
import { StudentDirectory } from './components/StudentDirectory';
import { StudentModal } from './components/StudentModal';
import { TrendChart } from './components/TrendChart';
import { BmiSpectrum } from './components/BmiSpectrum';
import { LogForm } from './components/LogForm';
import { HistoryTable } from './components/HistoryTable';
import { SettingsModal } from './components/SettingsModal';
import { GoogleSheetsModal } from './components/GoogleSheetsModal';
import { getAccessToken, initAuth } from './services/googleAuth';
import {
  Gender,
  GenderFilter,
  MeasurementEntry,
  Student,
  UserSettings,
} from './types/health';
import {
  calculateBmi,
  createSampleClassroomData,
  getCurrentTimeLocal,
  getGenderLabel,
  getTodayLocalIso,
  PRESET_GRADES,
  sortEntriesDescending,
  sortStudents,
} from './utils/bmi';

const STUDENTS_STORAGE_KEY = 'somdul_students_v3';
const ENTRIES_STORAGE_KEY = 'somdul_entries_v3';
const SETTINGS_STORAGE_KEY = 'somdul_settings_v2';
const INITIALIZED_KEY = 'somdul_initialized_v3';
const COMPANION_IMG = '/src/assets/images/cute_wellness_companion_1795744573160.jpg';

const DEFAULT_SETTINGS: UserSettings = {
  bmiStandard: 'asian',
};

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'อรุณสวัสดิ์! มาดูแลสุขภาพเด็กๆ กันนะ';
  if (hour >= 12 && hour < 17) return 'สวัสดีตอนบ่าย อย่าลืมให้เด็กๆ ดื่มน้ำให้เพียงพอนะ';
  return 'สวัสดีตอนเย็น สรุปข้อมูลสุขภาพประจำวันได้เลยนะ';
}

function loadInitialClassroomState(): {
  students: Student[];
  entries: MeasurementEntry[];
} {
  try {
    const rawStudents = localStorage.getItem(STUDENTS_STORAGE_KEY);
    const rawEntries = localStorage.getItem(ENTRIES_STORAGE_KEY);
    if (rawStudents && rawEntries) {
      const parsedStudents = JSON.parse(rawStudents);
      const parsedEntries = JSON.parse(rawEntries);
      if (Array.isArray(parsedStudents) && Array.isArray(parsedEntries)) {
        return { students: parsedStudents, entries: parsedEntries };
      }
    }
    const alreadyInit = localStorage.getItem(INITIALIZED_KEY);
    if (!alreadyInit) {
      const sample = createSampleClassroomData();
      localStorage.setItem(STUDENTS_STORAGE_KEY, JSON.stringify(sample.students));
      localStorage.setItem(ENTRIES_STORAGE_KEY, JSON.stringify(sample.entries));
      localStorage.setItem(INITIALIZED_KEY, 'true');
      return sample;
    }
  } catch {
    // Fallback gracefully
  }
  return { students: [], entries: [] };
}

function loadInitialSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        bmiStandard: parsed.bmiStandard === 'who' ? 'who' : 'asian',
      };
    }
  } catch {
    // Fallback
  }
  return DEFAULT_SETTINGS;
}

export default function App() {
  const [initialData] = useState(loadInitialClassroomState);
  const [students, setStudents] = useState<Student[]>(initialData.students);
  const [entries, setEntries] = useState<MeasurementEntry[]>(initialData.entries);
  const [settings, setSettings] = useState<UserSettings>(loadInitialSettings);

  // Directory filters
  const [selectedGrade, setSelectedGrade] = useState<string>('all');
  const [selectedRoom, setSelectedRoom] = useState<string>('all');
  const [genderFilter, setGenderFilter] = useState<GenderFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Selected student & modals
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    () =>
      initialData.students.find((s) => s.id === 'stu-1')?.id ??
      initialData.students[0]?.id ??
      null
  );
  const [editingEntry, setEditingEntry] = useState<MeasurementEntry | null>(null);
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isSheetsModalOpen, setIsSheetsModalOpen] = useState(false);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [hasGoogleToken, setHasGoogleToken] = useState<boolean>(() => Boolean(getAccessToken()));
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const weightInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return initAuth((user) => {
      setGoogleUser(user);
      setHasGoogleToken(Boolean(user && getAccessToken()));
    });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STUDENTS_STORAGE_KEY, JSON.stringify(students));
      localStorage.setItem(ENTRIES_STORAGE_KEY, JSON.stringify(entries));
      localStorage.setItem(INITIALIZED_KEY, 'true');
    } catch {
      // Ignore storage quota errors
    }
  }, [students, entries]);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const sortedStudents = useMemo(() => sortStudents(students), [students]);

  const studentsById = useMemo(() => {
    const map = new Map<string, Student>();
    students.forEach((s) => map.set(s.id, s));
    return map;
  }, [students]);

  // Latest entry per student
  const latestByStudentId = useMemo(() => {
    const grouped = new Map<string, MeasurementEntry[]>();
    entries.forEach((entry) => {
      const list = grouped.get(entry.studentId) ?? [];
      list.push(entry);
      grouped.set(entry.studentId, list);
    });
    const latestMap = new Map<string, MeasurementEntry>();
    grouped.forEach((list, studentId) => {
      const desc = sortEntriesDescending(list);
      if (desc[0]) latestMap.set(studentId, desc[0]);
    });
    return latestMap;
  }, [entries]);

  // Dynamic grade and room dropdown options
  const gradeOptions = useMemo(() => {
    const unique = Array.from(new Set(students.map((s) => s.grade)));
    return unique.sort((a, b) => {
      const idxA = PRESET_GRADES.indexOf(a);
      const idxB = PRESET_GRADES.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      return a.localeCompare(b, 'th');
    });
  }, [students]);

  const roomOptions = useMemo(() => {
    const pool =
      selectedGrade === 'all'
        ? students
        : students.filter((s) => s.grade === selectedGrade);
    const unique = Array.from(new Set(pool.map((s) => s.room)));
    return unique.sort((a, b) => a.localeCompare(b, 'th', { numeric: true }));
  }, [students, selectedGrade]);

  // Reset room filter if selected room doesn't exist under newly selected grade
  useEffect(() => {
    if (selectedRoom !== 'all' && !roomOptions.includes(selectedRoom)) {
      setSelectedRoom('all');
    }
  }, [selectedRoom, roomOptions]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedStudents.filter((s) => {
      if (selectedGrade !== 'all' && s.grade !== selectedGrade) return false;
      if (selectedRoom !== 'all' && s.room !== selectedRoom) return false;
      if (genderFilter !== 'all' && s.gender !== genderFilter) return false;
      if (q) {
        const matchName = s.name.toLowerCase().includes(q);
        const matchNum = (s.studentNumber ?? '').toLowerCase().includes(q);
        const matchRoom = `${s.grade}/${s.room}`.toLowerCase().includes(q);
        if (!matchName && !matchNum && !matchRoom) return false;
      }
      return true;
    });
  }, [sortedStudents, selectedGrade, selectedRoom, genderFilter, searchQuery]);

  const filteredStudentIds = useMemo(
    () => new Set(filteredStudents.map((s) => s.id)),
    [filteredStudents]
  );

  // Keep selectedStudentId valid within filteredStudents or fall back gracefully
  useEffect(() => {
    if (filteredStudents.length === 0) {
      if (students.length === 0) {
        setSelectedStudentId(null);
      }
      return;
    }
    if (!selectedStudentId || !filteredStudentIds.has(selectedStudentId)) {
      setSelectedStudentId(filteredStudents[0].id);
      setEditingEntry(null);
    }
  }, [filteredStudents, filteredStudentIds, selectedStudentId, students.length]);

  const selectedStudent = useMemo(
    () => (selectedStudentId ? studentsById.get(selectedStudentId) ?? null : null),
    [selectedStudentId, studentsById]
  );

  const selectedStudentEntries = useMemo(() => {
    if (!selectedStudent) return [];
    return entries.filter((e) => e.studentId === selectedStudent.id);
  }, [entries, selectedStudent]);

  const selectedStudentLatest = useMemo(
    () => (selectedStudent ? latestByStudentId.get(selectedStudent.id) ?? null : null),
    [selectedStudent, latestByStudentId]
  );

  const selectedStudentBmi = selectedStudentLatest
    ? calculateBmi(selectedStudentLatest.weightKg, selectedStudentLatest.heightCm)
    : null;

  const filterLabel = useMemo(() => {
    const parts: string[] = [];
    if (selectedGrade !== 'all') {
      parts.push(
        selectedRoom !== 'all' ? `${selectedGrade}/${selectedRoom}` : `ชั้น ${selectedGrade}`
      );
    } else if (selectedRoom !== 'all') {
      parts.push(`ห้อง ${selectedRoom}`);
    } else {
      parts.push('ทุกชั้นเรียน');
    }
    if (genderFilter !== 'all') {
      parts.push(getGenderLabel(genderFilter));
    }
    return parts.join(' · ');
  }, [selectedGrade, selectedRoom, genderFilter]);

  const focusLogForm = () => {
    const formEl = document.getElementById('log-form');
    if (formEl) {
      formEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    window.setTimeout(() => {
      weightInputRef.current?.focus();
      weightInputRef.current?.select();
    }, 250);
  };

  const openAddStudentModal = () => {
    setEditingStudent(null);
    setIsStudentModalOpen(true);
  };

  const openEditStudentModal = (student: Student) => {
    setEditingStudent(student);
    setIsStudentModalOpen(true);
  };

  const handleSaveStudent = (data: {
    id?: string;
    name: string;
    studentNumber: string;
    gender: Gender;
    grade: string;
    room: string;
    targetWeightKg: number | null;
    initialWeightKg?: number;
    initialHeightCm?: number;
  }) => {
    if (data.id) {
      setStudents((prev) =>
        prev.map((s) =>
          s.id === data.id
            ? {
                ...s,
                name: data.name,
                studentNumber: data.studentNumber || undefined,
                gender: data.gender,
                grade: data.grade,
                room: data.room,
                targetWeightKg: data.targetWeightKg,
              }
            : s
        )
      );
      setToastMessage(`อัปเดตข้อมูล ${data.name} เรียบร้อยแล้ว`);
    } else {
      const now = Date.now();
      const newStudentId = `stu-${now}-${Math.random().toString(36).slice(2, 6)}`;
      const newStudent: Student = {
        id: newStudentId,
        name: data.name,
        studentNumber: data.studentNumber || undefined,
        gender: data.gender,
        grade: data.grade,
        room: data.room,
        targetWeightKg: data.targetWeightKg,
        createdAt: now,
      };
      setStudents((prev) => [...prev, newStudent]);

      if (data.initialWeightKg !== undefined && data.initialHeightCm !== undefined) {
        const initEntry: MeasurementEntry = {
          id: `entry-${now}-${Math.random().toString(36).slice(2, 6)}`,
          studentId: newStudentId,
          date: getTodayLocalIso(),
          time: getCurrentTimeLocal(),
          weightKg: data.initialWeightKg,
          heightCm: data.initialHeightCm,
          note: 'บันทึกแรกเข้า',
          createdAt: now + 1,
        };
        setEntries((prev) => [...prev, initEntry]);
      }

      setSelectedGrade('all');
      setSelectedRoom('all');
      setGenderFilter('all');
      setSelectedStudentId(newStudentId);
      setToastMessage(`เพิ่มนักเรียน ${data.name} เรียบร้อยแล้ว`);
    }
  };

  const handleDeleteStudent = (id: string) => {
    const target = studentsById.get(id);
    setStudents((prev) => prev.filter((s) => s.id !== id));
    setEntries((prev) => prev.filter((e) => e.studentId !== id));
    if (editingEntry?.studentId === id) {
      setEditingEntry(null);
    }
    if (selectedStudentId === id) {
      setSelectedStudentId(null);
    }
    setToastMessage(
      target ? `ลบข้อมูล ${target.name} แล้ว` : 'ลบข้อมูลนักเรียนเรียบร้อยแล้ว'
    );
  };

  const handleSaveEntry = (data: {
    id?: string;
    studentId: string;
    date: string;
    time: string;
    weightKg: number;
    heightCm: number;
    note: string;
  }) => {
    if (data.id) {
      setEntries((prev) =>
        prev.map((item) =>
          item.id === data.id
            ? {
                ...item,
                date: data.date,
                time: data.time,
                weightKg: data.weightKg,
                heightCm: data.heightCm,
                note: data.note || undefined,
              }
            : item
        )
      );
      setEditingEntry(null);
      setToastMessage('อัปเดตบันทึกเรียบร้อยแล้ว');
    } else {
      const newEntry: MeasurementEntry = {
        id: `entry-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        studentId: data.studentId,
        date: data.date,
        time: data.time,
        weightKg: data.weightKg,
        heightCm: data.heightCm,
        note: data.note || undefined,
        createdAt: Date.now(),
      };
      setEntries((prev) => [...prev, newEntry]);
      setToastMessage('บันทึกค่าน้ำหนักและส่วนสูงเรียบร้อยแล้ว');
    }
  };

  const handleDeleteEntry = (id: string) => {
    setEntries((prev) => prev.filter((item) => item.id !== id));
    if (editingEntry?.id === id) {
      setEditingEntry(null);
    }
    setToastMessage('ลบรายการบันทึกแล้ว');
  };

  const handleEditEntry = (entry: MeasurementEntry) => {
    setSelectedStudentId(entry.studentId);
    setEditingEntry(entry);
    focusLogForm();
  };

  const handleLoadSampleData = () => {
    const sample = createSampleClassroomData();
    setStudents(sample.students);
    setEntries(sample.entries);
    setSelectedGrade('all');
    setSelectedRoom('all');
    setGenderFilter('all');
    setSearchQuery('');
    setSelectedStudentId(sample.students[0]?.id ?? null);
    setEditingEntry(null);
    setToastMessage('โหลดข้อมูลตัวอย่างห้องเรียนเรียบร้อยแล้ว');
  };

  const handleClearAllData = () => {
    setStudents([]);
    setEntries([]);
    setSelectedStudentId(null);
    setEditingEntry(null);
    setToastMessage('ล้างข้อมูลนักเรียนและบันทึกทั้งหมดแล้ว');
  };

  const handleImportFromSheets = (
    nextStudents: Student[],
    nextEntries: MeasurementEntry[],
    summaryText: string
  ) => {
    setStudents(nextStudents);
    setEntries(nextEntries);
    setSelectedGrade('all');
    setSelectedRoom('all');
    setGenderFilter('all');
    setSearchQuery('');
    setSelectedStudentId((prev) =>
      prev && nextStudents.some((s) => s.id === prev)
        ? prev
        : nextStudents[0]?.id ?? null
    );
    setEditingEntry(null);
    setToastMessage(summaryText);
  };

  return (
    <div className="min-h-screen bg-cute-notebook text-stone-800 flex flex-col">
      <Header onAddStudentClick={openAddStudentModal} />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Cozy Companion Welcome Banner */}
        <motion.section
          id="overview"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col gap-4 rounded-3xl border border-rose-200/80 bg-gradient-to-r from-[#FFF4F1] via-white to-[#EFFAF5] p-5 shadow-[0_8px_28px_-14px_rgba(244,63,94,0.2)] sm:flex-row sm:items-center sm:justify-between sm:p-6"
        >
          <div className="flex items-center gap-4 sm:gap-5">
            {!heroImgFailed ? (
              <img
                src={COMPANION_IMG}
                alt="น้องหมีสมดุลพร้อมสายวัดและต้นอ่อน"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="h-20 w-20 shrink-0 rounded-2xl border border-stone-200/80 bg-[#FFFBF7] object-cover sm:h-24 sm:w-24"
              />
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-500 sm:h-24 sm:w-24">
                <Heart className="h-8 w-8" aria-hidden="true" />
              </div>
            )}

            <div>
              <p className="text-xs font-medium text-rose-600">{getTimeGreeting()}</p>
              <h1 className="font-display mt-0.5 text-2xl font-bold tracking-tight text-stone-800 sm:text-3xl text-balance">
                สมุดบันทึกน้ำหนักและส่วนสูงนักเรียน
              </h1>
              <p className="mt-1 text-sm text-stone-600">
                เพิ่มรายชื่อนักเรียน แยกตามระดับชั้น ห้องเรียน และเพศ ชาย-หญิง พร้อมกราฟแนวโน้มรายบุคคล
              </p>
            </div>
          </div>

          <div className="flex flex-wrap shrink-0 items-center gap-2.5 self-start sm:self-center">
            <button
              type="button"
              onClick={() => setIsSheetsModalOpen(true)}
              className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 text-xs font-semibold text-emerald-800 transition-colors hover:border-emerald-300 hover:bg-emerald-100/80 cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              <span>Google Sheets</span>
              {googleUser && hasGoogleToken && (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-xl border border-stone-200 bg-white px-4 text-xs font-semibold text-stone-700 transition-colors hover:border-rose-200 hover:bg-rose-50/50 hover:text-rose-700 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>ตั้งค่าเกณฑ์และข้อมูล</span>
            </button>
          </div>
        </motion.section>

        {/* Classroom & Gender Breakdown Summary */}
        <ClassroomSummary
          filteredStudents={filteredStudents}
          latestByStudentId={latestByStudentId}
          bmiStandard={settings.bmiStandard}
          filterLabel={filterLabel}
        />

        {/* Grade-Level Dashboard (อนุบาล 1 – ประถมศึกษาปีที่ 6, Male/Female) */}
        <GradeDashboard
          students={students}
          latestByStudentId={latestByStudentId}
          selectedGrade={selectedGrade}
          onSelectGrade={(g) => {
            setSelectedGrade(g);
            setSelectedRoom('all');
          }}
        />

        {/* Main 2-Column Workspace: Student Directory + Individual Tracking */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4 lg:sticky lg:top-24">
            <StudentDirectory
              students={sortedStudents}
              filteredStudents={filteredStudents}
              selectedStudentId={selectedStudent?.id ?? null}
              latestByStudentId={latestByStudentId}
              bmiStandard={settings.bmiStandard}
              gradeOptions={gradeOptions}
              roomOptions={roomOptions}
              selectedGrade={selectedGrade}
              selectedRoom={selectedRoom}
              genderFilter={genderFilter}
              searchQuery={searchQuery}
              onSelectGrade={setSelectedGrade}
              onSelectRoom={setSelectedRoom}
              onChangeGenderFilter={setGenderFilter}
              onChangeSearchQuery={setSearchQuery}
              onSelectStudent={(id) => {
                setSelectedStudentId(id);
                setEditingEntry(null);
              }}
              onAddStudent={openAddStudentModal}
              onEditStudent={openEditStudentModal}
              onDeleteStudent={handleDeleteStudent}
            />
          </div>

          <div className="space-y-6 lg:col-span-8">
            <LogForm
              student={selectedStudent}
              latestWeightKg={selectedStudentLatest?.weightKg ?? 45.0}
              latestHeightCm={selectedStudentLatest?.heightCm ?? 150.0}
              bmiStandard={settings.bmiStandard}
              editingEntry={editingEntry}
              weightInputRef={weightInputRef}
              onSave={handleSaveEntry}
              onCancelEdit={() => setEditingEntry(null)}
              onAddStudent={openAddStudentModal}
            />

            <TrendChart
              entries={selectedStudentEntries}
              targetWeightKg={selectedStudent?.targetWeightKg ?? null}
              studentName={selectedStudent?.name}
            />

            <BmiSpectrum
              weightKg={selectedStudentLatest?.weightKg ?? null}
              heightCm={selectedStudentLatest?.heightCm ?? null}
              bmi={selectedStudentBmi}
              standard={settings.bmiStandard}
              onChangeStandard={(std) =>
                setSettings((prev) => ({ ...prev, bmiStandard: std }))
              }
            />
          </div>
        </div>

        {/* History Ledger Table */}
        <HistoryTable
          entries={entries}
          studentsById={studentsById}
          selectedStudent={selectedStudent}
          filteredStudentIds={filteredStudentIds}
          bmiStandard={settings.bmiStandard}
          onEdit={handleEditEntry}
          onDelete={handleDeleteEntry}
          onLoadSample={handleLoadSampleData}
          onFocusLogForm={() => {
            if (!selectedStudent) {
              openAddStudentModal();
            } else {
              focusLogForm();
            }
          }}
        />
      </main>

      <footer className="border-t border-stone-200/80 bg-white py-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 text-xs text-stone-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            สมดุล — ข้อมูลนักเรียนและบันทึกสุขภาพทั้งหมดจัดเก็บไว้ในเบราว์เซอร์ของคุณอย่างเป็นส่วนตัว
          </p>
          <p>ค่า BMI เป็นเพียงการประเมินเบื้องต้น ไม่ใช่การวินิจฉัยทางการแพทย์</p>
        </div>
      </footer>

      <StudentModal
        isOpen={isStudentModalOpen}
        editingStudent={editingStudent}
        defaultGrade={selectedGrade}
        defaultRoom={selectedRoom}
        onClose={() => {
          setIsStudentModalOpen(false);
          setEditingStudent(null);
        }}
        onSave={handleSaveStudent}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        settings={settings}
        studentCount={students.length}
        entryCount={entries.length}
        onClose={() => setIsSettingsOpen(false)}
        onSaveSettings={(next) => {
          setSettings(next);
          setToastMessage('บันทึกการตั้งค่าแล้ว');
        }}
        onLoadSampleData={handleLoadSampleData}
        onClearAllData={handleClearAllData}
      />

      <GoogleSheetsModal
        isOpen={isSheetsModalOpen}
        user={googleUser}
        hasAccessToken={hasGoogleToken}
        students={students}
        entries={entries}
        bmiStandard={settings.bmiStandard}
        onClose={() => setIsSheetsModalOpen(false)}
        onAuthChanged={(hasToken) => setHasGoogleToken(hasToken)}
        onImportData={handleImportFromSheets}
        onNotify={(msg) => setToastMessage(msg)}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-2xl border border-stone-200 bg-stone-800 px-4 py-3 text-sm font-medium text-white shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
