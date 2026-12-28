type SoundName = 'tap' | 'select' | 'gem' | 'buy' | 'reserve' | 'turn' | 'win' | 'error' | 'chat' | 'noble';

let context: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(value: boolean): void {
  enabled = value;
}

export function unlockAudio(): void {
  try {
    if (!context) {
      const AudioContextClass = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioContextClass) context = new AudioContextClass();
    }
    if (context?.state === 'suspended') void context.resume();
  } catch {
    // Audio is an enhancement, not a requirement.
  }
}

function tone(frequency: number, start: number, duration: number, gainValue: number, type: OscillatorType = 'sine'): void {
  if (!context) return;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, context.currentTime + start);
  gain.gain.setValueAtTime(0.0001, context.currentTime + start);
  gain.gain.exponentialRampToValueAtTime(gainValue, context.currentTime + start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + start + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(context.currentTime + start);
  oscillator.stop(context.currentTime + start + duration + 0.03);
}

export function playSound(name: SoundName): void {
  if (!enabled) return;
  try {
    unlockAudio();
    if (!context) return;
    if (context.state === 'suspended') void context.resume();
    switch (name) {
      case 'tap':
        tone(520, 0, 0.06, 0.025, 'triangle');
        break;
      case 'select':
        tone(720, 0, 0.08, 0.035, 'sine');
        break;
      case 'gem':
        tone(880, 0, 0.14, 0.04, 'triangle');
        tone(1320, 0.06, 0.16, 0.025, 'sine');
        break;
      case 'buy':
        tone(392, 0, 0.18, 0.045, 'sine');
        tone(587.33, 0.08, 0.22, 0.04, 'triangle');
        tone(783.99, 0.17, 0.32, 0.03, 'sine');
        break;
      case 'reserve':
        tone(330, 0, 0.12, 0.035, 'triangle');
        tone(440, 0.08, 0.16, 0.03, 'sine');
        break;
      case 'turn':
        tone(523.25, 0, 0.22, 0.04, 'sine');
        tone(659.25, 0.12, 0.3, 0.035, 'sine');
        break;
      case 'win':
        [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
          tone(frequency, index * 0.11, 0.5, 0.05, 'triangle');
        });
        break;
      case 'error':
        tone(180, 0, 0.15, 0.045, 'sawtooth');
        tone(140, 0.09, 0.2, 0.035, 'sawtooth');
        break;
      case 'chat':
        tone(660, 0, 0.08, 0.025, 'sine');
        tone(880, 0.07, 0.12, 0.02, 'sine');
        break;
      case 'noble':
        tone(440, 0, 0.3, 0.04, 'sine');
        tone(554.37, 0.13, 0.34, 0.035, 'sine');
        tone(659.25, 0.26, 0.45, 0.035, 'sine');
        break;
    }
  } catch {
    // Autoplay policies or unsupported audio should never interrupt play.
  }
}
