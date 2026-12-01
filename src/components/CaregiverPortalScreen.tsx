import React, { useState } from 'react';
import { ArrowLeft, Bell, Settings } from 'lucide-react';
import {
  CaregiverNotification,
  CaregiverSettings,
  Medication,
} from '../types/medication';
import { CaregiverDashboardView } from './CaregiverDashboardView';
import { CaregiverSetupScreen } from './CaregiverSetupScreen';

interface CaregiverPortalScreenProps {
  medications: Medication[];
  settings: CaregiverSettings;
  notifications: CaregiverNotification[];
  onAcknowledgeNotification: (id: string) => void;
  onMarkAllRead: () => void;
  onQuickRefill: (medId: string) => void;
  onSaveAll: (meds: Medication[], settings: CaregiverSettings) => void;
  onExit: () => void;
}

export const CaregiverPortalScreen: React.FC<CaregiverPortalScreenProps> = ({
  medications,
  settings,
  notifications,
  onAcknowledgeNotification,
  onMarkAllRead,
  onQuickRefill,
  onSaveAll,
  onExit,
}) => {
  const [tab, setTab] = useState<'dashboard' | 'setup'>('dashboard');
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-full flex flex-col bg-white text-black">
      <div className="p-6 border-b-[3px] border-black space-y-6">
        <button
          type="button"
          onClick={onExit}
          className="w-full min-h-[84px] px-6 py-4 bg-white text-black border-[3px] border-black rounded-2xl text-[22px] font-bold flex items-center justify-center gap-3 cursor-pointer"
        >
          <ArrowLeft className="w-8 h-8 shrink-0" aria-hidden="true" />
          <span>BACK TO ELDERLY VIEW</span>
        </button>

        <div className="grid grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setTab('dashboard')}
            className={`min-h-[84px] px-4 py-4 rounded-2xl border-[3px] border-black text-[22px] font-bold flex items-center justify-center gap-2 cursor-pointer ${
              tab === 'dashboard'
                ? 'bg-[#15803D] text-white'
                : 'bg-white text-black'
            }`}
          >
            <Bell className="w-7 h-7 shrink-0" aria-hidden="true" />
            <span>ALERTS{unreadCount > 0 ? ` (${unreadCount})` : ''}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('setup')}
            className={`min-h-[84px] px-4 py-4 rounded-2xl border-[3px] border-black text-[22px] font-bold flex items-center justify-center gap-2 cursor-pointer ${
              tab === 'setup'
                ? 'bg-[#B45309] text-white'
                : 'bg-white text-black'
            }`}
          >
            <Settings className="w-7 h-7 shrink-0" aria-hidden="true" />
            <span>SETUP</span>
          </button>
        </div>
      </div>

      {tab === 'dashboard' ? (
        <div className="p-6">
          <CaregiverDashboardView
            medications={medications}
            settings={settings}
            notifications={notifications}
            onAcknowledgeNotification={onAcknowledgeNotification}
            onMarkAllRead={onMarkAllRead}
            onQuickRefill={onQuickRefill}
            onOpenSetup={() => setTab('setup')}
          />
        </div>
      ) : (
        <CaregiverSetupScreen
          medications={medications}
          settings={settings}
          onSaveAll={onSaveAll}
          onCancel={() => setTab('dashboard')}
        />
      )}
    </div>
  );
};
