import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const outputDir = path.join(root, "public", "assets", "audio", "generated");
const sampleRate = 44_100;

fs.mkdirSync(outputDir, { recursive: true });

function rng(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function createBuffer(seconds) {
  return new Float32Array(Math.max(1, Math.ceil(seconds * sampleRate)));
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function envelope(pos, attack = 0.04, release = 0.72) {
  const a = attack <= 0 ? 1 : clamp(pos / attack, 0, 1);
  const r = Math.pow(1 - clamp(pos, 0, 1), release);
  return a * r;
}

function waveform(type, phase) {
  const cycle = phase / (Math.PI * 2);
  const p = cycle - Math.floor(cycle);
  switch (type) {
    case "triangle":
      return 1 - 4 * Math.abs(Math.round(p - 0.25) - (p - 0.25));
    case "square":
      return Math.sin(phase) >= 0 ? 1 : -1;
    case "saw":
      return p * 2 - 1;
    default:
      return Math.sin(phase);
  }
}

function addTone(buffer, options) {
  const { start = 0, duration, from, to = from, gain = 0.25, type = "sine", attack = 0.04, release = 1.2 } = options;
  const startIndex = Math.floor(start * sampleRate);
  const length = Math.floor(duration * sampleRate);
  let phase = 0;

  for (let i = 0; i < length && startIndex + i < buffer.length; i++) {
    const pos = i / Math.max(1, length - 1);
    const freq = from + (to - from) * pos;
    phase += (Math.PI * 2 * freq) / sampleRate;
    buffer[startIndex + i] += waveform(type, phase) * gain * envelope(pos, attack, release);
  }
}

function addNoise(buffer, random, options) {
  const { start = 0, duration, gain = 0.15, attack = 0.02, release = 1.6, color = 0.35 } = options;
  const startIndex = Math.floor(start * sampleRate);
  const length = Math.floor(duration * sampleRate);
  let previous = 0;

  for (let i = 0; i < length && startIndex + i < buffer.length; i++) {
    const pos = i / Math.max(1, length - 1);
    const white = random() * 2 - 1;
    previous = previous * color + white * (1 - color);
    buffer[startIndex + i] += previous * gain * envelope(pos, attack, release);
  }
}

function addClick(buffer, start, gain, random) {
  addNoise(buffer, random, { start, duration: 0.018, gain, attack: 0.01, release: 3.2, color: 0.1 });
}

function normalize(buffer, target = 0.92) {
  let peak = 0;
  for (const sample of buffer) peak = Math.max(peak, Math.abs(sample));
  const scale = peak > target ? target / peak : 1;
  for (let i = 0; i < buffer.length; i++) {
    buffer[i] = Math.tanh(buffer[i] * scale * 1.25) / Math.tanh(1.25);
  }
}

function writeWav(name, buffer) {
  normalize(buffer);
  const bytesPerSample = 2;
  const dataSize = buffer.length * bytesPerSample;
  const wav = Buffer.alloc(44 + dataSize);

  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + dataSize, 4);
  wav.write("WAVE", 8);
  wav.write("fmt ", 12);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * bytesPerSample, 28);
  wav.writeUInt16LE(bytesPerSample, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < buffer.length; i++) {
    wav.writeInt16LE(Math.round(clamp(buffer[i], -1, 1) * 32_767), 44 + i * bytesPerSample);
  }

  fs.writeFileSync(path.join(outputDir, name), wav);
}

function variantName(id, index, count) {
  return count === 1 ? `${id}.wav` : `${id}-${String(index + 1).padStart(2, "0")}.wav`;
}

function addInkDroplet(buffer, random, start, pitch, gain = 0.07) {
  addClick(buffer, start, gain * 0.75, random);
  addTone(buffer, {
    start: start + 0.004,
    duration: 0.12,
    from: pitch,
    to: pitch * 0.56,
    gain,
    type: "sine",
    attack: 0.015,
    release: 2.8,
  });
}

function addBladeSlice(buffer, random, start, high, low, gain = 0.16) {
  addClick(buffer, start, gain * 0.46, random);
  addNoise(buffer, random, { start, duration: 0.14, gain: gain * 0.75, attack: 0.035, release: 1.6, color: 0.82 });
  addTone(buffer, {
    start,
    duration: 0.19,
    from: high,
    to: low,
    gain,
    type: "triangle",
    attack: 0.035,
    release: 1.9,
  });
  addTone(buffer, {
    start: start + 0.024,
    duration: 0.13,
    from: high * 1.52,
    to: low * 1.12,
    gain: gain * 0.32,
    type: "sine",
    attack: 0.018,
    release: 2.6,
  });
}

function addMetalResonance(buffer, random, start, base, gain = 0.18) {
  addClick(buffer, start, gain * 1.35, random);
  addTone(buffer, {
    start,
    duration: 0.52,
    from: base,
    to: base * 0.78,
    gain,
    type: "sine",
    attack: 0.012,
    release: 2.2,
  });
  addTone(buffer, {
    start: start + 0.018,
    duration: 0.5,
    from: base * 2.08,
    to: base * 1.82,
    gain: gain * 0.58,
    type: "triangle",
    attack: 0.018,
    release: 2.7,
  });
  addTone(buffer, {
    start: start + 0.05,
    duration: 0.42,
    from: base * 4.2,
    to: base * 3.72,
    gain: gain * 0.28,
    type: "square",
    attack: 0.016,
    release: 3.1,
  });
}

function addVoiceCry(buffer, random, options) {
  const {
    start = 0,
    duration,
    from,
    to,
    gain = 0.18,
    formants = [620, 1180, 2200],
    breath = 0.08,
    attack = 0.08,
    release = 1.55,
    strain = 0.45,
  } = options;
  const startIndex = Math.floor(start * sampleRate);
  const length = Math.floor(duration * sampleRate);
  let voicePhase = random() * Math.PI * 2;
  let breathMemory = 0;
  const formantPhases = formants.map(() => random() * Math.PI * 2);

  for (let i = 0; i < length && startIndex + i < buffer.length; i++) {
    const pos = i / Math.max(1, length - 1);
    const bend = Math.pow(pos, 0.82);
    const vibrato = Math.sin(pos * Math.PI * 18 + random() * 0.04) * from * 0.018 * strain;
    const pitch = Math.max(42, from + (to - from) * bend + vibrato);
    const env = envelope(pos, attack, release);
    voicePhase += (Math.PI * 2 * pitch) / sampleRate;

    const glottal =
      Math.sin(voicePhase) * 0.62 +
      waveform("saw", voicePhase) * 0.24 +
      Math.sin(voicePhase * 2.01) * 0.11 +
      Math.sin(voicePhase * 3.02) * 0.04;

    let formantMix = 0;
    for (let j = 0; j < formants.length; j++) {
      const wobble = 1 + Math.sin(pos * Math.PI * (j + 1.4)) * 0.025 * strain;
      formantPhases[j] += (Math.PI * 2 * formants[j] * wobble) / sampleRate;
      formantMix += Math.sin(formantPhases[j]) * (0.22 / (j + 1));
    }

    const white = random() * 2 - 1;
    breathMemory = breathMemory * 0.72 + white * 0.28;
    const breathMix = breathMemory * breath * (0.7 + pos * 0.5);
    buffer[startIndex + i] += (glottal * 0.74 + formantMix + breathMix) * gain * env;
  }
}

function makePlayerHurtCry(random, i, profile) {
  const buffer = createBuffer(profile.hurtBufferDuration);
  addVoiceCry(buffer, random, {
    start: 0.012,
    duration: profile.hurtDuration + random() * 0.04,
    from: profile.hurtFrom + i * profile.hurtVariantStep,
    to: profile.hurtTo + i * profile.hurtToStep,
    gain: profile.hurtGain,
    formants: profile.formants.map((value, index) => value + i * profile.formantSteps[index]),
    breath: profile.hurtBreath,
    attack: profile.hurtAttack,
    release: profile.hurtRelease,
    strain: profile.strain,
  });
  addNoise(buffer, random, {
    start: profile.hurtNoiseStart,
    duration: profile.hurtNoiseDuration,
    gain: profile.hurtNoiseGain,
    attack: 0.04,
    release: 2.4,
    color: 0.72,
  });
  return buffer;
}

function makePlayerDeathCry(random, i, profile) {
  const buffer = createBuffer(profile.deathBufferDuration);
  addVoiceCry(buffer, random, {
    start: 0.04,
    duration: profile.deathDuration + i * profile.deathDurationStep,
    from: profile.deathFrom + i * profile.deathVariantStep,
    to: profile.deathTo - i * profile.deathToStep,
    gain: profile.deathGain,
    formants: profile.formants.map((value, index) => value + i * profile.formantSteps[index] * 1.2),
    breath: profile.deathBreath,
    attack: profile.deathAttack,
    release: profile.deathRelease,
    strain: profile.strain,
  });
  addNoise(buffer, random, {
    start: profile.deathNoiseStart,
    duration: profile.deathNoiseDuration,
    gain: profile.deathNoiseGain,
    attack: 0.06,
    release: 1.9,
    color: 0.74,
  });
  addTone(buffer, {
    start: profile.deathToneStart,
    duration: profile.deathToneDuration,
    from: profile.deathToneFrom,
    to: profile.deathToneTo,
    gain: profile.deathToneGain,
    type: "sine",
    attack: 0.05,
    release: 1.6,
  });
  return buffer;
}

const PlayerVoiceProfiles = {
  default: {
    formants: [700, 1280, 2360],
    formantSteps: [38, 50, 80],
    strain: 0.52,
    hurtBufferDuration: 0.42,
    hurtDuration: 0.26,
    hurtFrom: 330,
    hurtTo: 188,
    hurtVariantStep: 18,
    hurtToStep: 8,
    hurtGain: 0.18,
    hurtBreath: 0.1,
    hurtAttack: 0.035,
    hurtRelease: 1.7,
    hurtNoiseStart: 0.12,
    hurtNoiseDuration: 0.16,
    hurtNoiseGain: 0.045,
    deathBufferDuration: 0.92,
    deathDuration: 0.58,
    deathDurationStep: 0.06,
    deathFrom: 285,
    deathTo: 112,
    deathVariantStep: 22,
    deathToStep: 8,
    deathGain: 0.23,
    deathBreath: 0.14,
    deathAttack: 0.08,
    deathRelease: 1.42,
    deathNoiseStart: 0.48,
    deathNoiseDuration: 0.34,
    deathNoiseGain: 0.07,
    deathToneStart: 0.34,
    deathToneDuration: 0.42,
    deathToneFrom: 120,
    deathToneTo: 58,
    deathToneGain: 0.08,
  },
  female: {
    formants: [820, 1500, 2700],
    formantSteps: [44, 58, 92],
    strain: 0.46,
    hurtBufferDuration: 0.38,
    hurtDuration: 0.23,
    hurtFrom: 420,
    hurtTo: 246,
    hurtVariantStep: 22,
    hurtToStep: 10,
    hurtGain: 0.16,
    hurtBreath: 0.085,
    hurtAttack: 0.03,
    hurtRelease: 1.82,
    hurtNoiseStart: 0.11,
    hurtNoiseDuration: 0.13,
    hurtNoiseGain: 0.035,
    deathBufferDuration: 0.84,
    deathDuration: 0.52,
    deathDurationStep: 0.05,
    deathFrom: 380,
    deathTo: 158,
    deathVariantStep: 20,
    deathToStep: 7,
    deathGain: 0.2,
    deathBreath: 0.13,
    deathAttack: 0.075,
    deathRelease: 1.48,
    deathNoiseStart: 0.43,
    deathNoiseDuration: 0.3,
    deathNoiseGain: 0.055,
    deathToneStart: 0.3,
    deathToneDuration: 0.36,
    deathToneFrom: 150,
    deathToneTo: 76,
    deathToneGain: 0.055,
  },
  monk: {
    formants: [540, 980, 1900],
    formantSteps: [30, 40, 65],
    strain: 0.68,
    hurtBufferDuration: 0.48,
    hurtDuration: 0.32,
    hurtFrom: 255,
    hurtTo: 132,
    hurtVariantStep: 12,
    hurtToStep: 5,
    hurtGain: 0.22,
    hurtBreath: 0.13,
    hurtAttack: 0.045,
    hurtRelease: 1.55,
    hurtNoiseStart: 0.15,
    hurtNoiseDuration: 0.2,
    hurtNoiseGain: 0.055,
    deathBufferDuration: 1.02,
    deathDuration: 0.68,
    deathDurationStep: 0.07,
    deathFrom: 230,
    deathTo: 78,
    deathVariantStep: 16,
    deathToStep: 6,
    deathGain: 0.27,
    deathBreath: 0.17,
    deathAttack: 0.09,
    deathRelease: 1.32,
    deathNoiseStart: 0.52,
    deathNoiseDuration: 0.38,
    deathNoiseGain: 0.085,
    deathToneStart: 0.36,
    deathToneDuration: 0.48,
    deathToneFrom: 96,
    deathToneTo: 42,
    deathToneGain: 0.1,
  },
  nun: {
    formants: [760, 1360, 2460],
    formantSteps: [38, 48, 78],
    strain: 0.42,
    hurtBufferDuration: 0.4,
    hurtDuration: 0.25,
    hurtFrom: 365,
    hurtTo: 210,
    hurtVariantStep: 18,
    hurtToStep: 8,
    hurtGain: 0.15,
    hurtBreath: 0.09,
    hurtAttack: 0.04,
    hurtRelease: 1.9,
    hurtNoiseStart: 0.13,
    hurtNoiseDuration: 0.15,
    hurtNoiseGain: 0.036,
    deathBufferDuration: 0.88,
    deathDuration: 0.56,
    deathDurationStep: 0.05,
    deathFrom: 330,
    deathTo: 130,
    deathVariantStep: 18,
    deathToStep: 7,
    deathGain: 0.19,
    deathBreath: 0.15,
    deathAttack: 0.09,
    deathRelease: 1.58,
    deathNoiseStart: 0.45,
    deathNoiseDuration: 0.32,
    deathNoiseGain: 0.06,
    deathToneStart: 0.32,
    deathToneDuration: 0.39,
    deathToneFrom: 136,
    deathToneTo: 66,
    deathToneGain: 0.06,
  },
};

const recipes = {
  "whoosh-light": {
    count: 4,
    make(random, i) {
      const buffer = createBuffer(0.24);
      const offset = (random() - 0.5) * 60;
      addNoise(buffer, random, { duration: 0.18, gain: 0.2, attack: 0.12, release: 1.8, color: 0.68 });
      addTone(buffer, {
        duration: 0.2,
        from: 920 + offset + i * 18,
        to: 220 + offset * 0.2,
        gain: 0.18,
        type: "triangle",
        attack: 0.1,
        release: 1.9,
      });
      return buffer;
    },
  },
  "whoosh-heavy": {
    count: 4,
    make(random, i) {
      const buffer = createBuffer(0.34);
      const offset = (random() - 0.5) * 35;
      addNoise(buffer, random, { duration: 0.29, gain: 0.28, attack: 0.1, release: 1.35, color: 0.74 });
      addTone(buffer, {
        duration: 0.31,
        from: 540 + offset - i * 8,
        to: 82 + offset * 0.2,
        gain: 0.24,
        type: "sine",
        attack: 0.08,
        release: 1.35,
      });
      return buffer;
    },
  },
  "impact-flesh": {
    count: 4,
    make(random) {
      const buffer = createBuffer(0.2);
      addClick(buffer, 0, 0.2, random);
      addTone(buffer, { duration: 0.15, from: 118 + random() * 20, to: 48, gain: 0.35, attack: 0.01, release: 2.2 });
      addNoise(buffer, random, { start: 0.012, duration: 0.075, gain: 0.2, attack: 0.01, release: 2.5, color: 0.55 });
      return buffer;
    },
  },
  "impact-guard": {
    count: 3,
    make(random, i) {
      const buffer = createBuffer(0.34);
      addClick(buffer, 0, 0.24, random);
      addTone(buffer, { duration: 0.25, from: 360 + i * 35, to: 330, gain: 0.2, type: "triangle", release: 2.6 });
      addTone(buffer, { duration: 0.28, from: 760 + i * 44, to: 700, gain: 0.15, type: "sine", release: 2.9 });
      addTone(buffer, { duration: 0.2, from: 1180 + i * 52, to: 1100, gain: 0.07, type: "square", release: 3.2 });
      return buffer;
    },
  },
  "impact-parry": {
    count: 3,
    make(random, i) {
      const buffer = createBuffer(0.36);
      addClick(buffer, 0, 0.26, random);
      addTone(buffer, {
        duration: 0.28,
        from: 820 + i * 90,
        to: 900 + i * 70,
        gain: 0.2,
        type: "triangle",
        release: 2.4,
      });
      addTone(buffer, {
        duration: 0.24,
        from: 1360 + i * 110,
        to: 1510 + i * 90,
        gain: 0.15,
        type: "sine",
        release: 2.6,
      });
      addTone(buffer, { start: 0.04, duration: 0.26, from: 1980, to: 1760, gain: 0.09, type: "sine", release: 3 });
      addNoise(buffer, random, { start: 0.006, duration: 0.06, gain: 0.09, color: 0.25 });
      return buffer;
    },
  },
  dash: {
    count: 3,
    make(random, i) {
      const buffer = createBuffer(0.24);
      addNoise(buffer, random, { duration: 0.2, gain: 0.24, attack: 0.08, release: 1.7, color: 0.62 });
      addTone(buffer, {
        duration: 0.18,
        from: 1180 + i * 70,
        to: 360,
        gain: 0.16,
        type: "sine",
        attack: 0.08,
        release: 1.8,
      });
      addTone(buffer, {
        start: 0.015,
        duration: 0.08,
        from: 190,
        to: 140,
        gain: 0.08,
        type: "sine",
        attack: 0.04,
        release: 2,
      });
      return buffer;
    },
  },
  "qi-burst": {
    count: 4,
    make(random, i) {
      const buffer = createBuffer(0.78);
      addTone(buffer, {
        duration: 0.66,
        from: 56 + i * 3,
        to: 42,
        gain: 0.38,
        type: "sine",
        attack: 0.05,
        release: 1.4,
      });
      addTone(buffer, {
        start: 0.04,
        duration: 0.46,
        from: 92,
        to: 75,
        gain: 0.24,
        type: "triangle",
        attack: 0.08,
        release: 1.5,
      });
      addNoise(buffer, random, { start: 0.025, duration: 0.26, gain: 0.25, attack: 0.03, release: 1.9, color: 0.48 });
      addTone(buffer, {
        start: 0.12,
        duration: 0.36,
        from: 310 + i * 30,
        to: 180,
        gain: 0.12,
        type: "triangle",
        release: 2.4,
      });
      addTone(buffer, {
        start: 0.24,
        duration: 0.4,
        from: 620 + i * 30,
        to: 520,
        gain: 0.08,
        type: "sine",
        release: 2.9,
      });
      return buffer;
    },
  },
  "poise-break": {
    count: 3,
    make(random, i) {
      const buffer = createBuffer(0.5);
      addClick(buffer, 0, 0.3, random);
      addNoise(buffer, random, { duration: 0.2, gain: 0.24, attack: 0.01, release: 1.7, color: 0.4 });
      addTone(buffer, {
        duration: 0.42,
        from: 185 - i * 12,
        to: 68,
        gain: 0.32,
        type: "saw",
        attack: 0.02,
        release: 1.8,
      });
      addTone(buffer, { start: 0.1, duration: 0.32, from: 95, to: 58, gain: 0.18, type: "sine", release: 2 });
      return buffer;
    },
  },
  "enemy-death": {
    count: 3,
    make(random, i) {
      const buffer = createBuffer(0.62);
      addTone(buffer, {
        duration: 0.46,
        from: 290 - i * 20,
        to: 98,
        gain: 0.24,
        type: "saw",
        attack: 0.03,
        release: 1.5,
      });
      addTone(buffer, { start: 0.08, duration: 0.44, from: 150, to: 58, gain: 0.2, type: "sine", release: 1.7 });
      addNoise(buffer, random, { start: 0.05, duration: 0.28, gain: 0.14, attack: 0.03, release: 2.2, color: 0.58 });
      return buffer;
    },
  },
  "player-hurt": {
    count: 3,
    make(random, i) {
      const buffer = createBuffer(0.34);
      addTone(buffer, {
        duration: 0.26,
        from: 210 - i * 12,
        to: 124,
        gain: 0.26,
        type: "saw",
        attack: 0.02,
        release: 1.8,
      });
      addTone(buffer, { start: 0.02, duration: 0.16, from: 82, to: 54, gain: 0.2, type: "sine", release: 2 });
      addNoise(buffer, random, { start: 0.02, duration: 0.1, gain: 0.11, color: 0.5 });
      return buffer;
    },
  },
  "enemy-death-cry": {
    count: 4,
    make(random, i) {
      const buffer = createBuffer(0.76);
      addVoiceCry(buffer, random, {
        start: 0.018 + random() * 0.018,
        duration: 0.5 + random() * 0.08,
        from: 250 - i * 24 + random() * 18,
        to: 84 - i * 5,
        gain: 0.26,
        formants: [500 + i * 35, 960 + i * 42, 1820 + i * 70],
        breath: 0.16,
        attack: 0.055,
        release: 1.35,
        strain: 0.72,
      });
      addNoise(buffer, random, { start: 0.32, duration: 0.3, gain: 0.07, attack: 0.08, release: 2.1, color: 0.66 });
      addTone(buffer, {
        start: 0.18,
        duration: 0.36,
        from: 92 - i * 5,
        to: 48,
        gain: 0.08,
        type: "sine",
        attack: 0.03,
        release: 1.8,
      });
      return buffer;
    },
  },
  "player-hurt-cry-default": {
    count: 3,
    make(random, i) {
      return makePlayerHurtCry(random, i, PlayerVoiceProfiles.default);
    },
  },
  "player-hurt-cry-female": {
    count: 3,
    make(random, i) {
      return makePlayerHurtCry(random, i, PlayerVoiceProfiles.female);
    },
  },
  "player-hurt-cry-monk": {
    count: 3,
    make(random, i) {
      return makePlayerHurtCry(random, i, PlayerVoiceProfiles.monk);
    },
  },
  "player-hurt-cry-nun": {
    count: 3,
    make(random, i) {
      return makePlayerHurtCry(random, i, PlayerVoiceProfiles.nun);
    },
  },
  "player-death-cry-default": {
    count: 2,
    make(random, i) {
      return makePlayerDeathCry(random, i, PlayerVoiceProfiles.default);
    },
  },
  "player-death-cry-female": {
    count: 2,
    make(random, i) {
      return makePlayerDeathCry(random, i, PlayerVoiceProfiles.female);
    },
  },
  "player-death-cry-monk": {
    count: 2,
    make(random, i) {
      return makePlayerDeathCry(random, i, PlayerVoiceProfiles.monk);
    },
  },
  "player-death-cry-nun": {
    count: 2,
    make(random, i) {
      return makePlayerDeathCry(random, i, PlayerVoiceProfiles.nun);
    },
  },
  "ink-drop": {
    count: 4,
    make(random, i) {
      const buffer = createBuffer(0.13);
      addTone(buffer, {
        duration: 0.11,
        from: 560 + i * 95 + random() * 30,
        to: 360 + i * 40,
        gain: 0.16,
        type: "sine",
        attack: 0.01,
        release: 2.5,
      });
      addClick(buffer, 0.005, 0.08, random);
      return buffer;
    },
  },
  counter: {
    count: 3,
    make(random, i) {
      const buffer = createBuffer(0.24);
      addTone(buffer, {
        duration: 0.15,
        from: 500 + i * 32,
        to: 540 + i * 32,
        gain: 0.16,
        type: "triangle",
        release: 2.8,
      });
      addTone(buffer, {
        start: 0.065,
        duration: 0.15,
        from: 760 + i * 42,
        to: 790 + i * 42,
        gain: 0.13,
        type: "sine",
        release: 3,
      });
      return buffer;
    },
  },
  "wave-start": {
    count: 2,
    make(random, i) {
      const buffer = createBuffer(0.72);
      addTone(buffer, { duration: 0.36, from: 240 + i * 22, to: 228, gain: 0.2, type: "triangle", release: 2.7 });
      addTone(buffer, {
        start: 0.16,
        duration: 0.45,
        from: 360 + i * 22,
        to: 342,
        gain: 0.19,
        type: "triangle",
        release: 2.8,
      });
      addNoise(buffer, random, { start: 0, duration: 0.06, gain: 0.08, color: 0.35 });
      return buffer;
    },
  },
  victory: {
    count: 1,
    make() {
      const buffer = createBuffer(0.95);
      [262, 330, 392, 523].forEach((freq, i) =>
        addTone(buffer, { start: i * 0.15, duration: 0.38, from: freq, gain: 0.15, type: "triangle", release: 2.7 }),
      );
      return buffer;
    },
  },
  defeat: {
    count: 1,
    make(random) {
      const buffer = createBuffer(1.05);
      addTone(buffer, { duration: 0.62, from: 220, to: 205, gain: 0.2, type: "saw", release: 2.2 });
      addTone(buffer, { start: 0.18, duration: 0.62, from: 165, to: 150, gain: 0.2, type: "saw", release: 2.4 });
      addTone(buffer, { start: 0.38, duration: 0.58, from: 110, to: 72, gain: 0.24, type: "sine", release: 1.8 });
      addNoise(buffer, random, { start: 0.04, duration: 0.22, gain: 0.08, color: 0.65 });
      return buffer;
    },
  },
  "weapon-switch": {
    count: 3,
    make(random, i) {
      const buffer = createBuffer(0.2);
      addNoise(buffer, random, { duration: 0.11, gain: 0.13, attack: 0.02, release: 2.5, color: 0.72 });
      addTone(buffer, {
        start: 0.015,
        duration: 0.16,
        from: 720 + i * 70,
        to: 620,
        gain: 0.1,
        type: "triangle",
        release: 3.1,
      });
      return buffer;
    },
  },
  "enemy-windup": {
    count: 3,
    make(random, i) {
      const buffer = createBuffer(0.28);
      addTone(buffer, {
        duration: 0.24,
        from: 210 + i * 22,
        to: 430 + i * 18,
        gain: 0.12,
        type: "triangle",
        attack: 0.12,
        release: 1.2,
      });
      addNoise(buffer, random, { start: 0.03, duration: 0.18, gain: 0.08, attack: 0.12, release: 1.5, color: 0.7 });
      return buffer;
    },
  },
  "ui-confirm": {
    count: 3,
    make(random, i) {
      const buffer = createBuffer(0.18);
      addTone(buffer, {
        duration: 0.11,
        from: 510 + i * 25,
        to: 540 + i * 25,
        gain: 0.12,
        type: "triangle",
        release: 2.6,
      });
      addTone(buffer, {
        start: 0.055,
        duration: 0.12,
        from: 760 + i * 32,
        to: 790 + i * 32,
        gain: 0.1,
        type: "sine",
        release: 2.8,
      });
      addClick(buffer, 0, 0.04, random);
      return buffer;
    },
  },
  "skill-ink-burst": {
    count: 4,
    make(random, i) {
      const buffer = createBuffer(0.98);
      addTone(buffer, {
        duration: 0.86,
        from: 54 + i * 2,
        to: 31,
        gain: 0.42,
        type: "sine",
        attack: 0.08,
        release: 1.35,
      });
      addTone(buffer, {
        start: 0.02,
        duration: 0.2,
        from: 170 + i * 8,
        to: 112,
        gain: 0.18,
        type: "triangle",
        attack: 0.16,
        release: 1.4,
      });
      addNoise(buffer, random, { start: 0.02, duration: 0.21, gain: 0.17, attack: 0.18, release: 1.6, color: 0.78 });
      addClick(buffer, 0.19, 0.34, random);
      addNoise(buffer, random, { start: 0.18, duration: 0.28, gain: 0.42, attack: 0.012, release: 1.28, color: 0.34 });
      addTone(buffer, {
        start: 0.18,
        duration: 0.34,
        from: 92 + i * 3,
        to: 46,
        gain: 0.32,
        type: "sine",
        attack: 0.008,
        release: 1.45,
      });
      addTone(buffer, {
        start: 0.23,
        duration: 0.52,
        from: 330 + i * 28,
        to: 138,
        gain: 0.14,
        type: "triangle",
        release: 2.25,
      });
      addTone(buffer, {
        start: 0.44,
        duration: 0.36,
        from: 780 + i * 40,
        to: 420,
        gain: 0.06,
        type: "sine",
        release: 3,
      });
      addInkDroplet(buffer, random, 0.53 + random() * 0.02, 680 + i * 36, 0.06);
      addInkDroplet(buffer, random, 0.66 + random() * 0.03, 520 + i * 24, 0.05);
      return buffer;
    },
  },
  "skill-shadow-step": {
    count: 4,
    make(random, i) {
      const buffer = createBuffer(0.48);
      addNoise(buffer, random, { duration: 0.21, gain: 0.22, attack: 0.12, release: 1.7, color: 0.86 });
      addTone(buffer, {
        duration: 0.2,
        from: 1820 + i * 90,
        to: 560,
        gain: 0.15,
        type: "sine",
        attack: 0.09,
        release: 2.05,
      });
      addClick(buffer, 0.11, 0.12, random);
      addNoise(buffer, random, { start: 0.11, duration: 0.11, gain: 0.2, attack: 0.01, release: 2.4, color: 0.46 });
      addTone(buffer, {
        start: 0.105,
        duration: 0.12,
        from: 98,
        to: 58,
        gain: 0.14,
        type: "sine",
        attack: 0.012,
        release: 2.2,
      });
      addTone(buffer, {
        start: 0.17,
        duration: 0.25,
        from: 720 + i * 42,
        to: 1180 + i * 35,
        gain: 0.08,
        type: "triangle",
        attack: 0.03,
        release: 2.9,
      });
      addTone(buffer, {
        start: 0.26,
        duration: 0.16,
        from: 1450 + i * 70,
        to: 1080,
        gain: 0.045,
        type: "sine",
        attack: 0.025,
        release: 3.1,
      });
      return buffer;
    },
  },
  "skill-ink-rain": {
    count: 4,
    make(random, i) {
      const buffer = createBuffer(0.94);
      addNoise(buffer, random, { duration: 0.86, gain: 0.1, attack: 0.18, release: 1.45, color: 0.82 });
      for (let n = 0; n < 11; n++) {
        const start = 0.045 + n * 0.07 + random() * 0.026;
        const pitch = 1420 + i * 50 - n * 44 + random() * 80;
        addInkDroplet(buffer, random, start, pitch, 0.055 + (n % 3) * 0.012);
        if (n % 3 === 1) {
          addTone(buffer, {
            start: start + 0.018,
            duration: 0.09,
            from: pitch * 1.72,
            to: pitch * 1.12,
            gain: 0.025,
            type: "sine",
            attack: 0.01,
            release: 3,
          });
        }
      }
      addTone(buffer, {
        start: 0.12,
        duration: 0.62,
        from: 210,
        to: 150,
        gain: 0.08,
        type: "sine",
        attack: 0.2,
        release: 1.7,
      });
      return buffer;
    },
  },
  "skill-iron-wall": {
    count: 3,
    make(random, i) {
      const buffer = createBuffer(0.82);
      addMetalResonance(buffer, random, 0, 190 - i * 10, 0.3);
      addTone(buffer, {
        duration: 0.74,
        from: 62,
        to: 48,
        gain: 0.3,
        type: "sine",
        attack: 0.025,
        release: 1.4,
      });
      addTone(buffer, {
        start: 0.1,
        duration: 0.54,
        from: 360 + i * 24,
        to: 280,
        gain: 0.18,
        type: "triangle",
        release: 2.8,
      });
      addTone(buffer, {
        start: 0.22,
        duration: 0.42,
        from: 890 + i * 46,
        to: 720,
        gain: 0.075,
        type: "square",
        attack: 0.025,
        release: 3.2,
      });
      addNoise(buffer, random, { start: 0.015, duration: 0.18, gain: 0.16, attack: 0.01, release: 1.9, color: 0.28 });
      addNoise(buffer, random, { start: 0.28, duration: 0.34, gain: 0.07, attack: 0.06, release: 2.1, color: 0.7 });
      return buffer;
    },
  },
  "skill-blade-storm": {
    count: 4,
    make(random, i) {
      const buffer = createBuffer(0.96);
      addNoise(buffer, random, { duration: 0.9, gain: 0.22, attack: 0.12, release: 1.08, color: 0.86 });
      addTone(buffer, { duration: 0.86, from: 128, to: 74, gain: 0.2, type: "sine", attack: 0.08, release: 1.35 });
      for (let n = 0; n < 7; n++) {
        const start = n * 0.105 + random() * 0.015;
        addBladeSlice(buffer, random, start, 920 + i * 38 + n * 76, 210 + n * 22, 0.13 + (n % 2) * 0.035);
      }
      addTone(buffer, {
        start: 0.68,
        duration: 0.2,
        from: 1600 + i * 80,
        to: 520,
        gain: 0.09,
        type: "sine",
        attack: 0.025,
        release: 2.4,
      });
      return buffer;
    },
  },
  "skill-phantom-blade": {
    count: 4,
    make(random, i) {
      const buffer = createBuffer(0.82);
      addNoise(buffer, random, { start: 0.02, duration: 0.62, gain: 0.08, attack: 0.18, release: 2.4, color: 0.9 });
      addTone(buffer, {
        duration: 0.46,
        from: 620 + i * 42,
        to: 1120 + i * 36,
        gain: 0.09,
        type: "sine",
        attack: 0.18,
        release: 2.6,
      });
      [0.08, 0.25, 0.43].forEach((start, n) => {
        addBladeSlice(buffer, random, start + random() * 0.012, 1150 + i * 70 + n * 180, 560 + n * 70, 0.08);
        addTone(buffer, {
          start: start + 0.055,
          duration: 0.22,
          from: 1520 + i * 90 + n * 120,
          to: 980 + n * 80,
          gain: 0.045,
          type: "sine",
          attack: 0.025,
          release: 3.2,
        });
      });
      addTone(buffer, {
        start: 0.58,
        duration: 0.2,
        from: 1680 + i * 80,
        to: 760,
        gain: 0.04,
        type: "triangle",
        attack: 0.05,
        release: 3,
      });
      return buffer;
    },
  },
};

const manifest = {};

for (const [id, recipe] of Object.entries(recipes)) {
  manifest[id] = [];
  for (let i = 0; i < recipe.count; i++) {
    const name = variantName(id, i, recipe.count);
    const random = rng((id.length + 1) * 1009 + i * 9173);
    writeWav(name, recipe.make(random, i));
    manifest[id].push(`/${path.posix.join("assets", "audio", "generated", name)}`);
  }
}

fs.writeFileSync(
  path.join(outputDir, "manifest.json"),
  JSON.stringify({ sampleRate, source: "scripts/generate-audio-assets.mjs", sounds: manifest }, null, 2) + "\n",
);

console.log(`Generated ${Object.values(manifest).flat().length} audio files in ${outputDir}`);
