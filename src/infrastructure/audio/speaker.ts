import type { Speaker } from '../../application/ports/speaker.ts';
import { playEffect } from './effects.ts';
import lootDropFile from './loot-drop.mp3';

const HALL_SECONDS = 2;
const HALL_LOUDNESS = 0.9;
const SILENCE = 0.0001;
const PATIENCE_MS = 1000;
const LOOT_DROP_LOUDNESS = 0.22;
/** Longer than any sound and its echoes. */
const REST_AFTER_MS = 6000;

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
  readonly lootDrop: Promise<AudioBuffer | null>;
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

async function record(audio: AudioContext, file: string): Promise<AudioBuffer | null> {
  try {
    return await audio.decodeAudioData(await (await fetch(file)).arrayBuffer());
  } catch {
    return null;
  }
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
  return { audio, near, hall, lootDrop: record(audio, lootDropFile) };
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

function playIn({ audio, near }: Room, recording: AudioBuffer): void {
  const loudness = audio.createGain();
  loudness.gain.value = LOOT_DROP_LOUDNESS;
  loudness.connect(near);
  const source = audio.createBufferSource();
  source.buffer = recording;
  source.connect(loudness);
  source.start();
}

/**
 * Opens the audio with the first sound, since browsers allow sound only after the visitor has pressed something.
 * The audio rests between sounds. While it is not running, only the latest sound waits for it, and not for long.
 */
export function createSpeaker(): Speaker {
  let room: Room | null = null;
  let isResting = false;
  let latest = 0;
  let rest: ReturnType<typeof setTimeout> | undefined;

  const restLater = ({ audio }: Room) => {
    clearTimeout(rest);
    rest = setTimeout(() => {
      isResting = true;
      audio.suspend().catch(() => {});
    }, REST_AFTER_MS);
  };

  const onceRunning = async (opened: Room, play: () => void, askedAt: number) => {
    const turn = ++latest;
    isResting = false;
    await opened.audio.resume();
    if (turn === latest && performance.now() - askedAt < PATIENCE_MS) play();
  };

  const perform = (opened: Room, play: () => void, askedAt = performance.now()) => {
    restLater(opened);
    if (opened.audio.state === 'running' && !isResting) play();
    else onceRunning(opened, play, askedAt).catch(() => {});
  };

  return {
    ring(frequency) {
      try {
        const opened = (room ??= openRoom());
        perform(opened, () => ringIn(opened, frequency));
      } catch {
        // The card bursts in silence.
      }
    },
    play(effect) {
      try {
        const opened = (room ??= openRoom());
        perform(opened, () => playEffect(opened, effect));
      } catch {
        // It happens in silence.
      }
    },
    playLootDrop() {
      if (!room) return;
      const opened = room;
      const askedAt = performance.now();
      opened.lootDrop
        .then((recording) => {
          if (!recording || performance.now() - askedAt >= PATIENCE_MS) return;
          perform(opened, () => playIn(opened, recording), askedAt);
        })
        .catch(() => {});
    },
  };
}
