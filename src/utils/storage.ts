import {
  CaregiverNotification,
  CaregiverSettings,
  Medication,
  TimePeriod,
} from '../types/medication';

const MEDS_STORAGE_KEY = 'carevoice_meds_v2';
const CAREGIVER_STORAGE_KEY = 'carevoice_caregiver_v2';
const NOTIFS_STORAGE_KEY = 'carevoice_caregiver_notifs_v2';
const LAST_DATE_KEY = 'carevoice_last_date_v2';

export function getDefaultMedications(): Medication[] {
  return [
    {
      id: 'med-lisinopril',
      name: 'Lisinopril',
      dosage: '10mg',
      hour: 8,
      minute: 0,
      remainingPills: 14,
      instructions: '1 White Pill - Take with water',
      status: 'upcoming',
    },
    {
      id: 'med-metformin',
      name: 'Metformin',
      dosage: '500mg',
      hour: 13,
      minute: 0,
      remainingPills: 10,
      instructions: '1 Oval Pill - Take with lunch',
      status: 'upcoming',
    },
    {
      id: 'med-atorvastatin',
      name: 'Atorvastatin',
      dosage: '20mg',
      hour: 20,
      minute: 0,
      remainingPills: 4,
      instructions: '1 Small White Pill - Take at bedtime',
      status: 'upcoming',
    },
  ];
}

export function getDefaultCaregiverSettings(): CaregiverSettings {
  const upcomingAppt = new Date(Date.now() + 18 * 60 * 60 * 1000);
  upcomingAppt.setMinutes(0, 0, 0);
  return {
    caregiverName: 'Sarah Jenkins (Daughter)',
    caregiverPhone: '+1 (555) 234-5678',
    consentEnabled: true,
    doctorName: 'Dr. Elena Rostova (Cardiology)',
    doctorAppointmentIso: upcomingAppt.toISOString(),
  };
}

export function getTodayKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function loadMedications(): Medication[] {
  try {
    const today = getTodayKey();
    const lastDate = localStorage.getItem(LAST_DATE_KEY);
    const raw = localStorage.getItem(MEDS_STORAGE_KEY);
    if (!raw) {
      const defaults = getDefaultMedications();
      saveMedications(defaults);
      localStorage.setItem(LAST_DATE_KEY, today);
      return defaults;
    }
    const parsed = JSON.parse(raw) as Medication[];
    if (lastDate !== today) {
      const reset = parsed.map((med) => ({
        ...med,
        status: 'upcoming' as const,
        lastTakenIso: undefined,
        snoozeUntilIso: undefined,
      }));
      saveMedications(reset);
      localStorage.setItem(LAST_DATE_KEY, today);
      return reset;
    }
    return parsed;
  } catch {
    return getDefaultMedications();
  }
}

export function saveMedications(meds: Medication[]): void {
  localStorage.setItem(MEDS_STORAGE_KEY, JSON.stringify(meds));
  localStorage.setItem(LAST_DATE_KEY, getTodayKey());
}

export function loadCaregiverSettings(): CaregiverSettings {
  try {
    const raw = localStorage.getItem(CAREGIVER_STORAGE_KEY);
    if (!raw) {
      const defaults = getDefaultCaregiverSettings();
      saveCaregiverSettings(defaults);
      return defaults;
    }
    return JSON.parse(raw) as CaregiverSettings;
  } catch {
    return getDefaultCaregiverSettings();
  }
}

export function saveCaregiverSettings(settings: CaregiverSettings): void {
  localStorage.setItem(CAREGIVER_STORAGE_KEY, JSON.stringify(settings));
}

export function loadCaregiverNotifications(): CaregiverNotification[] {
  try {
    const raw = localStorage.getItem(NOTIFS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CaregiverNotification[]) : [];
  } catch {
    return [];
  }
}

export function saveCaregiverNotifications(
  notifications: CaregiverNotification[]
): void {
  localStorage.setItem(NOTIFS_STORAGE_KEY, JSON.stringify(notifications));
}

/**
 * Reconciles automatic Caregiver In-App Notifications for:
 * - Low refill (< 5 pills)
 * - Doctor appointment within 24 hours
 * - Newly missed medications
 */
export function syncDerivedCaregiverNotifications(
  existing: CaregiverNotification[],
  medications: Medication[],
  settings: CaregiverSettings,
  now: Date
): CaregiverNotification[] {
  let next = [...existing];

  // 1. Sync refill notifications for medications with < 5 pills
  for (const med of medications) {
    const refillNotifId = `auto-refill-${med.id}`;
    const existingRefill = next.find((n) => n.id === refillNotifId);
    if (med.remainingPills < 5) {
      const msg = `${med.name} (${med.dosage}) has only ${med.remainingPills} ${
        med.remainingPills === 1 ? 'pill' : 'pills'
      } remaining. Please arrange a pharmacy refill.`;
      if (!existingRefill) {
        next.unshift({
          id: refillNotifId,
          type: 'refill_needed',
          title: `Refill Needed: ${med.name}`,
          message: msg,
          medicationId: med.id,
          createdAtIso: now.toISOString(),
          read: false,
          acknowledged: false,
        });
      } else if (existingRefill.message !== msg) {
        next = next.map((n) =>
          n.id === refillNotifId
            ? { ...n, message: msg, read: false, acknowledged: false }
            : n
        );
      }
    } else if (existingRefill) {
      // Refilled to >= 5 pills, clear the alert
      next = next.filter((n) => n.id !== refillNotifId);
    }
  }

  // 2. Sync doctor appointment notification if within 24h
  const apptNotifId = 'auto-doctor-appt';
  const apptDate = settings.doctorAppointmentIso
    ? new Date(settings.doctorAppointmentIso)
    : null;
  const hoursUntil =
    apptDate && !Number.isNaN(apptDate.getTime())
      ? (apptDate.getTime() - now.getTime()) / (1000 * 60 * 60)
      : null;

  if (hoursUntil !== null && hoursUntil > 0 && hoursUntil <= 24 && apptDate) {
    const timeLabel = `${apptDate.toLocaleDateString([], {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    })} at ${apptDate.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
    const msg = `Upcoming visit with ${settings.doctorName} on ${timeLabel} (${Math.ceil(
      hoursUntil
    )}h away).`;
    const existingAppt = next.find((n) => n.id === apptNotifId);
    if (!existingAppt) {
      next.unshift({
        id: apptNotifId,
        type: 'doctor_appointment',
        title: 'Doctor Appointment Within 24h',
        message: msg,
        createdAtIso: now.toISOString(),
        read: false,
        acknowledged: false,
      });
    } else if (existingAppt.message !== msg) {
      next = next.map((n) =>
        n.id === apptNotifId ? { ...n, message: msg } : n
      );
    }
  } else {
    next = next.filter((n) => n.id !== apptNotifId);
  }

  return next;
}

export function resetAllDemoData(): {
  medications: Medication[];
  settings: CaregiverSettings;
  notifications: CaregiverNotification[];
} {
  const medications = getDefaultMedications();
  const settings = getDefaultCaregiverSettings();
  const notifications = syncDerivedCaregiverNotifications(
    [],
    medications,
    settings,
    new Date()
  );
  saveMedications(medications);
  saveCaregiverSettings(settings);
  saveCaregiverNotifications(notifications);
  return { medications, settings, notifications };
}

export function getTimePeriod(hour: number): TimePeriod {
  if (hour < 12) return 'Morning';
  if (hour < 17) return 'Afternoon';
  return 'Evening';
}

export function formatScheduledTime(hour: number, minute: number): string {
  const period = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  const paddedHour = String(displayHour).padStart(2, '0');
  const paddedMinute = String(minute).padStart(2, '0');
  return `${paddedHour}:${paddedMinute} ${period}`;
}

export function formatClockTime(date: Date): string {
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatClockDate(date: Date): string {
  return date.toLocaleDateString([], {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

function getEffectiveDueTimestamp(med: Medication, now: Date): number {
  if (med.status === 'snoozed' && med.snoozeUntilIso) {
    const snoozeMs = new Date(med.snoozeUntilIso).getTime();
    if (!Number.isNaN(snoozeMs)) {
      return snoozeMs;
    }
  }
  const scheduled = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    med.hour,
    med.minute,
    0,
    0
  );
  return scheduled.getTime();
}

export function getNextUpcomingMedication(
  medications: Medication[],
  now: Date
): Medication | null {
  if (medications.length === 0) return null;

  const pending = medications.filter(
    (m) => m.status === 'upcoming' || m.status === 'snoozed'
  );

  if (pending.length > 0) {
    const nowMs = now.getTime();
    const sortedPending = [...pending].sort(
      (a, b) =>
        getEffectiveDueTimestamp(a, now) - getEffectiveDueTimestamp(b, now)
    );

    const nextFuture = sortedPending.find(
      (m) => getEffectiveDueTimestamp(m, now) >= nowMs - 60000
    );
    if (nextFuture) return nextFuture;
    return sortedPending[0];
  }

  const sortedAll = [...medications].sort(
    (a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute)
  );
  return sortedAll[0];
}
