import type { Speaker } from '../../application/ports/speaker.ts';

const HALL_SECONDS = 2;
const HALL_LOUDNESS = 0.9;
const SILENCE = 0.0001;
const PATIENCE_MS = 1000;

interface Tone {
  readonly ratio: number;
  readonly cents: number;
  readonly loudness: number;
  readonly attack: number;
  readonly seconds: number;
  readonly onlyInHall?: boolean;
}

const BELL: readonly Tone[] = [
  { ratio: 1, cents: 0, loudness: 0.13, attack: 0.008, seconds: 0.9 },
  { ratio: 1, cents: 6, loudness: 0.13, attack: 0.008, seconds: 0.9 },
  { ratio: 2, cents: 0, loudness: 0.05, attack: 0.005, seconds: 0.5 },
  { ratio: 3, cents: 0, loudness: 0.025, attack: 0.003, seconds: 0.25, onlyInHall: true },
];

interface Room {
  readonly audio: AudioContext;
  readonly near: AudioNode;
  readonly hall: AudioNode;
}

/** Noise that fades and darkens, as the echoes of a large hall do. */
function echoesOf(audio: AudioContext): AudioBuffer {
  const length = Math.round(audio.sampleRate * HALL_SECONDS);
  const echoes = audio.createBuffer(2, length, audio.sampleRate);
  for (const side of [0, 1]) {
    const samples = echoes.getChannelData(side);
    let sample = 0;
    for (let i = 0; i < length; i++) {
      const age = i / length;
      const brightness = 0.5 - 0.42 * age;
      sample += (Math.random() * 2 - 1 - sample) * brightness;
      samples[i] = sample * (1 - age) ** 3;
    }
  }
  return echoes;
}

function openRoom(): Room {
  const audio = new AudioContext();
  const near = audio.createDynamicsCompressor();
  near.connect(audio.destination);
  const hall = audio.createConvolver();
  hall.buffer = echoesOf(audio);
  const loudness = audio.createGain();
  loudness.gain.value = HALL_LOUDNESS;
  hall.connect(loudness).connect(near);
  return { audio, near, hall };
}

function sound({ audio, near, hall }: Room, note: number, tone: Tone): void {
  const { ratio, cents, loudness, attack, seconds, onlyInHall } = tone;
  const start = audio.currentTime;
  const end = start + seconds;
  const envelope = audio.createGain();
  envelope.gain.setValueAtTime(SILENCE, start);
  envelope.gain.linearRampToValueAtTime(loudness, start + attack);
  envelope.gain.exponentialRampToValueAtTime(SILENCE, end);
  envelope.connect(hall);
  if (!onlyInHall) envelope.connect(near);
  const oscillator = audio.createOscillator();
  oscillator.frequency.value = note * ratio;
  oscillator.detune.value = cents;
  oscillator.connect(envelope);
  oscillator.start(start);
  oscillator.stop(end);
}

const ringIn = (room: Room, note: number) => BELL.forEach((tone) => sound(room, note, tone));

/**
 * Opens the audio with the first bell, since browsers allow sound only after the visitor has pressed something.
 * While the audio is not running, only the latest bell waits for it, and not for long.
 */
export function createSpeaker(): Speaker {
  let room: Room | null = null;
  let latest = 0;

  const ringOnceRunning = async (opened: Room, note: number) => {
    const bell = ++latest;
    const askedAt = performance.now();
    await opened.audio.resume();
    if (bell === latest && performance.now() - askedAt < PATIENCE_MS) ringIn(opened, note);
  };

  return {
    ring(frequency) {
      try {
        room ??= openRoom();
        if (room.audio.state === 'running') ringIn(room, frequency);
        else ringOnceRunning(room, frequency).catch(() => {});
      } catch {
        // The card bursts in silence.
      }
    },
  };
}
