import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Mic, Pill, Timer, Volume2 } from 'lucide-react';
import { Medication } from '../types/medication';
import {
  getSpeechRecognitionCtor,
  matchesVoiceConfirmPhrase,
  playLoudAlarmBurst,
  speakPhrase,
  SpeechRecognitionInstance,
  stopSpeaking,
  unlockAlarmAudio,
} from '../utils/speech';

interface ActiveAlarmScreenProps {
  medication: Medication;
  onConfirm: () => void;
  onSnooze: () => void;
  onAutoMissed: () => void;
  voiceTestTrigger?: number;
  autoMissSeconds?: number;
}

function formatCountdown(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export const ActiveAlarmScreen: React.FC<ActiveAlarmScreenProps> = ({
  medication,
  onConfirm,
  onSnooze,
  onAutoMissed,
  voiceTestTrigger = 0,
  autoMissSeconds = 300,
}) => {
  const [micStatus, setMicStatus] = useState<
    'ringing' | 'listening' | 'tap_to_enable' | 'unsupported'
  >('ringing');
  const [heardTranscript, setHeardTranscript] = useState('');
  const [micErrorNote, setMicErrorNote] = useState('');
  const [secondsToEscalate, setSecondsToEscalate] = useState(autoMissSeconds);

  const handledRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const restartTimerRef = useRef<number | null>(null);
  const repeatAlarmTimerRef = useRef<number | null>(null);
  const onAutoMissedRef = useRef(onAutoMissed);
  onAutoMissedRef.current = onAutoMissed;

  const stopRecognitionOnly = () => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    try {
      recognitionRef.current?.abort();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
  };

  const stopAllAudioAndMic = () => {
    if (repeatAlarmTimerRef.current !== null) {
      window.clearInterval(repeatAlarmTimerRef.current);
      repeatAlarmTimerRef.current = null;
    }
    stopRecognitionOnly();
    stopSpeaking();
  };

  const handleConfirmWithVoice = () => {
    if (handledRef.current) return;
    handledRef.current = true;
    stopAllAudioAndMic();
    speakPhrase('Thank you, dose recorded.');
    onConfirm();
  };

  const handleSnooze = () => {
    if (handledRef.current) return;
    handledRef.current = true;
    stopAllAudioAndMic();
    onSnooze();
  };

  const startVoiceRecognition = async (fromUserTap = false) => {
    if (handledRef.current || isSpeakingRef.current) return;

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setMicStatus('unsupported');
      setMicErrorNote('Voice recognition is not supported in this browser.');
      return;
    }

    if (fromUserTap) {
      unlockAlarmAudio();
      if (navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
          });
          stream.getTracks().forEach((track) => track.stop());
        } catch {
          setMicStatus('tap_to_enable');
          setMicErrorNote(
            'Microphone blocked. Allow mic access in browser settings or tap I HAVE TAKEN IT.'
          );
          return;
        }
      }
    }

    stopRecognitionOnly();

    try {
      const recognition = new Ctor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 5;
      recognition.lang = 'en-US';

      let didStart = false;
      const startWatchdog = window.setTimeout(() => {
        if (!didStart && !handledRef.current && !isSpeakingRef.current) {
          setMicStatus('tap_to_enable');
        }
      }, 1500);

      recognition.onstart = () => {
        didStart = true;
        window.clearTimeout(startWatchdog);
        if (!handledRef.current) {
          setMicErrorNote('');
          setMicStatus('listening');
        }
      };

      recognition.onaudiostart = () => {
        didStart = true;
        window.clearTimeout(startWatchdog);
        if (!handledRef.current) {
          setMicErrorNote('');
          setMicStatus('listening');
        }
      };

      recognition.onresult = (event) => {
        if (handledRef.current) return;
        const transcripts: string[] = [];
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          for (let alt = 0; alt < res.length; alt++) {
            const text = res[alt]?.transcript?.trim();
            if (text) transcripts.push(text);
          }
        }
        if (transcripts.length > 0) {
          setHeardTranscript(transcripts[0]);
        }
        if (transcripts.some((t) => matchesVoiceConfirmPhrase(t))) {
          handleConfirmWithVoice();
        }
      };

      recognition.onerror = (event) => {
        window.clearTimeout(startWatchdog);
        if (handledRef.current || isSpeakingRef.current) return;
        const err = event?.error ?? '';
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          setMicStatus('tap_to_enable');
          setMicErrorNote('Tap below to allow microphone access.');
        } else if (err === 'audio-capture') {
          setMicStatus('tap_to_enable');
          setMicErrorNote('No microphone detected.');
        }
      };

      recognition.onend = () => {
        window.clearTimeout(startWatchdog);
        if (handledRef.current || isSpeakingRef.current) return;
        setMicStatus((current) => {
          if (current === 'tap_to_enable' || current === 'unsupported') {
            return current;
          }
          restartTimerRef.current = window.setTimeout(() => {
            if (!handledRef.current && !isSpeakingRef.current) {
              void startVoiceRecognition(false);
            }
          }, 250);
          return current;
        });
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setMicStatus('tap_to_enable');
    }
  };

  const runLoudRingAndSpeak = () => {
    if (handledRef.current) return;
    isSpeakingRef.current = true;
    stopRecognitionOnly();
    setMicStatus('ringing');

    const prompt = `Attention! Hello, it is time to take your ${medication.name}, ${medication.dosage}.`;
    playLoudAlarmBurst(() => {
      if (handledRef.current) return;
      speakPhrase(prompt, () => {
        isSpeakingRef.current = false;
        if (!handledRef.current) {
          // Small buffer after TTS ends so OS audio switches cleanly back to mic
          window.setTimeout(() => {
            if (!handledRef.current && !isSpeakingRef.current) {
              void startVoiceRecognition(false);
            }
          }, 250);
        }
      });
    });
  };

  useEffect(() => {
    handledRef.current = false;
    setSecondsToEscalate(autoMissSeconds);
    setHeardTranscript('');
    setMicErrorNote('');

    runLoudRingAndSpeak();

    // Repeat loud alarm + spoken reminder every 30 seconds while waiting,
    // cleanly pausing and resuming the mic so audio never collides.
    repeatAlarmTimerRef.current = window.setInterval(() => {
      if (!handledRef.current) {
        runLoudRingAndSpeak();
      }
    }, 30000);

    const escalationTimer = window.setInterval(() => {
      setSecondsToEscalate((prev) => {
        if (prev <= 1) {
          window.clearInterval(escalationTimer);
          if (!handledRef.current) {
            handledRef.current = true;
            stopAllAudioAndMic();
            onAutoMissedRef.current();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      handledRef.current = true;
      window.clearInterval(escalationTimer);
      stopAllAudioAndMic();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [medication.id, autoMissSeconds]);

  useEffect(() => {
    if (voiceTestTrigger > 0 && !handledRef.current) {
      setHeardTranscript('I have taken it');
      handleConfirmWithVoice();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceTestTrigger]);

  return (
    <div className="min-h-full flex flex-col justify-between bg-white text-black p-6 gap-6">
      <div className="flex flex-col items-center text-center gap-4 pt-2">
        <div className="w-24 h-24 rounded-3xl bg-[#F3F4F6] border-[4px] border-black flex items-center justify-center">
          <Pill className="w-14 h-14 text-black" aria-hidden="true" />
        </div>

        <p className="text-[22px] font-bold tracking-wide text-black">
          TIME FOR MEDICINE
        </p>

        <h1 className="text-[38px] font-bold leading-tight text-black">
          {medication.name}
        </h1>

        <p className="text-[30px] font-bold text-black">{medication.dosage}</p>

        <div className="w-full bg-[#F3F4F6] border-[3px] border-black rounded-2xl p-5">
          <p className="text-[24px] font-bold text-black">
            {medication.instructions}
          </p>
        </div>

        {/* Voice-First Dose Confirmation Card */}
        <div
          aria-live="polite"
          className="w-full bg-white border-[3px] border-black rounded-2xl p-5 flex flex-col items-center gap-3"
        >
          <div className="flex items-center justify-center gap-3 text-[22px] font-bold text-black">
            {micStatus === 'ringing' ? (
              <Volume2 className="w-8 h-8 text-[#B45309] shrink-0" aria-hidden="true" />
            ) : (
              <Mic
                className={`w-8 h-8 shrink-0 ${
                  micStatus === 'listening' ? 'text-[#15803D]' : 'text-black'
                }`}
                aria-hidden="true"
              />
            )}
            <span>
              {micStatus === 'listening'
                ? 'VOICE MIC LISTENING'
                : micStatus === 'ringing'
                ? 'RINGING ALARM ALOUD...'
                : 'VOICE MIC PAUSED'}
            </span>
          </div>

          <p className="text-[22px] font-bold text-black leading-snug">
            Say &ldquo;Taken&rdquo;, &ldquo;I have taken it&rdquo;,
            &ldquo;Done&rdquo;, or &ldquo;Yes&rdquo;
          </p>

          {heardTranscript && (
            <p className="text-[22px] font-bold text-[#15803D]">
              Heard: &ldquo;{heardTranscript}&rdquo;
            </p>
          )}

          {micErrorNote && (
            <p className="text-[20px] font-bold text-[#B91C1C]">
              {micErrorNote}
            </p>
          )}

          {micStatus !== 'listening' && micStatus !== 'ringing' && (
            <button
              type="button"
              onClick={() => void startVoiceRecognition(true)}
              className="w-full min-h-[80px] px-5 py-4 bg-white text-black border-[3px] border-black rounded-2xl text-[22px] font-bold flex items-center justify-center gap-3 cursor-pointer"
            >
              <Mic className="w-7 h-7 shrink-0" aria-hidden="true" />
              <span>TAP TO SPEAK NOW</span>
            </button>
          )}

          <p className="text-[22px] font-bold text-black tabular-nums">
            Time left to respond: {formatCountdown(secondsToEscalate)}
          </p>
        </div>
      </div>

      {/* Giant Primary Action Buttons (80dp+, 24dp gap) */}
      <div className="flex flex-col gap-6 pb-2">
        <button
          type="button"
          onClick={handleConfirmWithVoice}
          className="w-full min-h-[100px] px-6 py-5 bg-[#15803D] text-white border-[3px] border-black rounded-2xl text-[26px] font-bold flex items-center justify-center gap-4 active:scale-[0.98] transition-transform cursor-pointer"
        >
          <CheckCircle2 className="w-10 h-10 shrink-0" aria-hidden="true" />
          <span>I HAVE TAKEN IT</span>
        </button>

        <button
          type="button"
          onClick={handleSnooze}
          className="w-full min-h-[84px] px-6 py-5 bg-[#B45309] text-white border-[3px] border-black rounded-2xl text-[24px] font-bold flex items-center justify-center gap-4 active:scale-[0.98] transition-transform cursor-pointer"
        >
          <Timer className="w-9 h-9 shrink-0" aria-hidden="true" />
          <span>REMIND IN 10 MINS</span>
        </button>
      </div>
    </div>
  );
};
