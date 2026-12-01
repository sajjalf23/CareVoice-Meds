export type DoseStatus = 'upcoming' | 'taken' | 'missed' | 'snoozed';

export type TimePeriod = 'Morning' | 'Afternoon' | 'Evening';

export interface Medication {
  id: string;
  name: string;
  dosage: string;
  hour: number;
  minute: number;
  remainingPills: number;
  instructions: string;
  status: DoseStatus;
  lastTakenIso?: string;
  snoozeUntilIso?: string;
}

export interface CaregiverSettings {
  caregiverName: string;
  caregiverPhone: string;
  consentEnabled: boolean;
  doctorName: string;
  doctorAppointmentIso: string | null;
}

export type CaregiverNotificationType =
  | 'missed_dose'
  | 'refill_needed'
  | 'doctor_appointment'
  | 'dose_taken';

export interface CaregiverNotification {
  id: string;
  type: CaregiverNotificationType;
  title: string;
  message: string;
  medicationId?: string;
  createdAtIso: string;
  read: boolean;
  acknowledged: boolean;
}

export type AppScreen =
  | 'home'
  | 'active_alarm'
  | 'confirm_undo'
  | 'caregiver_portal';
