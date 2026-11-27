export type BmiStandard = 'asian' | 'who';

export type Gender = 'male' | 'female';

export type GenderFilter = 'all' | Gender;

export type MetricTab = 'weight' | 'height' | 'bmi';

export type TimeRange = '7d' | '30d' | '90d' | 'all';

export type BmiCategoryKey =
  | 'underweight'
  | 'normal'
  | 'overweight'
  | 'obese1'
  | 'obese2';

export interface Student {
  id: string;
  studentNumber?: string;
  name: string;
  gender: Gender;
  grade: string; // e.g. 'ป.4', 'ม.1', 'อ.2'
  room: string; // e.g. '1', '2'
  targetWeightKg: number | null;
  createdAt: number;
}

export interface MeasurementEntry {
  id: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  weightKg: number;
  heightCm: number;
  note?: string;
  createdAt: number;
}

export interface UserSettings {
  bmiStandard: BmiStandard;
}

export interface BmiClassification {
  key: BmiCategoryKey;
  label: string;
  description: string;
  rangeText: string;
  textColorClass: string;
  barColorClass: string;
  dotColorClass: string;
}
