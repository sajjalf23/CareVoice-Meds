import React, { useEffect, useState } from 'react';
import { CheckCircle2, Home, Undo2 } from 'lucide-react';
import { Medication } from '../types/medication';

interface ConfirmUndoScreenProps {
  medication: Medication;
  confirmedAt: Date;
  onUndo: () => void;
  onDone: () => void;
}

export const ConfirmUndoScreen: React.FC<ConfirmUndoScreenProps> = ({
  medication,
  confirmedAt,
  onUndo,
  onDone,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(10);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          onDone();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [onDone]);

  return (
    <div className="min-h-full flex flex-col justify-between bg-white text-black p-6 gap-6">
      <div className="flex flex-col items-center text-center gap-5 pt-8">
        <CheckCircle2
          className="w-36 h-36 text-[#15803D]"
          strokeWidth={2.2}
          aria-hidden="true"
        />

        <h1 className="text-[36px] font-bold leading-tight text-black">
          DOSE RECORDED
        </h1>

        <p className="text-[28px] font-bold text-black">
          {medication.name} ({medication.dosage})
        </p>

        <div className="w-full bg-[#F3F4F6] border-[3px] border-black rounded-2xl p-5">
          <p className="text-[24px] font-bold text-black tabular-nums">
            Logged at{' '}
            {confirmedAt.toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })}
          </p>
          <p className="text-[22px] font-bold text-black mt-2">
            {medication.remainingPills} pills remaining
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-6 pb-2">
        <button
          type="button"
          onClick={onUndo}
          className="w-full min-h-[88px] px-6 py-5 bg-[#B91C1C] text-white border-[3px] border-black rounded-2xl text-[24px] font-bold flex items-center justify-center gap-4 tabular-nums active:scale-[0.98] transition-transform cursor-pointer"
        >
          <Undo2 className="w-9 h-9 shrink-0" aria-hidden="true" />
          <span>UNDO (Mistake) — {secondsLeft}s</span>
        </button>

        <button
          type="button"
          onClick={onDone}
          className="w-full min-h-[84px] px-6 py-5 bg-[#15803D] text-white border-[3px] border-black rounded-2xl text-[24px] font-bold flex items-center justify-center gap-4 active:scale-[0.98] transition-transform cursor-pointer"
        >
          <Home className="w-9 h-9 shrink-0" aria-hidden="true" />
          <span>BACK TO SCHEDULE</span>
        </button>
      </div>
    </div>
  );
};
