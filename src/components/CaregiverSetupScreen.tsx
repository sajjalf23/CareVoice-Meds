import React, { useState } from 'react';
import { Pencil, PlusCircle, Save, Trash2, X } from 'lucide-react';
import { CaregiverSettings, Medication } from '../types/medication';
import { formatScheduledTime } from '../utils/storage';

interface CaregiverSetupScreenProps {
  medications: Medication[];
  settings: CaregiverSettings;
  onSaveAll: (meds: Medication[], settings: CaregiverSettings) => void;
  onCancel: () => void;
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function toTimeInputValue(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export const CaregiverSetupScreen: React.FC<CaregiverSetupScreenProps> = ({
  medications,
  settings,
  onSaveAll,
  onCancel,
}) => {
  const [meds, setMeds] = useState<Medication[]>(medications);
  const [caregiverName, setCaregiverName] = useState(settings.caregiverName);
  const [caregiverPhone, setCaregiverPhone] = useState(settings.caregiverPhone);
  const [consentEnabled, setConsentEnabled] = useState(settings.consentEnabled);
  const [doctorName, setDoctorName] = useState(settings.doctorName);
  const [appointmentLocal, setAppointmentLocal] = useState(
    toDatetimeLocalValue(settings.doctorAppointmentIso)
  );

  // Add medication form state
  const [newName, setNewName] = useState('');
  const [newDosage, setNewDosage] = useState('');
  const [newTime, setNewTime] = useState('09:00');
  const [newPills, setNewPills] = useState('30');
  const [newInstructions, setNewInstructions] = useState('');
  const [formError, setFormError] = useState('');

  // Edit medication inline state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDosage, setEditDosage] = useState('');
  const [editTime, setEditTime] = useState('09:00');
  const [editPills, setEditPills] = useState('30');
  const [editInstructions, setEditInstructions] = useState('');
  const [editError, setEditError] = useState('');

  const handleAddMedication = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newName.trim();
    const trimmedDosage = newDosage.trim();
    if (!trimmedName || !trimmedDosage) {
      setFormError('Please enter both Medicine Name and Dosage.');
      return;
    }
    setFormError('');
    const [hourStr, minStr] = newTime.split(':');
    const hour = Number.parseInt(hourStr, 10) || 0;
    const minute = Number.parseInt(minStr, 10) || 0;
    const parsedPills = Number.parseInt(newPills, 10);
    const pills = Number.isNaN(parsedPills) ? 30 : Math.max(0, parsedPills);

    const added: Medication = {
      id: `med-${Date.now()}`,
      name: trimmedName,
      dosage: trimmedDosage,
      hour,
      minute,
      remainingPills: pills,
      instructions:
        newInstructions.trim() || '1 Pill - Take with a full glass of water',
      status: 'upcoming',
    };

    setMeds((prev) => [...prev, added]);
    setNewName('');
    setNewDosage('');
    setNewTime('09:00');
    setNewPills('30');
    setNewInstructions('');
  };

  const handleStartEdit = (med: Medication) => {
    setEditingId(med.id);
    setEditName(med.name);
    setEditDosage(med.dosage);
    setEditTime(toTimeInputValue(med.hour, med.minute));
    setEditPills(String(med.remainingPills));
    setEditInstructions(med.instructions);
    setEditError('');
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditError('');
  };

  const handleSaveEdit = (id: string) => {
    const trimmedName = editName.trim();
    const trimmedDosage = editDosage.trim();
    if (!trimmedName || !trimmedDosage) {
      setEditError('Please enter both Medicine Name and Dosage.');
      return;
    }

    const [hourStr, minStr] = editTime.split(':');
    const hour = Number.parseInt(hourStr, 10);
    const minute = Number.parseInt(minStr, 10);
    const parsedPills = Number.parseInt(editPills, 10);
    const pills = Number.isNaN(parsedPills) ? 0 : Math.max(0, parsedPills);

    setMeds((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        const nextHour = Number.isNaN(hour) ? m.hour : hour;
        const nextMinute = Number.isNaN(minute) ? m.minute : minute;
        const timeChanged = nextHour !== m.hour || nextMinute !== m.minute;
        return {
          ...m,
          name: trimmedName,
          dosage: trimmedDosage,
          hour: nextHour,
          minute: nextMinute,
          remainingPills: pills,
          instructions:
            editInstructions.trim() || '1 Pill - Take with a full glass of water',
          status: timeChanged ? 'upcoming' : m.status,
          snoozeUntilIso: timeChanged ? undefined : m.snoozeUntilIso,
        };
      })
    );
    setEditingId(null);
    setEditError('');
  };

  const handleDeleteMed = (id: string) => {
    setMeds((prev) => prev.filter((m) => m.id !== id));
    if (editingId === id) {
      setEditingId(null);
    }
  };

  const handleRefillPlusTen = (id: string) => {
    setMeds((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, remainingPills: m.remainingPills + 10 } : m
      )
    );
  };

  const handleSaveAndExit = () => {
    const parsedAppt = appointmentLocal ? new Date(appointmentLocal) : null;
    const appointmentIso =
      parsedAppt && !Number.isNaN(parsedAppt.getTime())
        ? parsedAppt.toISOString()
        : null;

    onSaveAll(meds, {
      caregiverName: caregiverName.trim() || 'Caregiver',
      caregiverPhone: caregiverPhone.trim(),
      consentEnabled,
      doctorName: doctorName.trim() || 'Primary Care Doctor',
      doctorAppointmentIso: appointmentIso,
    });
  };

  return (
    <div className="flex flex-col bg-white text-black p-6 gap-6">
      <header className="border-b-[3px] border-black pb-4">
        <h1 className="text-[34px] font-bold leading-tight text-black">
          Caregiver Setup
        </h1>
        <p className="text-[22px] font-bold text-black mt-1">
          Manage medicines, contacts, and consent
        </p>
      </header>

      {/* CAREGIVER CONTACT & CONSENT */}
      <section className="space-y-6">
        <h2 className="text-[28px] font-bold text-black">
          Caregiver Contact
        </h2>

        <label className="block space-y-2">
          <span className="block text-[22px] font-bold text-black">
            Caregiver Name
          </span>
          <input
            type="text"
            value={caregiverName}
            onChange={(e) => setCaregiverName(e.target.value)}
            className="w-full min-h-[64px] px-4 py-3 bg-white text-black border-[3px] border-black rounded-xl text-[22px] font-bold"
          />
        </label>

        <label className="block space-y-2">
          <span className="block text-[22px] font-bold text-black">
            Caregiver Phone Number
          </span>
          <input
            type="tel"
            value={caregiverPhone}
            onChange={(e) => setCaregiverPhone(e.target.value)}
            className="w-full min-h-[64px] px-4 py-3 bg-white text-black border-[3px] border-black rounded-xl text-[22px] font-bold tabular-nums"
          />
        </label>

        {/* EXPLICIT ELDERLY CONSENT TOGGLE */}
        <button
          type="button"
          role="switch"
          aria-checked={consentEnabled}
          onClick={() => setConsentEnabled((prev) => !prev)}
          className="w-full min-h-[96px] p-5 bg-[#F3F4F6] text-black border-[3px] border-black rounded-2xl flex items-center justify-between gap-4 text-left cursor-pointer"
        >
          <span className="text-[22px] font-bold leading-snug text-black">
            Elderly User Consent: Notify Caregiver on Missed Dose
          </span>
          <span
            className={`shrink-0 px-4 py-2 rounded-xl border-[3px] border-black text-[22px] font-bold text-white ${
              consentEnabled ? 'bg-[#15803D]' : 'bg-[#B91C1C]'
            }`}
          >
            {consentEnabled ? 'ON' : 'OFF'}
          </span>
        </button>
      </section>

      {/* DOCTOR APPOINTMENT */}
      <section className="space-y-6 border-t-[3px] border-black pt-6">
        <h2 className="text-[28px] font-bold text-black">
          Doctor Appointment
        </h2>

        <label className="block space-y-2">
          <span className="block text-[22px] font-bold text-black">
            Doctor Name &amp; Clinic
          </span>
          <input
            type="text"
            value={doctorName}
            onChange={(e) => setDoctorName(e.target.value)}
            className="w-full min-h-[64px] px-4 py-3 bg-white text-black border-[3px] border-black rounded-xl text-[22px] font-bold"
          />
        </label>

        <label className="block space-y-2">
          <span className="block text-[22px] font-bold text-black">
            Appointment Date &amp; Time
          </span>
          <input
            type="datetime-local"
            value={appointmentLocal}
            onChange={(e) => setAppointmentLocal(e.target.value)}
            className="w-full min-h-[64px] px-4 py-3 bg-white text-black border-[3px] border-black rounded-xl text-[22px] font-bold tabular-nums"
          />
        </label>
      </section>

      {/* ADD NEW MEDICATION FORM */}
      <form
        onSubmit={handleAddMedication}
        className="space-y-6 border-t-[3px] border-black pt-6"
      >
        <h2 className="text-[28px] font-bold text-black">
          Add New Medication
        </h2>

        <label className="block space-y-2">
          <span className="block text-[22px] font-bold text-black">
            Medicine Name
          </span>
          <input
            type="text"
            placeholder="e.g. Aspirin"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="w-full min-h-[64px] px-4 py-3 bg-white text-black border-[3px] border-black rounded-xl text-[22px] font-bold"
          />
        </label>

        <label className="block space-y-2">
          <span className="block text-[22px] font-bold text-black">
            Dosage
          </span>
          <input
            type="text"
            placeholder="e.g. 81mg"
            value={newDosage}
            onChange={(e) => setNewDosage(e.target.value)}
            className="w-full min-h-[64px] px-4 py-3 bg-white text-black border-[3px] border-black rounded-xl text-[22px] font-bold"
          />
        </label>

        <label className="block space-y-2">
          <span className="block text-[22px] font-bold text-black">
            Scheduled Time
          </span>
          <input
            type="time"
            value={newTime}
            onChange={(e) => setNewTime(e.target.value)}
            className="w-full min-h-[64px] px-4 py-3 bg-white text-black border-[3px] border-black rounded-xl text-[22px] font-bold tabular-nums"
          />
        </label>

        <label className="block space-y-2">
          <span className="block text-[22px] font-bold text-black">
            Remaining Pill Count
          </span>
          <input
            type="number"
            min={0}
            value={newPills}
            onChange={(e) => setNewPills(e.target.value)}
            className="w-full min-h-[64px] px-4 py-3 bg-white text-black border-[3px] border-black rounded-xl text-[22px] font-bold tabular-nums"
          />
        </label>

        <label className="block space-y-2">
          <span className="block text-[22px] font-bold text-black">
            Instructions
          </span>
          <input
            type="text"
            placeholder="e.g. 1 White Pill - Take with water"
            value={newInstructions}
            onChange={(e) => setNewInstructions(e.target.value)}
            className="w-full min-h-[64px] px-4 py-3 bg-white text-black border-[3px] border-black rounded-xl text-[22px] font-bold"
          />
        </label>

        {formError && (
          <p role="alert" className="text-[22px] font-bold text-[#B91C1C]">
            {formError}
          </p>
        )}

        <button
          type="submit"
          className="w-full min-h-[84px] px-6 py-5 bg-[#15803D] text-white border-[3px] border-black rounded-2xl text-[24px] font-bold flex items-center justify-center gap-3 active:scale-[0.98] transition-transform cursor-pointer"
        >
          <PlusCircle className="w-8 h-8 shrink-0" aria-hidden="true" />
          <span>ADD MEDICATION</span>
        </button>
      </form>

      {/* CURRENT MEDICATIONS LIST (WITH EDIT, REFILL, DELETE) */}
      <section className="space-y-6 border-t-[3px] border-black pt-6">
        <h2 className="text-[28px] font-bold text-black">
          Current Medications ({meds.length})
        </h2>

        {meds.map((med) => {
          const isEditing = editingId === med.id;

          return (
            <div
              key={med.id}
              className="border-[3px] border-black rounded-2xl p-5 space-y-4 bg-white"
            >
              {isEditing ? (
                <div className="space-y-5">
                  <h3 className="text-[26px] font-bold text-black">
                    Editing {med.name}
                  </h3>

                  <label className="block space-y-2">
                    <span className="block text-[22px] font-bold text-black">
                      Medicine Name
                    </span>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full min-h-[64px] px-4 py-3 bg-white text-black border-[3px] border-black rounded-xl text-[22px] font-bold"
                    />
                  </label>

                  <label className="block space-y-2">
                    <span className="block text-[22px] font-bold text-black">
                      Dosage
                    </span>
                    <input
                      type="text"
                      value={editDosage}
                      onChange={(e) => setEditDosage(e.target.value)}
                      className="w-full min-h-[64px] px-4 py-3 bg-white text-black border-[3px] border-black rounded-xl text-[22px] font-bold"
                    />
                  </label>

                  <label className="block space-y-2">
                    <span className="block text-[22px] font-bold text-black">
                      Scheduled Time
                    </span>
                    <input
                      type="time"
                      value={editTime}
                      onChange={(e) => setEditTime(e.target.value)}
                      className="w-full min-h-[64px] px-4 py-3 bg-white text-black border-[3px] border-black rounded-xl text-[22px] font-bold tabular-nums"
                    />
                  </label>

                  <label className="block space-y-2">
                    <span className="block text-[22px] font-bold text-black">
                      Remaining Pill Count
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={editPills}
                      onChange={(e) => setEditPills(e.target.value)}
                      className="w-full min-h-[64px] px-4 py-3 bg-white text-black border-[3px] border-black rounded-xl text-[22px] font-bold tabular-nums"
                    />
                  </label>

                  <label className="block space-y-2">
                    <span className="block text-[22px] font-bold text-black">
                      Instructions
                    </span>
                    <input
                      type="text"
                      value={editInstructions}
                      onChange={(e) => setEditInstructions(e.target.value)}
                      className="w-full min-h-[64px] px-4 py-3 bg-white text-black border-[3px] border-black rounded-xl text-[22px] font-bold"
                    />
                  </label>

                  {editError && (
                    <p
                      role="alert"
                      className="text-[22px] font-bold text-[#B91C1C]"
                    >
                      {editError}
                    </p>
                  )}

                  <div className="flex flex-col gap-6 pt-2">
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(med.id)}
                      className="w-full min-h-[80px] px-5 py-4 bg-[#15803D] text-white border-[3px] border-black rounded-2xl text-[22px] font-bold flex items-center justify-center gap-3 cursor-pointer"
                    >
                      <Save className="w-7 h-7 shrink-0" aria-hidden="true" />
                      <span>SAVE CHANGES</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="w-full min-h-[80px] px-5 py-4 bg-white text-black border-[3px] border-black rounded-2xl text-[22px] font-bold flex items-center justify-center gap-3 cursor-pointer"
                    >
                      <X className="w-7 h-7 shrink-0" aria-hidden="true" />
                      <span>CANCEL EDIT</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <h3 className="text-[26px] font-bold text-black">
                    {med.name} ({med.dosage})
                  </h3>
                  <p className="text-[22px] font-bold text-black tabular-nums">
                    {formatScheduledTime(med.hour, med.minute)} ·{' '}
                    {med.remainingPills} pills left
                  </p>
                  <p className="text-[22px] font-bold text-black">
                    {med.instructions}
                  </p>

                  <div className="flex flex-col gap-6 pt-2">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(med)}
                      className="w-full min-h-[80px] px-5 py-4 bg-[#B45309] text-white border-[3px] border-black rounded-2xl text-[22px] font-bold flex items-center justify-center gap-3 cursor-pointer"
                    >
                      <Pencil className="w-7 h-7 shrink-0" aria-hidden="true" />
                      <span>EDIT {med.name.toUpperCase()}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRefillPlusTen(med.id)}
                      className="w-full min-h-[80px] px-5 py-4 bg-[#15803D] text-white border-[3px] border-black rounded-2xl text-[22px] font-bold cursor-pointer"
                    >
                      +10 PILLS REFILL
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMed(med.id)}
                      className="w-full min-h-[80px] px-5 py-4 bg-[#B91C1C] text-white border-[3px] border-black rounded-2xl text-[22px] font-bold flex items-center justify-center gap-3 cursor-pointer"
                    >
                      <Trash2 className="w-7 h-7 shrink-0" aria-hidden="true" />
                      <span>DELETE {med.name.toUpperCase()}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </section>

      {/* SAVE / CANCEL */}
      <div className="flex flex-col gap-6 border-t-[3px] border-black pt-6 pb-4">
        <button
          type="button"
          onClick={handleSaveAndExit}
          className="w-full min-h-[84px] px-6 py-5 bg-[#15803D] text-white border-[3px] border-black rounded-2xl text-[24px] font-bold flex items-center justify-center gap-3 cursor-pointer"
        >
          <Save className="w-8 h-8 shrink-0" aria-hidden="true" />
          <span>SAVE &amp; RETURN HOME</span>
        </button>

        <button
          type="button"
          onClick={onCancel}
          className="w-full min-h-[84px] px-6 py-5 bg-[#B91C1C] text-white border-[3px] border-black rounded-2xl text-[24px] font-bold flex items-center justify-center gap-3 cursor-pointer"
        >
          <X className="w-8 h-8 shrink-0" aria-hidden="true" />
          <span>CANCEL</span>
        </button>
      </div>
    </div>
  );
};
