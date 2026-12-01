import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  Clock,
  Code2,
  Maximize2,
  Mic,
  Minimize2,
  RotateCcw,
} from 'lucide-react';
import { ActiveAlarmScreen } from './components/ActiveAlarmScreen';
import { CaregiverDashboardView } from './components/CaregiverDashboardView';
import { CaregiverPortalScreen } from './components/CaregiverPortalScreen';
import { ConfirmUndoScreen } from './components/ConfirmUndoScreen';
import { FlutterCodePanel } from './components/FlutterCodePanel';
import { HomeScreen } from './components/HomeScreen';
import {
  AppScreen,
  CaregiverNotification,
  CaregiverSettings,
  Medication,
} from './types/medication';
import {
  formatScheduledTime,
  getNextUpcomingMedication,
  loadCaregiverNotifications,
  loadCaregiverSettings,
  loadMedications,
  resetAllDemoData,
  saveCaregiverNotifications,
  saveCaregiverSettings,
  saveMedications,
  syncDerivedCaregiverNotifications,
} from './utils/storage';
import { unlockAlarmAudio } from './utils/speech';

const SCREEN_LABELS: Record<AppScreen, string> = {
  home: 'Home Schedule',
  active_alarm: 'Active Alarm (Voice-First)',
  confirm_undo: 'Confirmation & 10s Undo',
  caregiver_portal: 'Caregiver Portal',
};

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('home');
  const [medications, setMedications] = useState<Medication[]>(() =>
    loadMedications()
  );
  const [settings, setSettings] = useState<CaregiverSettings>(() =>
    loadCaregiverSettings()
  );
  const [notifications, setNotifications] = useState<CaregiverNotification[]>(
    () =>
      syncDerivedCaregiverNotifications(
        loadCaregiverNotifications(),
        loadMedications(),
        loadCaregiverSettings(),
        new Date()
      )
  );
  const [now, setNow] = useState<Date>(() => new Date());

  const [activeMedication, setActiveMedication] = useState<Medication | null>(
    null
  );
  const [lastConfirmedAt, setLastConfirmedAt] = useState<Date>(() => new Date());

  const [fullScreenElderly, setFullScreenElderly] = useState(false);
  const [desktopTab, setDesktopTab] = useState<'dashboard' | 'flutter'>(
    'dashboard'
  );
  const [voiceTestTrigger, setVoiceTestTrigger] = useState(0);
  const [scheduledCountdownSec, setScheduledCountdownSec] = useState<
    number | null
  >(null);

  const lastTriggeredMinuteRef = useRef<string | null>(null);

  const nextMedication = getNextUpcomingMedication(medications, now);
  const unreadCount = notifications.filter((n) => !n.read).length;

  // Keep derived notifications (refill < 5, doctor appt < 24h) synced automatically
  useEffect(() => {
    setNotifications((prev) => {
      const synced = syncDerivedCaregiverNotifications(
        prev,
        medications,
        settings,
        now
      );
      if (JSON.stringify(synced) !== JSON.stringify(prev)) {
        saveCaregiverNotifications(synced);
        return synced;
      }
      return prev;
    });
  }, [medications, settings, now]);

  const triggerAlarmForMed = useCallback((target: Medication) => {
    setActiveMedication(target);
    setScreen('active_alarm');
  }, []);

  // Automatic real-time clock + scheduled alarm + snooze expiration + demo countdown
  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = new Date();
      setNow(current);

      if (scheduledCountdownSec !== null) {
        if (scheduledCountdownSec <= 1) {
          setScheduledCountdownSec(null);
          const target = nextMedication ?? medications[0];
          if (target && screen === 'home') {
            triggerAlarmForMed(target);
            return;
          }
        } else {
          setScheduledCountdownSec((s) => (s !== null ? s - 1 : null));
        }
      }

      if (screen !== 'home') return;

      const minuteKey = `${current.getFullYear()}-${current.getMonth()}-${current.getDate()}-${current.getHours()}-${current.getMinutes()}`;
      for (const med of medications) {
        if (
          med.status === 'upcoming' &&
          med.hour === current.getHours() &&
          med.minute === current.getMinutes()
        ) {
          const triggerKey = `${med.id}:${minuteKey}`;
          if (lastTriggeredMinuteRef.current !== triggerKey) {
            lastTriggeredMinuteRef.current = triggerKey;
            triggerAlarmForMed(med);
            return;
          }
        }
        if (med.status === 'snoozed' && med.snoozeUntilIso) {
          const snoozeDate = new Date(med.snoozeUntilIso);
          if (!Number.isNaN(snoozeDate.getTime()) && current >= snoozeDate) {
            triggerAlarmForMed(med);
            return;
          }
        }
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    medications,
    nextMedication,
    scheduledCountdownSec,
    screen,
    triggerAlarmForMed,
  ]);

  const handleConfirmDose = () => {
    if (!activeMedication) return;
    const confirmedTime = new Date();
    const updated = medications.map((m) =>
      m.id === activeMedication.id
        ? {
            ...m,
            status: 'taken' as const,
            remainingPills: Math.max(0, m.remainingPills - 1),
            lastTakenIso: confirmedTime.toISOString(),
            snoozeUntilIso: undefined,
          }
        : m
    );
    const updatedActive =
      updated.find((m) => m.id === activeMedication.id) ?? activeMedication;

    const takenNotif: CaregiverNotification = {
      id: `taken-${activeMedication.id}-${Date.now()}`,
      type: 'dose_taken',
      title: `Dose Taken: ${activeMedication.name}`,
      message: `${activeMedication.name} (${activeMedication.dosage}) confirmed taken at ${confirmedTime.toLocaleTimeString(
        [],
        { hour: '2-digit', minute: '2-digit' }
      )}.`,
      medicationId: activeMedication.id,
      createdAtIso: confirmedTime.toISOString(),
      read: false,
      acknowledged: true,
    };

    const nextNotifs = syncDerivedCaregiverNotifications(
      [takenNotif, ...notifications],
      updated,
      settings,
      confirmedTime
    );

    setMedications(updated);
    saveMedications(updated);
    setNotifications(nextNotifs);
    saveCaregiverNotifications(nextNotifs);
    setActiveMedication(updatedActive);
    setLastConfirmedAt(confirmedTime);
    setScreen('confirm_undo');
  };

  const handleSnoozeDose = () => {
    if (!activeMedication) return;
    const snoozeUntil = new Date(Date.now() + 10 * 60 * 1000);
    const updated = medications.map((m) =>
      m.id === activeMedication.id
        ? {
            ...m,
            status: 'snoozed' as const,
            snoozeUntilIso: snoozeUntil.toISOString(),
          }
        : m
    );
    setMedications(updated);
    saveMedications(updated);
    setScreen('home');
  };

  const handleUndoDose = () => {
    if (!activeMedication) {
      setScreen('home');
      return;
    }
    const updated = medications.map((m) =>
      m.id === activeMedication.id
        ? {
            ...m,
            status: 'upcoming' as const,
            remainingPills: m.remainingPills + 1,
            lastTakenIso: undefined,
          }
        : m
    );
    const filteredNotifs = notifications.filter(
      (n) =>
        !(n.type === 'dose_taken' && n.medicationId === activeMedication.id)
    );
    const syncedNotifs = syncDerivedCaregiverNotifications(
      filteredNotifs,
      updated,
      settings,
      new Date()
    );
    setMedications(updated);
    saveMedications(updated);
    setNotifications(syncedNotifs);
    saveCaregiverNotifications(syncedNotifs);
    setScreen('home');
  };

  // Automatically fires if an alarm goes unanswered for 5 minutes
  const handleAutoMissedDose = () => {
    const target = activeMedication ?? nextMedication ?? medications[0];
    if (!target) {
      setScreen('home');
      return;
    }

    const triggeredAt = new Date();
    const scheduledLabel = formatScheduledTime(target.hour, target.minute);
    const messageBody = `${target.name} (${target.dosage}) scheduled for ${scheduledLabel} went unanswered for 5 minutes and was marked MISSED.`;

    const updated = medications.map((m) =>
      m.id === target.id
        ? { ...m, status: 'missed' as const, snoozeUntilIso: undefined }
        : m
    );

    let nextNotifs = [...notifications];
    if (settings.consentEnabled) {
      const missedNotif: CaregiverNotification = {
        id: `missed-${target.id}-${Date.now()}`,
        type: 'missed_dose',
        title: `Missed Dose: ${target.name}`,
        message: messageBody,
        medicationId: target.id,
        createdAtIso: triggeredAt.toISOString(),
        read: false,
        acknowledged: false,
      };
      nextNotifs = [missedNotif, ...nextNotifs];
    }

    nextNotifs = syncDerivedCaregiverNotifications(
      nextNotifs,
      updated,
      settings,
      triggeredAt
    );

    setMedications(updated);
    saveMedications(updated);
    setNotifications(nextNotifs);
    saveCaregiverNotifications(nextNotifs);
    setActiveMedication(null);
    setScreen('home');
  };

  const handleSaveCaregiverSetup = (
    updatedMeds: Medication[],
    updatedSettings: CaregiverSettings
  ) => {
    const synced = syncDerivedCaregiverNotifications(
      notifications,
      updatedMeds,
      updatedSettings,
      new Date()
    );
    setMedications(updatedMeds);
    setSettings(updatedSettings);
    setNotifications(synced);
    saveMedications(updatedMeds);
    saveCaregiverSettings(updatedSettings);
    saveCaregiverNotifications(synced);
    setScreen('home');
  };

  const handleAcknowledgeNotification = (id: string) => {
    const next = notifications.map((n) =>
      n.id === id ? { ...n, read: true, acknowledged: true } : n
    );
    setNotifications(next);
    saveCaregiverNotifications(next);
  };

  const handleMarkAllRead = () => {
    const next = notifications.map((n) => ({ ...n, read: true }));
    setNotifications(next);
    saveCaregiverNotifications(next);
  };

  const handleQuickRefill = (medId: string) => {
    const updated = medications.map((m) =>
      m.id === medId ? { ...m, remainingPills: m.remainingPills + 30 } : m
    );
    const synced = syncDerivedCaregiverNotifications(
      notifications,
      updated,
      settings,
      new Date()
    );
    setMedications(updated);
    saveMedications(updated);
    setNotifications(synced);
    saveCaregiverNotifications(synced);
  };

  const handleResetDemo = () => {
    const reset = resetAllDemoData();
    setMedications(reset.medications);
    setSettings(reset.settings);
    setNotifications(reset.notifications);
    setActiveMedication(null);
    setScheduledCountdownSec(null);
    setScreen('home');
  };

  const renderElderlyScreen = () => {
    switch (screen) {
      case 'home':
        return (
          <HomeScreen
            now={now}
            medications={medications}
            nextMedication={nextMedication}
            settings={settings}
            onOpenCaregiver={() => setScreen('caregiver_portal')}
          />
        );
      case 'active_alarm':
        return activeMedication ? (
          <ActiveAlarmScreen
            medication={activeMedication}
            onConfirm={handleConfirmDose}
            onSnooze={handleSnoozeDose}
            onAutoMissed={handleAutoMissedDose}
            voiceTestTrigger={voiceTestTrigger}
            autoMissSeconds={300}
          />
        ) : null;
      case 'confirm_undo':
        return activeMedication ? (
          <ConfirmUndoScreen
            medication={activeMedication}
            confirmedAt={lastConfirmedAt}
            onUndo={handleUndoDose}
            onDone={() => setScreen('home')}
          />
        ) : null;
      case 'caregiver_portal':
        return (
          <CaregiverPortalScreen
            medications={medications}
            settings={settings}
            notifications={notifications}
            onAcknowledgeNotification={handleAcknowledgeNotification}
            onMarkAllRead={handleMarkAllRead}
            onQuickRefill={handleQuickRefill}
            onSaveAll={handleSaveCaregiverSetup}
            onExit={() => setScreen('home')}
          />
        );
    }
  };

  if (fullScreenElderly) {
    return (
      <div className="min-h-screen bg-white text-black">
        <div className="hidden lg:flex items-center justify-end px-6 py-3 border-b border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={() => setFullScreenElderly(false)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <Minimize2 className="w-4 h-4" aria-hidden="true" />
            <span>Exit Full Screen View</span>
          </button>
        </div>
        <main className="max-w-[540px] mx-auto min-h-screen bg-white">
          {renderElderlyScreen()}
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Mobile (< lg): 100% pure Elderly App (zero test/dev clutter) */}
      <main className="lg:hidden min-h-screen bg-white text-black">
        {renderElderlyScreen()}
      </main>

      {/* Desktop (lg+): Elderly Device + Unified Caregiver Dashboard & Flutter Code */}
      <div className="hidden lg:block bg-white text-black">
        <header className="bg-white border-b-[3px] border-black">
          <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
            <a
              href="#top"
              className="text-2xl font-bold tracking-tight text-black whitespace-nowrap shrink-0"
            >
              CareVoice Meds
            </a>

            <nav className="flex items-center gap-6 text-base font-bold text-black">
              <button
                type="button"
                onClick={() => setDesktopTab('dashboard')}
                className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  desktopTab === 'dashboard'
                    ? 'underline decoration-[3px] underline-offset-4'
                    : 'hover:underline'
                }`}
              >
                Caregiver Dashboard
                {unreadCount > 0 ? ` (${unreadCount})` : ''}
              </button>
              <button
                type="button"
                onClick={() => setScreen('caregiver_portal')}
                className="hover:underline transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Caregiver Setup
              </button>
              <button
                type="button"
                onClick={() => setDesktopTab('flutter')}
                className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  desktopTab === 'flutter'
                    ? 'underline decoration-[3px] underline-offset-4'
                    : 'hover:underline'
                }`}
              >
                Flutter Code
              </button>
            </nav>

            <button
              type="button"
              onClick={() => setFullScreenElderly(true)}
              className="inline-flex items-center gap-2 px-5 py-3 text-base font-bold text-white bg-black border-[3px] border-black rounded-xl hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Maximize2 className="w-5 h-5" aria-hidden="true" />
              <span>Full Screen Elderly App</span>
            </button>
          </div>
        </header>

        <div className="max-w-7xl mx-auto px-6 py-8 grid grid-cols-12 gap-8 items-start">
          {/* Left Column: Elderly Device Screen */}
          <div className="col-span-5 flex flex-col items-center gap-4">
            <div className="w-full max-w-[430px] h-[820px] bg-white border-[4px] border-black rounded-[36px] overflow-y-auto shadow-xl">
              {renderElderlyScreen()}
            </div>
            <div className="text-base font-bold text-black">
              Elderly Device Screen · {SCREEN_LABELS[screen]}
            </div>
          </div>

          {/* Right Column: Live Caregiver Dashboard OR Flutter Source */}
          <div className="col-span-7 space-y-6">
            <div className="bg-[#F3F4F6] border-[3px] border-black rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDesktopTab('dashboard')}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 text-base font-bold rounded-xl border-[3px] border-black transition-colors cursor-pointer ${
                    desktopTab === 'dashboard'
                      ? 'bg-[#15803D] text-white'
                      : 'bg-white text-black'
                  }`}
                >
                  <Bell className="w-5 h-5" aria-hidden="true" />
                  <span>
                    Caregiver Dashboard
                    {unreadCount > 0 ? ` (${unreadCount})` : ''}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setDesktopTab('flutter')}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 text-base font-bold rounded-xl border-[3px] border-black transition-colors cursor-pointer ${
                    desktopTab === 'flutter'
                      ? 'bg-[#B45309] text-white'
                      : 'bg-white text-black'
                  }`}
                >
                  <Code2 className="w-5 h-5" aria-hidden="true" />
                  <span>Flutter Code</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {screen === 'home' && nextMedication && (
                  <button
                    type="button"
                    onClick={() => {
                      unlockAlarmAudio();
                      setScheduledCountdownSec((prev) =>
                        prev === null ? 5 : null
                      );
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-[#15803D] border-[3px] border-black rounded-xl hover:opacity-95 cursor-pointer tabular-nums"
                  >
                    <Clock className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {scheduledCountdownSec !== null
                        ? `Alarm due in ${scheduledCountdownSec}s (Cancel)`
                        : 'Set Next Dose Due in 5s'}
                    </span>
                  </button>
                )}

                {screen === 'active_alarm' && (
                  <button
                    type="button"
                    onClick={() => setVoiceTestTrigger((c) => c + 1)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-black border-[3px] border-black rounded-xl hover:opacity-90 cursor-pointer"
                  >
                    <Mic className="w-4 h-4" aria-hidden="true" />
                    <span>Voice: &ldquo;I have taken it&rdquo;</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-bold text-black bg-white border-[3px] border-black rounded-xl hover:bg-neutral-100 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            {desktopTab === 'dashboard' ? (
              <div className="bg-white border-[3px] border-black rounded-2xl p-6">
                <CaregiverDashboardView
                  medications={medications}
                  settings={settings}
                  notifications={notifications}
                  onAcknowledgeNotification={handleAcknowledgeNotification}
                  onMarkAllRead={handleMarkAllRead}
                  onQuickRefill={handleQuickRefill}
                  onOpenSetup={() => setScreen('caregiver_portal')}
                />
              </div>
            ) : (
              <FlutterCodePanel />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
