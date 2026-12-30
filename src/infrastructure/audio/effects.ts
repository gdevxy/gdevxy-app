import type { Knock } from '../../domain/dice/throw.ts';
import type { Effect } from '../../application/ports/speaker.ts';

export interface Outputs {
  readonly audio: BaseAudioContext;
  readonly near: AudioNode;
  readonly hall: AudioNode;
}

type Points = readonly (readonly [seconds: number, value: number])[];

interface Voice {
  readonly at: number;
  readonly loudness: Points;
  /** Share that goes to the hall. */
  readonly hall?: number;
  readonly near?: number;
  readonly filter?: { readonly type: BiquadFilterType; readonly q?: number; readonly pitch: Points };
  readonly pan?: Points;
}

const NOISE_SECONDS = 4;
const noises = new WeakMap<BaseAudioContext, AudioBuffer>();

function noiseOf(audio: BaseAudioContext): AudioBuffer {
  const known = noises.get(audio);
  if (known) return known;
  const buffer = audio.createBuffer(1, audio.sampleRate * NOISE_SECONDS, audio.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  noises.set(audio, buffer);
  return buffer;
}

function follow(param: AudioParam, start: number, points: Points): void {
  points.forEach(([seconds, value], index) => {
    if (index === 0) param.setValueAtTime(value, start + seconds);
    else param.linearRampToValueAtTime(value, start + seconds);
  });
}

function play(
  { audio, near, hall }: Outputs,
  source: AudioScheduledSourceNode,
  voice: Voice,
  offset?: number,
) {
  const start = audio.currentTime + voice.at;
  let last: AudioNode = source;
  const chainTo = (node: AudioNode) => {
    last = last.connect(node);
  };
  if (voice.filter) {
    const filter = audio.createBiquadFilter();
    filter.type = voice.filter.type;
    filter.Q.value = voice.filter.q ?? 0.7;
    follow(filter.frequency, start, voice.filter.pitch);
    chainTo(filter);
  }
  const loudness = audio.createGain();
  follow(loudness.gain, start, voice.loudness);
  chainTo(loudness);
  if (voice.pan) {
    const pan = audio.createStereoPanner();
    follow(pan.pan, start, voice.pan);
    chainTo(pan);
  }
  for (const [target, share] of [
    [near, voice.near ?? 1],
    [hall, voice.hall ?? 0],
  ] as const) {
    if (share === 0) continue;
    const send = audio.createGain();
    send.gain.value = share;
    last.connect(send).connect(target);
  }
  const end = start + voice.loudness.at(-1)![0] + 0.02;
  if (offset === undefined) source.start(start);
  else (source as AudioBufferSourceNode).start(start, offset);
  source.stop(end);
}

function noise(out: Outputs, voice: Voice): void {
  const source = out.audio.createBufferSource();
  source.buffer = noiseOf(out.audio);
  source.loop = true;
  play(out, source, voice, Math.random() * (NOISE_SECONDS - 0.5));
}

function tone(out: Outputs, type: OscillatorType, pitch: Points, voice: Voice): void {
  const source = out.audio.createOscillator();
  source.type = type;
  follow(source.frequency, out.audio.currentTime + voice.at, pitch);
  play(out, source, voice);
}

const hit = (peak: number, seconds: number): Points => [
  [0, 0],
  [0.0015, peak],
  [seconds * 0.3, peak * 0.3],
  [seconds, 0],
];

const NOTES = [196, 220, 246.9, 293.7, 329.6, 392, 440, 493.9];

/** A slow rush from one side of the head to the other, that wakes faint bells on its way. */
function signal(out: Outputs, seconds: number): void {
  const [rise, end] = [seconds * 0.45, seconds + 0.6];
  noise(out, {
    at: 0,
    loudness: [
      [0, 0],
      [rise, 0.2],
      [seconds, 0.07],
      [end, 0],
    ],
    filter: {
      type: 'bandpass',
      q: 1.6,
      pitch: [
        [0, 220],
        [rise, 950],
        [end, 260],
      ],
    },
    pan: [
      [0, -0.6],
      [end, 0.6],
    ],
    hall: 0.9,
    near: 0.55,
  });
  tone(
    out,
    'sine',
    [
      [0, 82],
      [rise, 110],
      [end, 82],
    ],
    {
      at: 0,
      loudness: [
        [0, 0],
        [rise, 0.09],
        [end, 0],
      ],
      hall: 0.5,
    },
  );
  for (let i = 0; i < 7; i++) {
    const at = seconds * (0.12 + (0.85 * i) / 6);
    const note = NOTES[Math.floor(Math.random() * NOTES.length)]! * 2;
    tone(out, 'sine', [[0, note]], {
      at,
      loudness: [
        [0, 0],
        [0.02, 0.035],
        [0.7, 0],
      ],
      pan: [[0, -0.6 + (1.2 * i) / 6]],
      hall: 1,
      near: 0.15,
    });
  }
}

/** A thick board: many low modes that do not form a note, each gone before it can ring. */
const BOARD = [
  [118, 0.3, 0.05],
  [203, 0.34, 0.04],
  [337, 0.26, 0.03],
  [521, 0.17, 0.022],
  [794, 0.1, 0.016],
  [1240, 0.06, 0.011],
] as const;

/** Light knocks come a little late, since a die never tumbles evenly. Hard ones have to fit the picture. */
const LIGHT = 0.4;
const UNEVEN_SECONDS = 0.015;

const around = (value: number, spread: number) => value * (1 + (Math.random() * 2 - 1) * spread);

/** Another edge of the die meets another spot of the table each time, so no two knocks are the same. */
function knock(out: Outputs, { seconds, force }: Knock): void {
  const at = force < LIGHT ? seconds + Math.random() * UNEVEN_SECONDS : seconds;
  const pan: Points = [[0, (Math.random() - 0.5) * 0.3]];
  for (const [pitch, loudness, ringing] of BOARD) {
    tone(out, 'sine', [[0, around(pitch, 0.09)]], {
      at,
      loudness: hit(around(loudness, 0.35) * force, around(ringing, 0.2)),
      pan,
    });
  }
  noise(out, {
    at,
    loudness: hit(0.5 * force, 0.018),
    filter: { type: 'lowpass', pitch: [[0, around(850, 0.2)]] },
    pan,
  });
  noise(out, {
    at,
    loudness: hit(0.22 * force, 0.005),
    filter: { type: 'bandpass', q: 0.9, pitch: [[0, around(2300, 0.15)]] },
    pan,
  });
}

/** The key goes down, meets the board, and comes up. */
function key(out: Outputs, at: number, weight: number): void {
  const bend = 0.9 + Math.random() * 0.2;
  noise(out, {
    at,
    loudness: hit(0.12 * weight, 0.01),
    filter: { type: 'highpass', pitch: [[0, 2600 * bend]] },
  });
  noise(out, {
    at: at + 0.002,
    loudness: hit(0.4 * weight, 0.045),
    filter: { type: 'bandpass', q: 3, pitch: [[0, 480 * bend]] },
  });
  noise(out, {
    at: at + 0.07,
    loudness: hit(0.045, 0.008),
    filter: { type: 'highpass', pitch: [[0, 3400 * bend]] },
  });
}

/** A single key, or a whole command that ends with a firm Enter. */
function typing(out: Outputs, strokes: number): void {
  if (strokes === 1) return key(out, 0, 1);
  let at = 0;
  for (let stroke = 0; stroke < strokes; stroke++) {
    key(out, at, 0.8);
    at += 0.045 + Math.random() * 0.04;
  }
  key(out, at + 0.05, 1.3);
}

const STEEL = [2730, 4180, 5890, 7650] as const;

/** One swift stroke: the air, a thin ring of steel, and the cloth that parts in one go. */
function cut(out: Outputs): void {
  const pan: Points = [
    [0, -0.4],
    [0.2, 0.4],
  ];
  noise(out, {
    at: 0,
    loudness: [
      [0, 0],
      [0.05, 0.12],
      [0.085, 0.42],
      [0.12, 0.1],
      [0.2, 0],
    ],
    filter: {
      type: 'bandpass',
      q: 1.3,
      pitch: [
        [0, 700],
        [0.085, 4200],
        [0.2, 2400],
      ],
    },
    pan,
    hall: 0.12,
  });
  noise(out, {
    at: 0.075,
    loudness: [
      [0, 0],
      [0.006, 0.2],
      [0.05, 0.09],
      [0.15, 0],
    ],
    filter: {
      type: 'highpass',
      pitch: [
        [0, 2600],
        [0.15, 5200],
      ],
    },
    pan,
  });
  STEEL.forEach((pitch, index) =>
    tone(out, 'sine', [[0, pitch]], {
      at: 0.07,
      loudness: [
        [0, 0],
        [0.004, 0.022 / (1 + index * 0.5)],
        [0.08, 0.009 / (1 + index * 0.5)],
        [0.42 - index * 0.07, 0],
      ],
      hall: 0.5,
    }),
  );
}

/** A finger on the grille, heard through the speakers of a large room. */
function tapMicrophone(out: Outputs, at: number, force: number): void {
  tone(
    out,
    'sine',
    [
      [0, 150],
      [0.05, 78],
      [0.2, 58],
    ],
    {
      at,
      loudness: [
        [0, 0],
        [0.004, 0.42 * force],
        [0.07, 0.2 * force],
        [0.24, 0],
      ],
      hall: 0.4,
    },
  );
  noise(out, {
    at,
    loudness: hit(0.4 * force, 0.05),
    filter: {
      type: 'lowpass',
      pitch: [
        [0, 1100],
        [0.05, 300],
      ],
    },
    hall: 0.5,
  });
}

export function playEffect(out: Outputs, effect: Effect): void {
  switch (effect.kind) {
    case 'signal':
      return signal(out, effect.seconds);
    case 'knocks':
      return effect.knocks.forEach((each) => knock(out, each));
    case 'typing':
      return typing(out, effect.strokes);
    case 'cut':
      return cut(out);
    case 'taps':
      return effect.at.forEach((at, index) => tapMicrophone(out, at, index === 0 ? 1 : 0.8));
  }
}
