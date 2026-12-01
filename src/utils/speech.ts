let audioCtx: AudioContext | null = null;

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!audioCtx) {
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

/**
 * Call inside a user click/tap handler so browsers unlock full-volume audio
 * for scheduled alarms that ring automatically later.
 */
export function unlockAlarmAudio(): void {
  const ctx = getOrCreateAudioContext();
  if (ctx && ctx.state === 'suspended') {
    void ctx.resume();
  }
}

/**
 * Plays a loud, clear, elderly-friendly multi-tone chime sequence (~1.6s total)
 * using dual oscillators + dynamics compressor for maximum clarity without clipping.
 */
export function playLoudAlarmBurst(onComplete?: () => void): void {
  const ctx = getOrCreateAudioContext();
  if (!ctx) {
    onComplete?.();
    return;
  }

  try {
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-12, ctx.currentTime);
    compressor.knee.setValueAtTime(10, ctx.currentTime);
    compressor.ratio.setValueAtTime(6, ctx.currentTime);
    compressor.connect(ctx.destination);

    const now = ctx.currentTime;
    const playNote = (freq: number, startOffset: number, duration: number) => {
      const oscMain = ctx.createOscillator();
      const oscHarmonic = ctx.createOscillator();
      const gain = ctx.createGain();

      oscMain.type = 'triangle';
      oscMain.frequency.setValueAtTime(freq, now + startOffset);

      oscHarmonic.type = 'sine';
      oscHarmonic.frequency.setValueAtTime(freq * 2, now + startOffset);

      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.85, now + startOffset + 0.03);
      gain.gain.setValueAtTime(0.75, now + startOffset + duration * 0.65);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        now + startOffset + duration
      );

      oscMain.connect(gain);
      oscHarmonic.connect(gain);
      gain.connect(compressor);

      oscMain.start(now + startOffset);
      oscHarmonic.start(now + startOffset);
      oscMain.stop(now + startOffset + duration + 0.02);
      oscHarmonic.stop(now + startOffset + duration + 0.02);
    };

    // Two bright, unmistakable 3-note alarm chimes
    playNote(587.33, 0.0, 0.22); // D5
    playNote(783.99, 0.22, 0.22); // G5
    playNote(987.77, 0.44, 0.32); // B5

    playNote(587.33, 0.85, 0.22); // D5
    playNote(783.99, 1.07, 0.22); // G5
    playNote(1174.66, 1.29, 0.38); // D6

    window.setTimeout(() => {
      onComplete?.();
    }, 1750);
  } catch {
    onComplete?.();
  }
}

export function speakPhrase(text: string, onEnd?: () => void): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.85;
    utterance.pitch = 1.05;
    utterance.volume = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const preferredVoice =
      voices.find(
        (v) =>
          v.lang.startsWith('en') &&
          (v.name.includes('Google') ||
            v.name.includes('Natural') ||
            v.name.includes('Samantha') ||
            v.localService)
      ) ?? voices.find((v) => v.lang.startsWith('en'));
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    let ended = false;
    const finish = () => {
      if (!ended) {
        ended = true;
        onEnd?.();
      }
    };
    utterance.onend = finish;
    utterance.onerror = finish;
    window.speechSynthesis.speak(utterance);
    // Safety fallback if browser stalls onend
    window.setTimeout(finish, 4500);
  } catch {
    onEnd?.();
  }
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function matchesVoiceConfirmPhrase(transcript: string): boolean {
  const normalized = transcript
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) return false;

  const keywords = [
    'i have taken it',
    'have taken',
    'taken',
    'took it',
    'took',
    'take it',
    'done',
    'finished',
    'finish',
    'confirm',
    'confirmed',
    'got it',
    'yes',
    'yeah',
    'yep',
    'yup',
    'okay',
    'ok',
  ];

  return keywords.some((kw) => {
    if (kw.includes(' ')) {
      return normalized.includes(kw);
    }
    const regex = new RegExp(`\\b${kw}\\b`, 'i');
    return regex.test(normalized);
  });
}

export interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

export interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

export interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  lang: string;
  onstart: (() => void) | null;
  onaudiostart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}
