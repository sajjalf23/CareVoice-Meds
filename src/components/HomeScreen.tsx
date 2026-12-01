import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Lock,
  Pill,
  Timer,
  XCircle,
} from 'lucide-react';
import { CaregiverSettings, Medication, TimePeriod } from '../types/medication';
import {
  formatClockDate,
  formatClockTime,
  formatScheduledTime,
  getTimePeriod,
} from '../utils/storage';

interface HomeScreenProps {
  now: Date;
  medications: Medication[];
  nextMedication: Medication | null;
  settings: CaregiverSettings;
  onOpenCaregiver: () => void;
}

const PERIOD_ORDER: TimePeriod[] = ['Morning', 'Afternoon', 'Evening'];

export const HomeScreen: React.FC<HomeScreenProps> = ({
  now,
  medications,
  nextMedication,
  settings,
  onOpenCaregiver,
}) => {
  const [holdProgress, setHoldProgress] = useState(0);
  const holdIntervalRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);

  const clearHold = () => {
    if (holdIntervalRef.current !== null) {
      window.clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
    setHoldProgress(0);
  };

  const startHold = () => {
    if (holdIntervalRef.current !== null) return;
    holdStartRef.current = Date.now();
    setHoldProgress(0.02);
    holdIntervalRef.current = window.setInterval(() => {
      const elapsed = Date.now() - holdStartRef.current;
      const pct = Math.min(elapsed / 2000, 1);
      setHoldProgress(pct);
      if (pct >= 1) {
        clearHold();
        onOpenCaregiver();
      }
    }, 40);
  };

  useEffect(() => {
    return () => {
      if (holdIntervalRef.current !== null) {
        window.clearInterval(holdIntervalRef.current);
      }
    };
  }, []);

  const lowRefillMeds = medications.filter((m) => m.remainingPills < 5);

  const appointmentDate = settings.doctorAppointmentIso
    ? new Date(settings.doctorAppointmentIso)
    : null;
  const hoursUntilAppointment =
    appointmentDate && !Number.isNaN(appointmentDate.getTime())
      ? (appointmentDate.getTime() - now.getTime()) / (1000 * 60 * 60)
      : null;
  const isAppointmentWithin24h =
    hoursUntilAppointment !== null &&
    hoursUntilAppointment > 0 &&
    hoursUntilAppointment <= 24;

  const sortedMedications = [...medications].sort(
    (a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute)
  );

  const secondsLeft = Math.max(0, 2 - holdProgress * 2).toFixed(1);

  return (
    <div className="flex flex-col bg-white text-black p-6 gap-6">
      {/* Live Clock Header */}
      <header className="border-b-[3px] border-black pb-5">
        <div
          className="text-[42px] leading-tight font-bold tracking-tight tabular-nums text-black"
          aria-label={`Current time ${formatClockTime(now)}`}
        >
          {formatClockTime(now)}
        </div>
        <p className="text-[24px] font-bold text-black mt-1">
          {formatClockDate(now)}
        </p>
      </header>

      {/* NEXT UPCOMING MEDICATION CARD */}
      {nextMedication ? (
        <section
          aria-label="Next upcoming medication"
          className="bg-[#F3F4F6] border-[4px] border-black rounded-2xl p-6 space-y-3"
        >
          <div className="text-[22px] font-bold tracking-wide text-black">
            NEXT MEDICATION
          </div>
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-white border-[3px] border-black flex items-center justify-center shrink-0">
              <Pill className="w-10 h-10 text-black" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[32px] font-bold leading-tight text-black">
                {nextMedication.name}
              </h2>
              <p className="text-[24px] font-bold text-black tabular-nums">
                {nextMedication.dosage} ·{' '}
                {nextMedication.status === 'snoozed' &&
                nextMedication.snoozeUntilIso
                  ? `Reminding at ${new Date(
                      nextMedication.snoozeUntilIso
                    ).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}`
                  : formatScheduledTime(
                      nextMedication.hour,
                      nextMedication.minute
                    )}
              </p>
            </div>
          </div>
          <p className="text-[22px] font-bold text-black pt-1">
            {nextMedication.instructions}
          </p>
          <p
            className={`text-[22px] font-bold ${
              nextMedication.status === 'snoozed'
                ? 'text-[#B45309]'
                : 'text-[#15803D]'
            }`}
          >
            {nextMedication.status === 'snoozed' &&
            nextMedication.snoozeUntilIso
              ? `Snoozed · Alarm rings again in ${Math.max(
                  1,
                  Math.ceil(
                    (new Date(nextMedication.snoozeUntilIso).getTime() -
                      now.getTime()) /
                      60000
                  )
                )} min`
              : 'Alarm rings automatically at scheduled time'}
          </p>
        </section>
      ) : (
        <section className="bg-[#F3F4F6] border-[4px] border-black rounded-2xl p-6">
          <h2 className="text-[28px] font-bold text-black">
            No Medications Scheduled
          </h2>
          <p className="text-[22px] font-bold text-black mt-2">
            Hold Caregiver Mode below for 2 seconds to add a medication.
          </p>
        </section>
      )}

      {/* TODAY'S DOSE SCHEDULE BY PERIOD */}
      <section aria-label="Today's medication schedule" className="space-y-6 pt-1">
        <h2 className="text-[32px] font-bold text-black">
          Today&apos;s Schedule
        </h2>

        {PERIOD_ORDER.map((period) => {
          const periodMeds = sortedMedications.filter(
            (m) => getTimePeriod(m.hour) === period
          );
          if (periodMeds.length === 0) return null;

          return (
            <div key={period} className="space-y-4">
              <h3 className="text-[24px] font-bold text-black border-b-2 border-black pb-2">
                {period}
              </h3>
              <div className="space-y-6">
                {periodMeds.map((med) => (
                  <ScheduleCard key={med.id} medication={med} />
                ))}
              </div>
            </div>
          );
        })}
      </section>

      {/* Refill & Doctor Appointment Banners (Before Caregiver Mode) */}
      {lowRefillMeds.length > 0 && (
        <section
          role="alert"
          aria-label="Low medication refill alert"
          className="bg-[#B91C1C] text-white border-[3px] border-black rounded-2xl p-5 flex items-start gap-4"
        >
          <AlertTriangle className="w-10 h-10 shrink-0 mt-1" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="text-[24px] font-bold leading-snug">
              REFILL NEEDED SOON
            </h2>
            {lowRefillMeds.map((m) => (
              <p key={m.id} className="text-[22px] font-bold leading-snug">
                {m.name} ({m.dosage}): Only {m.remainingPills}{' '}
                {m.remainingPills === 1 ? 'pill' : 'pills'} left
              </p>
            ))}
          </div>
        </section>
      )}

      {isAppointmentWithin24h && appointmentDate && (
        <section
          role="alert"
          aria-label="Upcoming doctor appointment"
          className="bg-[#B45309] text-white border-[3px] border-black rounded-2xl p-5 flex items-start gap-4"
        >
          <CalendarClock className="w-10 h-10 shrink-0 mt-1" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="text-[24px] font-bold leading-snug">
              DOCTOR APPOINTMENT WITHIN 24H
            </h2>
            <p className="text-[22px] font-bold leading-snug">
              {settings.doctorName}
            </p>
            <p className="text-[22px] font-bold tabular-nums leading-snug">
              {appointmentDate.toLocaleDateString([], {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              })}{' '}
              at{' '}
              {appointmentDate.toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
          </div>
        </section>
      )}

      {/* CAREGIVER MODE (2-SECOND LONG PRESS) */}
      <div className="pt-2">
        <button
          type="button"
          onPointerDown={startHold}
          onPointerUp={clearHold}
          onPointerLeave={clearHold}
          onPointerCancel={clearHold}
          onKeyDown={(e) => {
            if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
              e.preventDefault();
              startHold();
            }
          }}
          onKeyUp={(e) => {
            if (e.key === ' ' || e.key === 'Enter') {
              clearHold();
            }
          }}
          aria-label="Caregiver Mode. Press and hold for 2 seconds to open."
          className="relative w-full min-h-[84px] px-6 py-5 bg-white text-black border-[3px] border-black rounded-2xl text-[22px] font-bold overflow-hidden select-none cursor-pointer"
        >
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 bg-[#B45309] transition-none"
            style={{ width: `${holdProgress * 100}%` }}
          />
          <span
            className={`relative z-10 flex items-center justify-center gap-3 ${
              holdProgress > 0.45 ? 'text-white' : 'text-black'
            }`}
          >
            <Lock className="w-8 h-8 shrink-0" aria-hidden="true" />
            <span>
              {holdProgress > 0
                ? `KEEP HOLDING (${secondsLeft}s)`
                : 'CAREGIVER MODE (HOLD 2s)'}
            </span>
          </span>
        </button>
      </div>
    </div>
  );
};

const ScheduleCard: React.FC<{ medication: Medication }> = ({ medication }) => {
  const statusConfig = {
    taken: {
      label: 'TAKEN',
      color: 'text-[#15803D]',
      Icon: CheckCircle2,
    },
    missed: {
      label: 'MISSED',
      color: 'text-[#B91C1C]',
      Icon: XCircle,
    },
    snoozed: {
      label: 'SNOOZED',
      color: 'text-[#B45309]',
      Icon: Timer,
    },
    upcoming: {
      label: 'UPCOMING',
      color: 'text-black',
      Icon: Clock,
    },
  }[medication.status];

  const StatusIcon = statusConfig.Icon;

  return (
    <article className="bg-white border-[3px] border-black rounded-2xl p-5 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[22px] font-bold tabular-nums text-black">
          {formatScheduledTime(medication.hour, medication.minute)}
        </span>
        <span
          className={`flex items-center gap-2 text-[22px] font-bold ${statusConfig.color}`}
        >
          <StatusIcon className="w-8 h-8 shrink-0" aria-hidden="true" />
          <span>{statusConfig.label}</span>
        </span>
      </div>

      <h4 className="text-[28px] font-bold leading-tight text-black">
        {medication.name} ({medication.dosage})
      </h4>

      <p className="text-[22px] font-bold text-black">
        {medication.instructions}
      </p>

      <div className="pt-1 text-[22px] font-bold text-black tabular-nums">
        {medication.remainingPills} pills remaining
      </div>
    </article>
  );
};
