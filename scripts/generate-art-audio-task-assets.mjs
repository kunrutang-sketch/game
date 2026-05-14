import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const vfxDir = path.join(root, "public", "assets", "vfx");
const integrationDir = path.join(root, "public", "assets", "ui", "integration");
const recapDir = path.join(root, "public", "assets", "ui", "recap");
const audioDir = path.join(root, "public", "assets", "audio", "generated");
const sampleRate = 44_100;

for (const dir of [vfxDir, integrationDir, recapDir, audioDir]) fs.mkdirSync(dir, { recursive: true });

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

const random = rng(917_231);

function svg(width, height, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;
}

async function writePng(filePath, width, height, body) {
  await sharp(Buffer.from(svg(width, height, body)))
    .png()
    .toFile(filePath);
}

function inkSpecks(width, height, count, color = "#11100e", opacity = 0.2, offsetX = 0, offsetY = 0) {
  let body = "";
  for (let i = 0; i < count; i++) {
    const x = Math.round((offsetX + random() * width) * 10) / 10;
    const y = Math.round((offsetY + random() * height) * 10) / 10;
    const r = Math.round((0.7 + random() * 2.8) * 10) / 10;
    body += `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${opacity * (0.35 + random() * 0.65)}"/>`;
  }
  return body;
}

function ringFrame(x, color, scale, opacity) {
  const center = x + 32;
  return `
    <g transform="translate(${center} 32) scale(${scale}) translate(${-center} -32)" opacity="${opacity}">
      <circle cx="${center}" cy="32" r="15" fill="none" stroke="${color}" stroke-width="3.5" stroke-linecap="round"/>
      <circle cx="${center - 6}" cy="31" r="1.7" fill="${color}" opacity="0.28"/>
      <circle cx="${center + 10}" cy="36" r="1.2" fill="${color}" opacity="0.22"/>
      <path d="M ${center - 16} 34 C ${center - 10} 20, ${center + 8} 18, ${center + 18} 31" fill="none" stroke="#f8efdc" stroke-width="1.2" stroke-linecap="round" opacity="0.28"/>
      ${inkSpecks(64, 64, 26, color, 0.09, x)}
    </g>`;
}

function attackArcFrame(x, color, opacity, spread = 0) {
  const cx = x + 64;
  const cy = 64;
  const p1 = `${cx + Math.cos(-0.78) * 54} ${cy + Math.sin(-0.78) * 54}`;
  const p2 = `${cx + Math.cos(0.78) * 54} ${cy + Math.sin(0.78) * 54}`;
  const inner1 = `${cx + Math.cos(-0.58) * 23} ${cy + Math.sin(-0.58) * 23}`;
  const inner2 = `${cx + Math.cos(0.58) * 23} ${cy + Math.sin(0.58) * 23}`;
  return `
    <g opacity="${opacity}" transform="translate(${cx} ${cy}) scale(${1 + spread}) translate(${-cx} ${-cy})">
      <path d="M ${inner1} Q ${cx + 42} ${cy} ${inner2}" fill="none" stroke="${color}" stroke-width="9" stroke-linecap="round" opacity="0.18"/>
      <path d="M ${p1} A 54 54 0 0 1 ${p2}" fill="none" stroke="${color}" stroke-width="5.5" stroke-linecap="round"/>
      <path d="M ${cx + 8} ${cy - 5} C ${cx + 36} ${cy - 27}, ${cx + 57} ${cy - 34}, ${cx + 61} ${cy - 42}" fill="none" stroke="#f8efdc" stroke-width="1.7" stroke-linecap="round" opacity="0.45"/>
      <path d="M ${cx + 5} ${cy + 7} C ${cx + 36} ${cy + 29}, ${cx + 56} ${cy + 38}, ${cx + 62} ${cy + 42}" fill="none" stroke="#11100e" stroke-width="2.1" stroke-linecap="round" opacity="0.22"/>
      ${inkSpecks(128, 128, 44, color, 0.08, x)}
    </g>`;
}

function previewFrame(x, color, opacity, scale = 1) {
  const cx = x + 64;
  const cy = 64;
  return `
    <g opacity="${opacity}" transform="translate(${cx} ${cy}) scale(${scale}) translate(${-cx} ${-cy})">
      <circle cx="${cx}" cy="${cy}" r="58" fill="none" stroke="${color}" stroke-width="2.2" stroke-dasharray="12 7 4 11 16 6" stroke-linecap="round"/>
      <path d="M ${cx + 16} ${cy - 51} A 58 58 0 0 1 ${cx + 16} ${cy + 51}" fill="none" stroke="#f8efdc" stroke-width="3.5" stroke-dasharray="18 8 7 10" stroke-linecap="round" opacity="0.72"/>
      <path d="M ${cx} ${cy} L ${cx + 58} ${cy - 4}" stroke="${color}" stroke-width="1.2" opacity="0.28"/>
      <path d="M ${cx} ${cy} L ${cx + 38} ${cy - 44}" stroke="${color}" stroke-width="1" opacity="0.2"/>
      <path d="M ${cx} ${cy} L ${cx + 38} ${cy + 44}" stroke="${color}" stroke-width="1" opacity="0.2"/>
      <circle cx="${cx}" cy="${cy}" r="4" fill="${color}" opacity="0.5"/>
      ${inkSpecks(128, 128, 46, color, 0.06, x)}
    </g>`;
}

async function generateImages() {
  await writePng(
    path.join(vfxDir, "enemy_range_ring.png"),
    128,
    64,
    `${ringFrame(0, "#f3dfab", 1, 0.95)}${ringFrame(64, "#f3dfab", 1.1, 0.6)}`,
  );
  await writePng(
    path.join(vfxDir, "attack_arc_slash.png"),
    256,
    128,
    `${attackArcFrame(0, "#f3eee2", 0.94, 0)}${attackArcFrame(128, "#e8874b", 0.52, 0.06)}`,
  );
  await writePng(
    path.join(vfxDir, "skill_range_preview.png"),
    256,
    128,
    `${previewFrame(0, "#a8d8bd", 0.82, 1)}${previewFrame(128, "#a8d8bd", 0.52, 1.03)}`,
  );
  await writePng(
    path.join(vfxDir, "ultimate_sword_qi.png"),
    32,
    96,
    `<path d="M16 3 C21 28,21 62,16 93 C11 62,11 28,16 3Z" fill="#f3eee2" opacity="0.62"/><path d="M16 5 L18 82 L16 94 L14 82Z" fill="#11100e" opacity="0.28"/><path d="M11 24 C16 19,21 22,24 31" fill="none" stroke="#f8efdc" stroke-width="1.4" opacity="0.55"/>`,
  );
  await writePng(
    path.join(vfxDir, "ultimate_ground_crack.png"),
    256,
    256,
    `<rect width="256" height="256" fill="transparent"/>${inkSpecks(256, 256, 180, "#11100e", 0.09)}<path d="M128 40 L116 92 L136 121 L102 165 L122 216" fill="none" stroke="#11100e" stroke-width="7" stroke-linecap="round" opacity="0.65"/><path d="M128 122 L74 104 M132 122 L190 96 M108 160 L57 184 M120 180 L178 206" stroke="#11100e" stroke-width="4" stroke-linecap="round" opacity="0.46"/><path d="M130 43 L121 94 L140 120" fill="none" stroke="#f3dfab" stroke-width="2" opacity="0.28"/>`,
  );
  await writePng(
    path.join(vfxDir, "ultimate_shockwave_ring.png"),
    128,
    128,
    `<circle cx="64" cy="64" r="38" fill="none" stroke="#f3dfab" stroke-width="5" opacity="0.72"/><circle cx="64" cy="64" r="49" fill="none" stroke="#11100e" stroke-width="2" opacity="0.28"/>${inkSpecks(128, 128, 70, "#f3dfab", 0.08)}`,
  );
  await writePng(
    path.join(vfxDir, "ultimate_dragon_pierce_line.png"),
    512,
    96,
    `<path d="M12 48 C120 25,236 68,500 42" fill="none" stroke="#f3eee2" stroke-width="13" stroke-linecap="round" opacity="0.54"/><path d="M12 48 C125 31,240 61,502 44" fill="none" stroke="#11100e" stroke-width="4" stroke-linecap="round" opacity="0.38"/><path d="M24 45 C145 15,318 66,496 34" fill="none" stroke="#f8efdc" stroke-width="2" stroke-linecap="round" opacity="0.65"/>${inkSpecks(512, 96, 110, "#f3eee2", 0.06)}`,
  );
  await writePng(
    path.join(vfxDir, "ultimate_star_spark.png"),
    32,
    32,
    `<path d="M16 1 L20 12 L31 16 L20 20 L16 31 L12 20 L1 16 L12 12Z" fill="#f3dfab" opacity="0.78"/><path d="M16 5 L18 14 L27 16 L18 18 L16 27 L14 18 L5 16 L14 14Z" fill="#f8efdc" opacity="0.72"/>`,
  );
  await writePng(
    path.join(vfxDir, "ultimate_hidden_weapon.png"),
    16,
    48,
    `<path d="M8 2 L12 31 L8 46 L4 31Z" fill="#d8bd83" opacity="0.68"/><path d="M8 3 L8 45" stroke="#11100e" stroke-width="1.4" opacity="0.38"/>`,
  );
  await writePng(
    path.join(vfxDir, "ultimate_web_overlay.png"),
    512,
    512,
    `<circle cx="256" cy="256" r="218" fill="none" stroke="#11100e" stroke-width="4" opacity="0.3"/><circle cx="256" cy="256" r="148" fill="none" stroke="#11100e" stroke-width="3" opacity="0.26"/><circle cx="256" cy="256" r="72" fill="none" stroke="#11100e" stroke-width="2" opacity="0.22"/>${Array.from({ length: 16 }, (_, i) => `<line x1="256" y1="256" x2="${256 + Math.cos((i / 16) * Math.PI * 2) * 230}" y2="${256 + Math.sin((i / 16) * Math.PI * 2) * 230}" stroke="#11100e" stroke-width="2" opacity="0.24"/>`).join("")}${inkSpecks(512, 512, 220, "#11100e", 0.045)}`,
  );
  await writePng(
    path.join(vfxDir, "ultimate_gu_particle.png"),
    16,
    16,
    `<ellipse cx="8" cy="8" rx="5" ry="3" fill="#71b36b" opacity="0.72"/><path d="M3 9 L1 12 M13 9 L15 12 M4 7 L2 5 M12 7 L14 5" stroke="#7f4fa8" stroke-width="1.2" opacity="0.74"/>`,
  );
  await writePng(
    path.join(vfxDir, "ultimate_venom_burst_ring.png"),
    128,
    128,
    `<circle cx="64" cy="64" r="38" fill="none" stroke="#71b36b" stroke-width="7" opacity="0.44"/><circle cx="64" cy="64" r="48" fill="none" stroke="#7f4fa8" stroke-width="3" opacity="0.5"/>${inkSpecks(128, 128, 90, "#7f4fa8", 0.08)}`,
  );
  await writePng(
    path.join(vfxDir, "ultimate_merciful_light_column.png"),
    64,
    256,
    `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f8efdc" stop-opacity="0"/><stop offset="0.35" stop-color="#f3dfab" stop-opacity="0.65"/><stop offset="1" stop-color="#f3dfab" stop-opacity="0"/></linearGradient></defs><rect x="18" y="0" width="28" height="256" fill="url(#g)"/><path d="M32 10 C20 58,44 110,31 160 C24 190,34 220,28 252" stroke="#f8efdc" stroke-width="2" opacity="0.28" fill="none"/>`,
  );
  await writePng(
    path.join(vfxDir, "ultimate_heal_particle.png"),
    16,
    16,
    `<circle cx="8" cy="8" r="4" fill="#f3dfab" opacity="0.72"/><circle cx="8" cy="8" r="7" fill="none" stroke="#a8d8bd" stroke-width="1.2" opacity="0.42"/>`,
  );
  await writePng(
    path.join(vfxDir, "blood_guard_ring.png"),
    64,
    64,
    `<circle cx="32" cy="32" r="18" fill="none" stroke="#b94a3d" stroke-width="4" opacity="0.72"/><path d="M15 32 C24 24,39 23,49 31" fill="none" stroke="#ff9d8d" stroke-width="2" opacity="0.5"/>${inkSpecks(64, 64, 38, "#b94a3d", 0.08)}`,
  );
  await writePng(
    path.join(vfxDir, "empty_temple_bell.png"),
    64,
    64,
    `<path d="M18 50 L46 50 L42 24 C41 14,23 14,22 24Z" fill="#d8bd83" opacity="0.42" stroke="#f3dfab" stroke-width="2"/><path d="M25 50 C28 57,36 57,39 50" fill="none" stroke="#f8efdc" stroke-width="2" opacity="0.62"/><circle cx="32" cy="20" r="5" fill="#f3dfab" opacity="0.36"/>`,
  );
  await writePng(
    path.join(integrationDir, "clutch_vignette.png"),
    1024,
    1024,
    `<defs><radialGradient id="v" cx="50%" cy="50%" r="70%"><stop offset="42%" stop-color="#7d1717" stop-opacity="0"/><stop offset="70%" stop-color="#7d1717" stop-opacity="0.34"/><stop offset="100%" stop-color="#2a0505" stop-opacity="0.82"/></radialGradient></defs><rect width="1024" height="1024" fill="url(#v)"/>${inkSpecks(1024, 1024, 900, "#7d1717", 0.035)}`,
  );
  await writePng(
    path.join(integrationDir, "skill_seal_bell.png"),
    64,
    32,
    `<g>${svgBell(16, 16, "#d8bd83", 1)}</g><g transform="translate(32 0)" opacity="0.78">${svgBell(16, 16, "#f3dfab", 0.72)}<path d="M9 22 L15 12 L20 22 M7 12 L25 22" stroke="#7d1717" stroke-width="2" stroke-linecap="round"/></g>`,
  );
  await writePng(
    path.join(integrationDir, "chain-iron.png"),
    32,
    32,
    `<path d="M16 2 L27 7 L25 19 C23 25,18 29,16 30 C14 29,9 25,7 19 L5 7Z" fill="#b78b64" stroke="#f3dfab" stroke-width="1.4" opacity="0.9"/><path d="M11 15 L15 19 L22 10" fill="none" stroke="#2a211a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`,
  );
  await writePng(
    path.join(integrationDir, "chain-steel.png"),
    32,
    32,
    `<path d="M16 18 C9 10,4 11,2 20 C8 18,12 20,16 27 C20 20,24 18,30 20 C28 11,23 10,16 18Z" fill="#cfd7d7" stroke="#f8efdc" stroke-width="1.3"/><circle cx="16" cy="17" r="4" fill="#f3dfab" opacity="0.5"/>`,
  );
  await writePng(
    path.join(integrationDir, "chain-diamond.png"),
    32,
    32,
    `<circle cx="16" cy="16" r="10" fill="none" stroke="#f3dfab" stroke-width="4" opacity="0.82"/><path d="M16 3 L19 13 L29 16 L19 19 L16 29 L13 19 L3 16 L13 13Z" fill="#f8efdc" opacity="0.55"/>`,
  );
  await writePng(
    path.join(recapDir, "run_recap_panel_bg.png"),
    600,
    800,
    `<rect x="22" y="22" width="556" height="756" rx="8" fill="#e5dcc6" opacity="0.78" stroke="#4b3b2c" stroke-width="3"/><rect x="62" y="58" width="476" height="86" fill="#d8cfb9" opacity="0.72" stroke="#8a6d2e" stroke-width="1.5"/><line x1="70" y1="214" x2="530" y2="214" stroke="#4b3b2c" stroke-width="2" opacity="0.35"/><line x1="70" y1="500" x2="530" y2="500" stroke="#4b3b2c" stroke-width="2" opacity="0.35"/><path d="M56 56 C28 52,28 92,56 88 M544 56 C572 52,572 92,544 88 M56 744 C28 748,28 708,56 712 M544 744 C572 748,572 708,544 712" fill="none" stroke="#8a6d2e" stroke-width="5" stroke-linecap="round" opacity="0.5"/>${inkSpecks(600, 800, 520, "#11100e", 0.026)}${Array.from({ length: 4 }, (_, i) => `<circle cx="${126 + i * 116}" cy="590" r="36" fill="none" stroke="#8a6d2e" stroke-width="2" opacity="0.32"/>`).join("")}`,
  );
  for (const grade of ["S", "A", "B", "C"]) {
    const color = grade === "S" ? "#f3dfab" : grade === "A" ? "#d8bd83" : grade === "B" ? "#a8d8bd" : "#9a9489";
    await writePng(
      path.join(recapDir, `grade-${grade}.png`),
      48,
      48,
      `<circle cx="24" cy="24" r="20" fill="${color}" opacity="0.28" stroke="${color}" stroke-width="3"/><text x="24" y="31" text-anchor="middle" font-family="Georgia,serif" font-size="26" font-weight="700" fill="${color}">${grade}</text>`,
    );
  }
}

function svgBell(cx, cy, color, opacity) {
  return `<path d="M${cx - 8} ${cy + 10} L${cx + 8} ${cy + 10} L${cx + 6} ${cy - 2} C${cx + 5} ${cy - 8},${cx - 5} ${cy - 8},${cx - 6} ${cy - 2}Z" fill="${color}" opacity="${opacity}" stroke="#f8efdc" stroke-width="1.2"/><circle cx="${cx}" cy="${cy - 6}" r="2.6" fill="#f8efdc" opacity="${opacity * 0.65}"/>`;
}

function createBuffer(seconds) {
  return new Float32Array(Math.max(1, Math.ceil(seconds * sampleRate)));
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function envelope(pos, attack = 0.04, release = 1.7) {
  return clamp(pos / Math.max(0.001, attack), 0, 1) * Math.pow(1 - clamp(pos, 0, 1), release);
}

function wave(type, phase) {
  if (type === "triangle") return (2 / Math.PI) * Math.asin(Math.sin(phase));
  if (type === "saw") return 2 * (phase / (Math.PI * 2) - Math.floor(0.5 + phase / (Math.PI * 2)));
  if (type === "square") return Math.sin(phase) > 0 ? 1 : -1;
  return Math.sin(phase);
}

function addTone(
  buffer,
  { start = 0, duration, from, to = from, gain = 0.2, type = "sine", attack = 0.04, release = 1.8 },
) {
  const startIndex = Math.floor(start * sampleRate);
  const length = Math.floor(duration * sampleRate);
  let phase = 0;
  for (let i = 0; i < length && startIndex + i < buffer.length; i++) {
    const pos = i / Math.max(1, length - 1);
    const freq = from + (to - from) * pos;
    phase += (Math.PI * 2 * Math.max(20, freq)) / sampleRate;
    buffer[startIndex + i] += wave(type, phase) * gain * envelope(pos, attack, release);
  }
}

function addNoise(buffer, random, { start = 0, duration, gain = 0.14, attack = 0.03, release = 1.7, color = 0.64 }) {
  const startIndex = Math.floor(start * sampleRate);
  const length = Math.floor(duration * sampleRate);
  let previous = 0;
  for (let i = 0; i < length && startIndex + i < buffer.length; i++) {
    const pos = i / Math.max(1, length - 1);
    previous = previous * color + (random() * 2 - 1) * (1 - color);
    buffer[startIndex + i] += previous * gain * envelope(pos, attack, release);
  }
}

function addStrike(buffer, random, start, high = 980, low = 220, gain = 0.16) {
  addNoise(buffer, random, { start, duration: 0.18, gain: gain * 0.8, attack: 0.08, release: 1.5, color: 0.82 });
  addTone(buffer, { start, duration: 0.22, from: high, to: low, gain, type: "triangle", attack: 0.08, release: 1.9 });
}

function addBell(buffer, start, base = 220, gain = 0.22) {
  addTone(buffer, {
    start,
    duration: 1.6,
    from: base,
    to: base * 0.94,
    gain,
    type: "sine",
    attack: 0.012,
    release: 2.8,
  });
  addTone(buffer, {
    start: start + 0.01,
    duration: 1.48,
    from: base * 2.4,
    to: base * 2.22,
    gain: gain * 0.45,
    type: "triangle",
    attack: 0.01,
    release: 3.1,
  });
  addTone(buffer, {
    start: start + 0.03,
    duration: 1.2,
    from: base * 3.95,
    to: base * 3.6,
    gain: gain * 0.18,
    type: "sine",
    attack: 0.01,
    release: 3.3,
  });
}

function normalize(buffer, target = 0.92) {
  let peak = 0;
  for (const sample of buffer) peak = Math.max(peak, Math.abs(sample));
  const scale = peak > target ? target / peak : 1;
  for (let i = 0; i < buffer.length; i++) buffer[i] = Math.tanh(buffer[i] * scale * 1.18) / Math.tanh(1.18);
}

function writeWav(id, buffer) {
  normalize(buffer);
  const wav = Buffer.alloc(44 + buffer.length * 2);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + buffer.length * 2, 4);
  wav.write("WAVE", 8);
  wav.write("fmt ", 12);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(buffer.length * 2, 40);
  for (let i = 0; i < buffer.length; i++) wav.writeInt16LE(Math.round(clamp(buffer[i], -1, 1) * 32767), 44 + i * 2);
  fs.writeFileSync(path.join(audioDir, `${id}.wav`), wav);
}

function makeSound(id, seconds, recipe) {
  const buffer = createBuffer(seconds);
  recipe(buffer, rng(id.length * 4099 + seconds * 1000));
  writeWav(id, buffer);
}

function generateAudio() {
  makeSound("ultimate-tenThousandSwords", 2.25, (b, r) => {
    addTone(b, { duration: 1.4, from: 120, to: 74, gain: 0.12, type: "sine", attack: 0.12 });
    for (let i = 0; i < 12; i++) addStrike(b, r, 0.08 + i * 0.105, 1380 + i * 42, 420, 0.11);
  });
  makeSound("ultimate-diamondShatter", 2.35, (b, r) => {
    addTone(b, { duration: 1.9, from: 62, to: 38, gain: 0.42, type: "sine", attack: 0.03 });
    addNoise(b, r, { start: 0.18, duration: 0.6, gain: 0.42, color: 0.38 });
    for (let i = 0; i < 5; i++)
      addTone(b, {
        start: 0.18 + i * 0.08,
        duration: 0.28,
        from: 140 - i * 12,
        to: 48,
        gain: 0.22,
        type: "saw",
        attack: 0.01,
      });
  });
  makeSound("ultimate-dragonPierce", 1.85, (b, r) => {
    addStrike(b, r, 0.02, 1800, 190, 0.22);
    for (let i = 0; i < 7; i++)
      addTone(b, {
        start: 0.38 + i * 0.105,
        duration: 0.14,
        from: 680 + i * 42,
        to: 420,
        gain: 0.08,
        type: "triangle",
        attack: 0.01,
      });
  });
  makeSound("ultimate-skyNetTrap", 2.1, (b, r) => {
    addNoise(b, r, { duration: 1.3, gain: 0.18, attack: 0.2, color: 0.88 });
    for (let i = 0; i < 10; i++) addStrike(b, r, 0.12 + i * 0.075, 1250 + i * 45, 510, 0.08);
    addTone(b, { start: 1.05, duration: 0.58, from: 280, to: 120, gain: 0.16, type: "saw", attack: 0.03 });
  });
  makeSound("ultimate-venomBurst", 2.0, (b, r) => {
    addTone(b, { duration: 1.4, from: 92, to: 58, gain: 0.18, type: "saw", attack: 0.1 });
    addNoise(b, r, { duration: 1.6, gain: 0.26, attack: 0.16, color: 0.93 });
    addTone(b, { start: 0.72, duration: 0.46, from: 160, to: 52, gain: 0.26, type: "sine", attack: 0.01 });
  });
  makeSound("ultimate-mercifulLight", 2.45, (b, r) => {
    addBell(b, 0.02, 196, 0.28);
    for (let i = 0; i < 8; i++)
      addTone(b, {
        start: 0.52 + i * 0.12,
        duration: 0.32,
        from: 520 + i * 45,
        to: 760 + i * 36,
        gain: 0.045,
        type: "triangle",
        attack: 0.03,
      });
    addNoise(b, r, { start: 0.42, duration: 1.3, gain: 0.06, attack: 0.28, color: 0.86 });
  });

  const phaseIds = [
    "nightlord-phase-inkBlade-2",
    "nightlord-phase-inkBlade-3",
    "nightlord-phase-bloodMoonGeneral-2",
    "nightlord-phase-bloodMoonGeneral-3",
    "nightlord-phase-bloodMoonGeneral-4",
    "nightlord-phase-emptyTempleAbbot-2",
    "nightlord-phase-emptyTempleAbbot-3",
    "nightlord-phase-emptyTempleAbbot-4",
  ];
  for (const id of phaseIds) {
    makeSound(id, id.endsWith("-4") ? 3.2 : 2.65, (b, r) => {
      const blood = id.includes("bloodMoon");
      const temple = id.includes("emptyTemple");
      const intense = id.endsWith("-3") || id.endsWith("-4");
      if (temple) addBell(b, 0.04, intense ? 164 : 196, intense ? 0.32 : 0.24);
      if (blood) {
        for (let i = 0; i < (intense ? 6 : 4); i++)
          addTone(b, { start: i * 0.34, duration: 0.2, from: 88, to: 56, gain: 0.24, type: "sine", attack: 0.02 });
        addNoise(b, r, { start: 0.08, duration: 1.8, gain: 0.16, color: 0.76 });
      }
      if (!blood && !temple) {
        for (let i = 0; i < (intense ? 8 : 5); i++)
          addTone(b, {
            start: 0.1 + i * 0.18,
            duration: 0.22,
            from: 420 + i * 45,
            to: 180,
            gain: 0.09,
            type: "triangle",
            attack: 0.03,
          });
        addNoise(b, r, { start: 0.04, duration: 1.7, gain: 0.18, color: 0.9 });
      }
      addTone(b, {
        start: 0,
        duration: b.length / sampleRate,
        from: intense ? 58 : 74,
        to: 42,
        gain: 0.14,
        type: "sine",
        attack: 0.18,
      });
    });
  }

  makeSound("clutch-heartbeat", 0.98, (b) => {
    addTone(b, { start: 0, duration: 0.18, from: 72, to: 42, gain: 0.42, type: "sine", attack: 0.01 });
    addTone(b, { start: 0.42, duration: 0.2, from: 68, to: 38, gain: 0.34, type: "sine", attack: 0.01 });
  });
  makeSound("chain-iron", 0.48, (b, r) => addStrike(b, r, 0.01, 680, 420, 0.18));
  makeSound("chain-steel", 0.62, (b, r) => {
    addStrike(b, r, 0.01, 860, 520, 0.2);
    addTone(b, { start: 0.18, duration: 0.26, from: 1120, to: 880, gain: 0.08, type: "sine", attack: 0.01 });
  });
  makeSound("chain-diamond", 0.95, (b, r) => {
    addBell(b, 0, 330, 0.16);
    addTone(b, { start: 0.08, duration: 0.72, from: 86, to: 42, gain: 0.2, type: "sine", attack: 0.04 });
    addNoise(b, r, { start: 0.05, duration: 0.22, gain: 0.05, color: 0.78 });
  });
  makeSound("enemy-range-enter", 0.34, (b) =>
    addTone(b, { start: 0, duration: 0.22, from: 640, to: 780, gain: 0.08, type: "triangle", attack: 0.04 }),
  );
  makeSound("hybrid-activate", 0.95, (b, r) => {
    addNoise(b, r, { start: 0, duration: 0.2, gain: 0.08, color: 0.38 });
    addStrike(b, r, 0.18, 940, 520, 0.12);
    addTone(b, { start: 0.32, duration: 0.46, from: 360, to: 540, gain: 0.08, type: "triangle", attack: 0.08 });
  });
  makeSound("recap-grade-S", 1.2, (b) =>
    [262, 330, 392, 523, 660].forEach((f, i) =>
      addTone(b, { start: i * 0.13, duration: 0.34, from: f, gain: 0.13, type: "triangle", attack: 0.02 }),
    ),
  );
  makeSound("recap-grade-A", 1.0, (b) =>
    [247, 311, 392, 494].forEach((f, i) =>
      addTone(b, { start: i * 0.14, duration: 0.3, from: f, gain: 0.11, type: "triangle", attack: 0.025 }),
    ),
  );
}

await generateImages();
generateAudio();
console.log("Generated art/audio task assets.");
