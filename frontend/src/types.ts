export type Criteria = {
  enabled: boolean;
  metric: string;
  name: string;
  ten_at: number;
  unit: string;
  weight: number;
  zero_at: number;
};

export type Patient = {
  age: number;
  blood_type: string;
  gender: string;
  height_cm: number;
  id: number;
  life_expectancy_years: number;
  listed_date: string;
  name: string;
  need_months: number;
  organ_needed: string;
  support: number;
  weight_kg: number;
};

export type RankedPatient = {
    rank: number;
    transplant_value: number;
    patient: Patient;
    breakdown: [number, number, number];
};

export type Organ = "heart" | "liver" | "kidney" | "lung" | "pancreas" | "intestine";

export type BloodType = "A" | "B" | "AB" | "O";