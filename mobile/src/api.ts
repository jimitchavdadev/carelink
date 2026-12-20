import { createClient } from '@supabase/supabase-js';

export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8105/api';
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || 'http://localhost:8105';
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'carelink_local_anon_key';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export interface UserSession {
  accessToken: string;
  user: { id: string; email: string; fullName: string; role: 'COORDINATOR' | 'CAREGIVER' | 'FAMILY' };
}

export interface CarePlan {
  id: string;
  patient_name: string;
  discharge_diagnosis: string;
  home_address: string;
  goals: string;
  spo2_min_threshold: number;
  systolic_max_threshold: number;
  pain_max_threshold: number;
  visits: Array<{ id: string; caregiver_name: string; scheduled_at: string; status: string }>;
  medications: Array<{ id: string; medication_name: string; dosage: string; schedule_time: string; adherence_count: number }>;
  notes: Array<{ id: string; spo2: number; systolic_bp: number; pain_score: number; clinical_note: string; synced_from_offline: boolean }>;
  escalations: Array<{ id: string; severity: string; rule_triggered: string; status: string }>;
}

export async function loginApi(email: string, password: string): Promise<UserSession> {
  const res = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error('Invalid credentials');
  return res.json();
}

export async function fetchCarePlans(token: string): Promise<CarePlan[]> {
  const res = await fetch(`${API_URL}/care-plans`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Failed to load care plans');
  return res.json();
}

export async function checkInVisit(token: string, visitId: string): Promise<void> {
  const res = await fetch(`${API_URL}/visits/${visitId}/check-in`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Check-in failed');
}

export async function submitVisitNote(
  token: string,
  visitId: string,
  payload: { clientNoteId: string; spo2: number; systolicBp: number; painScore: number; clinicalNote: string; syncedFromOffline: boolean },
): Promise<{ escalation: { severity: string; rule_triggered: string } | null }> {
  const res = await fetch(`${API_URL}/visits/${visitId}/notes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to submit visit note');
  return res.json();
}

export async function takeMedication(token: string, medId: string): Promise<void> {
  const res = await fetch(`${API_URL}/medications/${medId}/take`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Failed to record dose');
}
