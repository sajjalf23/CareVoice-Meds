import React from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  PackagePlus,
  Phone,
  Settings,
  Timer,
  XCircle,
} from 'lucide-react';
import {
  CaregiverNotification,
  CaregiverSettings,
  Medication,
} from '../types/medication';
import { formatScheduledTime } from '../utils/storage';

interface CaregiverDashboardViewProps {
  medications: Medication[];
  settings: CaregiverSettings;
  notifications: CaregiverNotification[];
  onAcknowledgeNotification: (id: string) => void;
  onMarkAllRead: () => void;
  onQuickRefill: (medId: string) => void;
  onOpenSetup?: () => void;
}

export const CaregiverDashboardView: React.FC<CaregiverDashboardViewProps> = ({
  medications,
  settings,
  notifications,
  onAcknowledgeNotification,
  onMarkAllRead,
  onQuickRefill,
  onOpenSetup,
}) => {
  const unreadCount = notifications.filter((n) => !n.read).length;
  const takenCount = medications.filter((m) => m.status === 'taken').length;
  const missedCount = medications.filter((m) => m.status === 'missed').length;
  const lowRefillCount = medications.filter((m) => m.remainingPills < 5).length;

  const apptDate = settings.doctorAppointmentIso
    ? new Date(settings.doctorAppointmentIso)
    : null;
  const hasValidAppt = apptDate && !Number.isNaN(apptDate.getTime());

  const sortedMeds = [...medications].sort(
    (a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute)
  );

  return (
    <div className="flex flex-col bg-white text-black gap-6">
      {/* Caregiver Header — Matches Elderly Screen Typography & Border */}
      <header className="border-b-[3px] border-black pb-5 space-y-2">
        <h2 className="text-[34px] font-bold leading-tight text-black">
          Caregiver Dashboard
        </h2>
        <p className="text-[22px] font-bold text-black">
          {settings.caregiverName}
        </p>
        <p
          className={`text-[22px] font-bold ${
            settings.consentEnabled ? 'text-[#15803D]' : 'text-[#B91C1C]'
          }`}
        >
          Missed-Dose Consent: {settings.consentEnabled ? 'ON' : 'OFF'}
        </p>
      </header>

      {/* Summary Cards (WCAG AAA High-Contrast Grid) */}
      <section aria-label="Caregiver summary" className="grid grid-cols-2 gap-4">
        <div className="bg-[#F3F4F6] border-[3px] border-black rounded-2xl p-5">
          <div className="text-[22px] font-bold text-black">Taken Today</div>
          <div className="text-[34px] font-bold text-[#15803D] tabular-nums mt-1">
            {takenCount} / {medications.length}
          </div>
        </div>

        <div className="bg-[#F3F4F6] border-[3px] border-black rounded-2xl p-5">
          <div className="text-[22px] font-bold text-black">Missed Doses</div>
          <div
            className={`text-[34px] font-bold tabular-nums mt-1 ${
              missedCount > 0 ? 'text-[#B91C1C]' : 'text-black'
            }`}
          >
            {missedCount}
          </div>
        </div>

        <div className="bg-[#F3F4F6] border-[3px] border-black rounded-2xl p-5">
          <div className="text-[22px] font-bold text-black">Low Refills</div>
          <div
            className={`text-[34px] font-bold tabular-nums mt-1 ${
              lowRefillCount > 0 ? 'text-[#B45309]' : 'text-black'
            }`}
          >
            {lowRefillCount}
          </div>
        </div>

        <div className="bg-[#F3F4F6] border-[3px] border-black rounded-2xl p-5">
          <div className="text-[22px] font-bold text-black">Unread Alerts</div>
          <div className="text-[34px] font-bold text-black tabular-nums mt-1">
            {unreadCount}
          </div>
        </div>
      </section>

      {/* Quick Navigation Actions */}
      {unreadCount > 0 && (
        <button
          type="button"
          onClick={onMarkAllRead}
          className="w-full min-h-[80px] px-6 py-4 bg-white text-black border-[3px] border-black rounded-2xl text-[22px] font-bold flex items-center justify-center gap-3 cursor-pointer"
        >
          <Check className="w-8 h-8 shrink-0" aria-hidden="true" />
          <span>MARK ALL ALERTS READ ({unreadCount})</span>
        </button>
      )}

      {onOpenSetup && (
        <button
          type="button"
          onClick={onOpenSetup}
          className="w-full min-h-[84px] px-6 py-5 bg-[#B45309] text-white border-[3px] border-black rounded-2xl text-[24px] font-bold flex items-center justify-center gap-3 cursor-pointer"
        >
          <Settings className="w-8 h-8 shrink-0" aria-hidden="true" />
          <span>EDIT MEDICATIONS &amp; SETTINGS</span>
        </button>
      )}

      {/* IN-APP CAREGIVER NOTIFICATIONS INBOX */}
      <section aria-label="In-app caregiver alerts" className="space-y-6 pt-2">
        <div className="flex items-center gap-3 border-b-2 border-black pb-2">
          <Bell className="w-8 h-8 text-black shrink-0" aria-hidden="true" />
          <h3 className="text-[28px] font-bold text-black">
            In-App Caregiver Alerts ({notifications.length})
          </h3>
        </div>

        {notifications.length === 0 ? (
          <div className="bg-[#F3F4F6] border-[3px] border-black rounded-2xl p-6 text-[22px] font-bold text-black">
            All clear. You will automatically receive an alert here for missed
            medications, refills below 5 pills, or appointments within 24 hours.
          </div>
        ) : (
          <div className="space-y-6">
            {notifications.map((notif) => {
              const meta = {
                missed_dose: {
                  bannerBg: 'bg-[#B91C1C]',
                  bannerLabel: 'MISSED MEDICATION',
                  Icon: XCircle,
                },
                refill_needed: {
                  bannerBg: 'bg-[#B45309]',
                  bannerLabel: 'REFILL NEEDED',
                  Icon: AlertTriangle,
                },
                doctor_appointment: {
                  bannerBg: 'bg-black',
                  bannerLabel: 'DOCTOR APPOINTMENT',
                  Icon: CalendarClock,
                },
                dose_taken: {
                  bannerBg: 'bg-[#15803D]',
                  bannerLabel: 'DOSE CONFIRMED',
                  Icon: CheckCircle2,
                },
              }[notif.type];

              const NotifIcon = meta.Icon;

              return (
                <article
                  key={notif.id}
                  className="bg-white border-[3px] border-black rounded-2xl overflow-hidden"
                >
                  <div
                    className={`${meta.bannerBg} text-white px-5 py-3 flex items-center justify-between gap-3 border-b-[3px] border-black`}
                  >
                    <span className="flex items-center gap-2 text-[22px] font-bold">
                      <NotifIcon className="w-7 h-7 shrink-0" aria-hidden="true" />
                      <span>{meta.bannerLabel}</span>
                    </span>
                    {!notif.read && (
                      <span className="text-[20px] font-bold bg-white text-black px-3 py-0.5 rounded-lg">
                        NEW
                      </span>
                    )}
                  </div>

                  <div className="p-5 space-y-4">
                    <h4 className="text-[26px] font-bold text-black leading-tight">
                      {notif.title}
                    </h4>
                    <p className="text-[22px] font-bold text-black leading-snug">
                      {notif.message}
                    </p>
                    <p className="text-[22px] font-bold text-black tabular-nums">
                      Time:{' '}
                      {new Date(notif.createdAtIso).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>

                    <div className="flex flex-col gap-6 pt-2">
                      {notif.type === 'refill_needed' && notif.medicationId && (
                        <button
                          type="button"
                          onClick={() => onQuickRefill(notif.medicationId!)}
                          className="w-full min-h-[80px] px-5 py-4 bg-[#15803D] text-white border-[3px] border-black rounded-2xl text-[22px] font-bold flex items-center justify-center gap-3 cursor-pointer"
                        >
                          <PackagePlus className="w-7 h-7 shrink-0" aria-hidden="true" />
                          <span>MARK REFILLED (+30 PILLS)</span>
                        </button>
                      )}

                      {notif.type === 'missed_dose' && settings.caregiverPhone && (
                        <a
                          href={`tel:${settings.caregiverPhone.replace(/[^\d+]/g, '')}`}
                          className="w-full min-h-[80px] px-5 py-4 bg-[#B91C1C] text-white border-[3px] border-black rounded-2xl text-[22px] font-bold flex items-center justify-center gap-3"
                        >
                          <Phone className="w-7 h-7 shrink-0" aria-hidden="true" />
                          <span>CALL CAREGIVER / PATIENT</span>
                        </a>
                      )}

                      {!notif.acknowledged && (
                        <button
                          type="button"
                          onClick={() => onAcknowledgeNotification(notif.id)}
                          className="w-full min-h-[80px] px-5 py-4 bg-white text-black border-[3px] border-black rounded-2xl text-[22px] font-bold flex items-center justify-center gap-3 cursor-pointer"
                        >
                          <Check className="w-7 h-7 shrink-0" aria-hidden="true" />
                          <span>ACKNOWLEDGE ALERT</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* TODAY'S MEDICATION ADHERENCE & PILL STOCK */}
      <section aria-label="Patient adherence" className="space-y-6 pt-2">
        <h3 className="text-[28px] font-bold text-black border-b-2 border-black pb-2">
          Today&apos;s Adherence &amp; Pill Stock
        </h3>

        <div className="space-y-6">
          {sortedMeds.map((med) => {
            const statusMeta = {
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
            }[med.status];
            const StatusIcon = statusMeta.Icon;

            return (
              <article
                key={med.id}
                className="bg-white border-[3px] border-black rounded-2xl p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[22px] font-bold tabular-nums text-black">
                    {formatScheduledTime(med.hour, med.minute)}
                  </span>
                  <span
                    className={`flex items-center gap-2 text-[22px] font-bold ${statusMeta.color}`}
                  >
                    <StatusIcon className="w-7 h-7 shrink-0" aria-hidden="true" />
                    <span>{statusMeta.label}</span>
                  </span>
                </div>

                <h4 className="text-[26px] font-bold text-black">
                  {med.name} ({med.dosage})
                </h4>

                <p
                  className={`text-[22px] font-bold tabular-nums ${
                    med.remainingPills < 5 ? 'text-[#B91C1C]' : 'text-black'
                  }`}
                >
                  {med.remainingPills} pills remaining
                  {med.remainingPills < 5 ? ' — Refill Needed' : ''}
                </p>

                {med.remainingPills < 5 && (
                  <button
                    type="button"
                    onClick={() => onQuickRefill(med.id)}
                    className="w-full min-h-[80px] px-5 py-4 bg-[#15803D] text-white border-[3px] border-black rounded-2xl text-[22px] font-bold cursor-pointer mt-2"
                  >
                    +30 PILLS REFILL
                  </button>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* UPCOMING DOCTOR APPOINTMENT */}
      {hasValidAppt && apptDate && (
        <section className="bg-[#F3F4F6] border-[3px] border-black rounded-2xl p-5 space-y-2">
          <div className="flex items-center gap-3 text-[24px] font-bold text-black">
            <CalendarClock
              className="w-8 h-8 text-[#B45309] shrink-0"
              aria-hidden="true"
            />
            <span>Next Doctor Appointment</span>
          </div>
          <p className="text-[24px] font-bold text-black">
            {settings.doctorName}
          </p>
          <p className="text-[22px] font-bold text-black tabular-nums">
            {apptDate.toLocaleDateString([], {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
            })}{' '}
            at{' '}
            {apptDate.toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </p>
        </section>
      )}
    </div>
  );
};
