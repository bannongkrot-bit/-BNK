import {
  BmiClassification,
  BmiStandard,
  Gender,
  MeasurementEntry,
  Student,
} from '../types/health';

export const PRIMARY_GRADE_LEVELS: Array<{ code: string; fullName: string }> = [
  { code: 'อ.1', fullName: 'อนุบาล 1' },
  { code: 'อ.2', fullName: 'อนุบาล 2' },
  { code: 'อ.3', fullName: 'อนุบาล 3' },
  { code: 'ป.1', fullName: 'ประถมศึกษาปีที่ 1' },
  { code: 'ป.2', fullName: 'ประถมศึกษาปีที่ 2' },
  { code: 'ป.3', fullName: 'ประถมศึกษาปีที่ 3' },
  { code: 'ป.4', fullName: 'ประถมศึกษาปีที่ 4' },
  { code: 'ป.5', fullName: 'ประถมศึกษาปีที่ 5' },
  { code: 'ป.6', fullName: 'ประถมศึกษาปีที่ 6' },
];

export const PRESET_GRADES = [
  'อ.1',
  'อ.2',
  'อ.3',
  'ป.1',
  'ป.2',
  'ป.3',
  'ป.4',
  'ป.5',
  'ป.6',
  'ม.1',
  'ม.2',
  'ม.3',
  'ม.4',
  'ม.5',
  'ม.6',
];

export function getGenderLabel(gender: Gender): string {
  return gender === 'male' ? 'ชาย' : 'หญิง';
}

export function formatClassRoom(grade: string, room: string): string {
  const cleanGrade = grade.trim();
  const cleanRoom = room.trim();
  if (!cleanRoom) return cleanGrade;
  return `${cleanGrade}/${cleanRoom}`;
}

export function calculateBmi(weightKg: number, heightCm: number): number {
  if (
    !Number.isFinite(weightKg) ||
    !Number.isFinite(heightCm) ||
    weightKg <= 0 ||
    heightCm <= 0
  ) {
    return 0;
  }
  const heightM = heightCm / 100;
  return Number((weightKg / (heightM * heightM)).toFixed(1));
}

export function getHealthyWeightRange(
  heightCm: number,
  standard: BmiStandard
): { minKg: number; maxKg: number } {
  if (!Number.isFinite(heightCm) || heightCm <= 0) {
    return { minKg: 0, maxKg: 0 };
  }
  const heightM = heightCm / 100;
  const minBmi = 18.5;
  const maxBmi = standard === 'asian' ? 22.9 : 24.9;
  return {
    minKg: Number((minBmi * heightM * heightM).toFixed(1)),
    maxKg: Number((maxBmi * heightM * heightM).toFixed(1)),
  };
}

export function classifyBmi(bmi: number, standard: BmiStandard): BmiClassification {
  if (bmi < 18.5) {
    return {
      key: 'underweight',
      label: 'น้ำหนักน้อย / ผอม',
      description: 'ควรรับประทานอาหารให้ครบ 5 หมู่ และเสริมโปรตีนเพื่อการเจริญเติบโตที่แข็งแรง',
      rangeText: '< 18.5',
      textColorClass: 'text-sky-700',
      barColorClass: 'bg-sky-500',
      dotColorClass: 'bg-sky-600',
    };
  }

  if (standard === 'asian') {
    if (bmi < 23.0) {
      return {
        key: 'normal',
        label: 'สมส่วน (สุขภาพดี)',
        description: 'ดัชนีมวลกายอยู่ในเกณฑ์สมส่วน รักษาสมดุลอาหารและการออกกำลังกายต่อไป',
        rangeText: '18.5 – 22.9',
        textColorClass: 'text-teal-700',
        barColorClass: 'bg-teal-500',
        dotColorClass: 'bg-teal-600',
      };
    }
    if (bmi < 25.0) {
      return {
        key: 'overweight',
        label: 'ท้วม / น้ำหนักเกิน',
        description: 'เริ่มมีน้ำหนักเกินเกณฑ์เล็กน้อย แนะนำลดขนมหวานและเพิ่มกิจกรรมทางกาย',
        rangeText: '23.0 – 24.9',
        textColorClass: 'text-amber-700',
        barColorClass: 'bg-amber-500',
        dotColorClass: 'bg-amber-600',
      };
    }
    if (bmi < 30.0) {
      return {
        key: 'obese1',
        label: 'อ้วนระดับ 1',
        description: 'มีภาวะน้ำหนักเกินเกณฑ์มาตรฐาน ควรวางแผนควบคุมอาหารและออกกำลังกายสม่ำเสมอ',
        rangeText: '25.0 – 29.9',
        textColorClass: 'text-orange-700',
        barColorClass: 'bg-orange-500',
        dotColorClass: 'bg-orange-600',
      };
    }
    return {
      key: 'obese2',
      label: 'อ้วนระดับ 2',
      description: 'มีความเสี่ยงต่อปัญหาสุขภาพสูง ควรปรึกษาแพทย์หรือนักโภชนาการเพื่อดูแลอย่างเหมาะสม',
      rangeText: '≥ 30.0',
      textColorClass: 'text-rose-700',
      barColorClass: 'bg-rose-600',
      dotColorClass: 'bg-rose-600',
    };
  }

  if (bmi < 25.0) {
    return {
      key: 'normal',
      label: 'สมส่วน (ปกติ)',
      description: 'ดัชนีมวลกายอยู่ในเกณฑ์ปกติตามมาตรฐานสากล (WHO)',
      rangeText: '18.5 – 24.9',
      textColorClass: 'text-teal-700',
      barColorClass: 'bg-teal-500',
      dotColorClass: 'bg-teal-600',
    };
  }
  if (bmi < 30.0) {
    return {
      key: 'overweight',
      label: 'น้ำหนักเกินเกณฑ์',
      description: 'น้ำหนักเกินเกณฑ์มาตรฐานสากล แนะนำปรับสมดุลโภชนาการและออกกำลังกาย',
      rangeText: '25.0 – 29.9',
      textColorClass: 'text-amber-700',
      barColorClass: 'bg-amber-500',
      dotColorClass: 'bg-amber-600',
    };
  }
  return {
    key: 'obese1',
    label: 'ภาวะอ้วน',
    description: 'ดัชนีมวลกายสูงกว่าเกณฑ์มาตรฐานสากล ควรวางแผนดูแลสุขภาพอย่างปลอดภัย',
    rangeText: '≥ 30.0',
    textColorClass: 'text-rose-700',
    barColorClass: 'bg-rose-600',
    dotColorClass: 'bg-rose-600',
  };
}

export function getBmiSegments(standard: BmiStandard) {
  if (standard === 'asian') {
    return [
      { key: 'underweight', label: 'ผอม', range: '< 18.5', min: 14, max: 18.5, color: 'bg-sky-500' },
      { key: 'normal', label: 'สมส่วน', range: '18.5–22.9', min: 18.5, max: 23.0, color: 'bg-teal-500' },
      { key: 'overweight', label: 'ท้วม', range: '23.0–24.9', min: 23.0, max: 25.0, color: 'bg-amber-500' },
      { key: 'obese1', label: 'อ้วน 1', range: '25.0–29.9', min: 25.0, max: 30.0, color: 'bg-orange-500' },
      { key: 'obese2', label: 'อ้วน 2', range: '≥ 30.0', min: 30.0, max: 36.0, color: 'bg-rose-600' },
    ];
  }
  return [
    { key: 'underweight', label: 'ผอม', range: '< 18.5', min: 14, max: 18.5, color: 'bg-sky-500' },
    { key: 'normal', label: 'สมส่วน', range: '18.5–24.9', min: 18.5, max: 25.0, color: 'bg-teal-500' },
    { key: 'overweight', label: 'น้ำหนักเกิน', range: '25.0–29.9', min: 25.0, max: 30.0, color: 'bg-amber-500' },
    { key: 'obese1', label: 'อ้วน', range: '≥ 30.0', min: 30.0, max: 36.0, color: 'bg-rose-600' },
  ];
}

export function getTodayLocalIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentTimeLocal(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function shiftLocalIsoDate(daysOffset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatThaiDate(isoDate: string, includeYear = true): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('th-TH', {
    day: 'numeric',
    month: 'short',
    ...(includeYear ? { year: '2-digit' } : {}),
  }).format(date);
}

export function sortEntriesAscending(entries: MeasurementEntry[]): MeasurementEntry[] {
  return [...entries].sort((a, b) => {
    const keyA = `${a.date}T${a.time || '00:00'}`;
    const keyB = `${b.date}T${b.time || '00:00'}`;
    if (keyA !== keyB) return keyA.localeCompare(keyB);
    return a.createdAt - b.createdAt;
  });
}

export function sortEntriesDescending(entries: MeasurementEntry[]): MeasurementEntry[] {
  return sortEntriesAscending(entries).reverse();
}

export function sortStudents(students: Student[]): Student[] {
  return [...students].sort((a, b) => {
    const gradeIdxA = PRESET_GRADES.indexOf(a.grade);
    const gradeIdxB = PRESET_GRADES.indexOf(b.grade);
    if (gradeIdxA !== -1 && gradeIdxB !== -1 && gradeIdxA !== gradeIdxB) {
      return gradeIdxA - gradeIdxB;
    }
    if (a.grade !== b.grade) return a.grade.localeCompare(b.grade, 'th');
    if (a.room !== b.room) return a.room.localeCompare(b.room, 'th', { numeric: true });
    if (a.studentNumber && b.studentNumber) {
      return a.studentNumber.localeCompare(b.studentNumber, 'th', { numeric: true });
    }
    return a.name.localeCompare(b.name, 'th');
  });
}

export function createSampleClassroomData(): {
  students: Student[];
  entries: MeasurementEntry[];
} {
  const now = Date.now();
  const students: Student[] = [
    { id: 'stu-k1-1', studentNumber: '1', name: 'ด.ญ. น้ำหวาน สดใส', gender: 'female', grade: 'อ.1', room: '1', targetWeightKg: 15.0, createdAt: now + 1 },
    { id: 'stu-k1-2', studentNumber: '2', name: 'ด.ช. พอใจ ใจเย็น', gender: 'male', grade: 'อ.1', room: '1', targetWeightKg: 15.5, createdAt: now + 2 },
    { id: 'stu-k2-1', studentNumber: '1', name: 'ด.ญ. ใบตอง อ่อนหวาน', gender: 'female', grade: 'อ.2', room: '1', targetWeightKg: 17.0, createdAt: now + 3 },
    { id: 'stu-k2-2', studentNumber: '3', name: 'ด.ช. ข้าวปั้น ร่าเริง', gender: 'male', grade: 'อ.2', room: '1', targetWeightKg: 18.0, createdAt: now + 4 },
    { id: 'stu-k2-3', studentNumber: '4', name: 'ด.ญ. พิมพ์ใจ น่ารัก', gender: 'female', grade: 'อ.2', room: '2', targetWeightKg: 17.5, createdAt: now + 5 },
    { id: 'stu-k3-1', studentNumber: '1', name: 'ด.ช. ปันปัน มุ่งมั่น', gender: 'male', grade: 'อ.3', room: '1', targetWeightKg: 20.0, createdAt: now + 6 },
    { id: 'stu-k3-2', studentNumber: '2', name: 'ด.ญ. ขนมผิง ยิ้มแย้ม', gender: 'female', grade: 'อ.3', room: '1', targetWeightKg: 19.5, createdAt: now + 7 },
    { id: 'stu-p1-1', studentNumber: '1', name: 'ด.ญ. ปิ่นโต อบอุ่น', gender: 'female', grade: 'ป.1', room: '1', targetWeightKg: 22.0, createdAt: now + 8 },
    { id: 'stu-p1-2', studentNumber: '2', name: 'ด.ช. นาวา ก้าวหน้า', gender: 'male', grade: 'ป.1', room: '1', targetWeightKg: 23.0, createdAt: now + 9 },
    { id: 'stu-p2-1', studentNumber: '3', name: 'ด.ช. ตะวัน สว่างไสว', gender: 'male', grade: 'ป.2', room: '1', targetWeightKg: 26.0, createdAt: now + 10 },
    { id: 'stu-p2-2', studentNumber: '5', name: 'ด.ญ. แก้มใส สุขใจ', gender: 'female', grade: 'ป.2', room: '2', targetWeightKg: 25.0, createdAt: now + 11 },
    { id: 'stu-p3-1', studentNumber: '1', name: 'ด.ญ. ลูกหว้า ตั้งใจ', gender: 'female', grade: 'ป.3', room: '1', targetWeightKg: 29.0, createdAt: now + 12 },
    { id: 'stu-p3-2', studentNumber: '4', name: 'ด.ช. ขุนเขา แข็งแรง', gender: 'male', grade: 'ป.3', room: '1', targetWeightKg: 30.0, createdAt: now + 13 },
    { id: 'stu-p4-1', studentNumber: '2', name: 'ด.ช. กวิน ว่องไว', gender: 'male', grade: 'ป.4', room: '1', targetWeightKg: 34.0, createdAt: now + 14 },
    { id: 'stu-p4-2', studentNumber: '6', name: 'ด.ญ. ดาวเหนือ อดทน', gender: 'female', grade: 'ป.4', room: '2', targetWeightKg: 33.0, createdAt: now + 15 },
    { id: 'stu-p5-1', studentNumber: '1', name: 'ด.ญ. ข้าวหอม อ่อนน้อม', gender: 'female', grade: 'ป.5', room: '1', targetWeightKg: 39.0, createdAt: now + 16 },
    { id: 'stu-p5-2', studentNumber: '3', name: 'ด.ช. สายลม มั่นคง', gender: 'male', grade: 'ป.5', room: '1', targetWeightKg: 41.0, createdAt: now + 17 },
    { id: 'stu-1', studentNumber: '1', name: 'ด.ญ. มะลิ ใจดี', gender: 'female', grade: 'ป.6', room: '1', targetWeightKg: 43.0, createdAt: now + 18 },
    { id: 'stu-2', studentNumber: '2', name: 'ด.ช. ต้นกล้า รักเรียน', gender: 'male', grade: 'ป.6', room: '1', targetWeightKg: 47.0, createdAt: now + 19 },
    { id: 'stu-3', studentNumber: '5', name: 'ด.ญ. ใบบัว สุขสันต์', gender: 'female', grade: 'ป.6', room: '2', targetWeightKg: 44.0, createdAt: now + 20 },
    { id: 'stu-4', studentNumber: '8', name: 'ด.ช. ภูผา กล้าหาญ', gender: 'male', grade: 'ป.6', room: '2', targetWeightKg: 50.0, createdAt: now + 21 },
  ];

  const rawEntries: Array<{
    studentId: string;
    offset: number;
    time: string;
    weightKg: number;
    heightCm: number;
    note?: string;
  }> = [
    // stu-1 has 7 entries so linear regression Projected Trend shines immediately
    { studentId: 'stu-1', offset: -26, time: '08:15', weightKg: 46.2, heightCm: 151.0, note: 'ตรวจสุขภาพต้นเดือน' },
    { studentId: 'stu-1', offset: -21, time: '08:20', weightKg: 45.8, heightCm: 151.0 },
    { studentId: 'stu-1', offset: -16, time: '08:10', weightKg: 45.5, heightCm: 151.2, note: 'ชั่งตอนเช้าหลังเข้าแถว' },
    { studentId: 'stu-1', offset: -11, time: '08:25', weightKg: 45.1, heightCm: 151.2 },
    { studentId: 'stu-1', offset: -6, time: '08:15', weightKg: 44.8, heightCm: 151.5, note: 'หลังชั่วโมงพละ' },
    { studentId: 'stu-1', offset: -2, time: '08:10', weightKg: 44.5, heightCm: 151.5 },
    { studentId: 'stu-1', offset: 0, time: '08:15', weightKg: 44.2, heightCm: 151.6, note: 'ชั่งตอนเช้าก่อนอาหาร' },

    // Other grades & rooms
    { studentId: 'stu-k1-1', offset: -5, time: '08:30', weightKg: 14.8, heightCm: 98.5, note: 'ตรวจสุขภาพประจำเดือน' },
    { studentId: 'stu-k1-2', offset: -5, time: '08:35', weightKg: 15.6, heightCm: 100.2 },
    { studentId: 'stu-k2-1', offset: -4, time: '08:40', weightKg: 16.9, heightCm: 104.5 },
    { studentId: 'stu-k2-2', offset: -4, time: '08:45', weightKg: 18.2, heightCm: 106.0 },
    { studentId: 'stu-k2-3', offset: -4, time: '08:50', weightKg: 17.4, heightCm: 105.2 },
    { studentId: 'stu-k3-1', offset: -3, time: '09:00', weightKg: 20.4, heightCm: 112.0 },
    { studentId: 'stu-k3-2', offset: -3, time: '09:05', weightKg: 19.6, heightCm: 110.8 },
    { studentId: 'stu-p1-1', offset: -3, time: '09:15', weightKg: 21.8, heightCm: 118.5 },
    { studentId: 'stu-p1-2', offset: -3, time: '09:20', weightKg: 23.1, heightCm: 120.2 },
    { studentId: 'stu-p2-1', offset: -2, time: '09:30', weightKg: 26.4, heightCm: 125.0 },
    { studentId: 'stu-p2-2', offset: -2, time: '09:35', weightKg: 24.9, heightCm: 124.2 },
    { studentId: 'stu-p3-1', offset: -2, time: '09:45', weightKg: 28.8, heightCm: 131.0 },
    { studentId: 'stu-p3-2', offset: -2, time: '09:50', weightKg: 30.5, heightCm: 132.6 },
    { studentId: 'stu-p4-1', offset: -1, time: '10:00', weightKg: 34.2, heightCm: 138.0 },
    { studentId: 'stu-p4-2', offset: -1, time: '10:05', weightKg: 33.4, heightCm: 137.2 },
    { studentId: 'stu-p5-1', offset: -1, time: '10:15', weightKg: 39.2, heightCm: 145.5 },
    { studentId: 'stu-p5-2', offset: -1, time: '10:20', weightKg: 41.5, heightCm: 147.0 },
    { studentId: 'stu-2', offset: -20, time: '08:30', weightKg: 49.4, heightCm: 154.0, note: 'ตรวจสุขภาพต้นเดือน' },
    { studentId: 'stu-2', offset: -10, time: '08:30', weightKg: 48.9, heightCm: 154.3 },
    { studentId: 'stu-2', offset: 0, time: '08:30', weightKg: 48.5, heightCm: 154.5, note: 'ชั่งตอนเช้า' },
    { studentId: 'stu-3', offset: -14, time: '09:00', weightKg: 43.2, heightCm: 150.0 },
    { studentId: 'stu-3', offset: -1, time: '09:05', weightKg: 43.5, heightCm: 150.2, note: 'ห้องพยาบาล' },
    { studentId: 'stu-4', offset: -14, time: '09:15', weightKg: 55.6, heightCm: 156.0 },
    { studentId: 'stu-4', offset: -1, time: '09:15', weightKg: 54.9, heightCm: 156.4, note: 'หลังออกกำลังกาย' },
  ];

  const entries: MeasurementEntry[] = rawEntries.map((item, idx) => ({
    id: `sample-entry-${idx + 1}-${now}`,
    studentId: item.studentId,
    date: shiftLocalIsoDate(item.offset),
    time: item.time,
    weightKg: item.weightKg,
    heightCm: item.heightCm,
    note: item.note,
    createdAt: now + 100 + idx,
  }));

  return { students, entries };
}

export function exportEntriesToCsv(
  entries: MeasurementEntry[],
  studentsById: Map<string, Student>,
  standard: BmiStandard
): string {
  const header = [
    'เลขที่/รหัส',
    'ชื่อนักเรียน',
    'เพศ',
    'ระดับชั้น',
    'ห้อง',
    'วันที่',
    'เวลา',
    'น้ำหนัก (กก.)',
    'ส่วนสูง (ซม.)',
    'BMI',
    'เกณฑ์สุขภาพ',
    'หมายเหตุ',
  ];
  const sorted = sortEntriesDescending(entries);
  const rows = sorted.map((e) => {
    const student = studentsById.get(e.studentId);
    const bmi = calculateBmi(e.weightKg, e.heightCm);
    const status = classifyBmi(bmi, standard).label;
    const escapedNote = `"${(e.note ?? '').replace(/"/g, '""')}"`;
    const escapedName = `"${(student?.name ?? 'ไม่ระบุ').replace(/"/g, '""')}"`;
    return [
      `"${student?.studentNumber ?? ''}"`,
      escapedName,
      student ? getGenderLabel(student.gender) : '',
      `"${student?.grade ?? ''}"`,
      `"${student?.room ?? ''}"`,
      e.date,
      e.time,
      e.weightKg.toFixed(1),
      e.heightCm.toFixed(1),
      bmi.toFixed(1),
      `"${status}"`,
      escapedNote,
    ].join(',');
  });
  return '\uFEFF' + [header.join(','), ...rows].join('\n');
}
