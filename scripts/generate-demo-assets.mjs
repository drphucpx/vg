import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const demoDir = path.join(process.cwd(), "public", "demo");
fs.mkdirSync(demoDir, { recursive: true });

// Remove legacy SVG demo scenes if present
for (const f of fs.readdirSync(demoDir)) {
  if (f.endsWith(".svg")) {
    fs.unlinkSync(path.join(demoDir, f));
  }
}

// ============================================================
// 1. PURE-NODE PNG ENCODER (Real 24-bit RGB PNG -> 100% WebGL compatible!)
// ============================================================

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function writeRgbPng(filePath, width, height, pixelFn) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  let pos = 0;
  for (let y = 0; y < height; y++) {
    raw[pos++] = 0; // filter none
    const v = y / (height - 1);
    for (let x = 0; x < width; x++) {
      const u = x / (width - 1);
      const [r, g, b] = pixelFn(u, v, x, y);
      raw[pos++] = Math.max(0, Math.min(255, Math.round(r)));
      raw[pos++] = Math.max(0, Math.min(255, Math.round(g)));
      raw[pos++] = Math.max(0, Math.min(255, Math.round(b)));
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB color type
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 6 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([
    sig,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", idat),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
  fs.writeFileSync(filePath, png);
}

function lerp(a, b, t) {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function lerpRgb(c1, c2, t) {
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
}

function hash2d(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

// Skip generating synthetic fallback PNG scenes when real Anh1..Anh5 photos already exist
const hasRealScenes = fs
  .readdirSync(demoDir)
  .filter((f) => /^anh\d+.*\.(jpg|jpeg|webp|avif)$/i.test(f)).length >= 2;

if (!hasRealScenes) {
  // Scene 1: Anh1.png (Default ⭐)
  writeRgbPng(path.join(demoDir, "Anh1.png"), 1024, 576, (u, v, x, y) => {
  const horizon = 0.68;
  // Mountain silhouette height
  const mtnFar =
    horizon -
    0.16 * Math.abs(Math.sin(u * Math.PI * 3.1 + 0.4)) -
    0.07 * Math.sin(u * Math.PI * 7.4);
  const mtnNear =
    horizon -
    0.09 * Math.abs(Math.sin(u * Math.PI * 4.5 + 1.2)) -
    0.04 * Math.cos(u * Math.PI * 11.2);

  if (v < horizon) {
    // Rich golden sunset sky gradient
    const t = v / horizon;
    let col;
    if (t < 0.42) {
      col = lerpRgb([18, 24, 68], [94, 43, 128], t / 0.42);
    } else if (t < 0.78) {
      col = lerpRgb([94, 43, 128], [234, 88, 12], (t - 0.42) / 0.36);
    } else {
      col = lerpRgb([234, 88, 12], [254, 215, 110], (t - 0.78) / 0.22);
    }

    // Glowing Sun & Halo
    const dx = (u - 0.5) * 1.78;
    const dy = v - 0.54;
    const dist = Math.hypot(dx, dy);
    const halo = Math.exp(-dist * 4.2);
    col = [
      col[0] + halo * 165,
      col[1] + halo * 120,
      col[2] + halo * 55,
    ];
    if (dist < 0.085) {
      col = lerpRgb([255, 253, 232], col, dist / 0.085 * 0.15);
    }

    // Subtle stars near top
    if (t < 0.45 && hash2d(x, y) > 0.9965) {
      const s = (0.45 - t) * 520;
      col = [col[0] + s, col[1] + s, col[2] + s * 0.9];
    }

    // Mountain silhouettes
    if (v > mtnNear) {
      return lerpRgb([22, 24, 52], [12, 16, 36], (v - mtnNear) / 0.15);
    }
    if (v > mtnFar) {
      return lerpRgb([66, 34, 96], [36, 26, 68], (v - mtnFar) / 0.2);
    }
    return col;
  }

  // Mirror lake with sun shimmer
  const wt = (v - horizon) / (1 - horizon);
  let water = lerpRgb([235, 125, 65], [16, 20, 56], Math.pow(wt, 0.75));
  const ripple = Math.sin(v * 140 + Math.sin(u * 40) * 1.5) * 0.5 + 0.5;
  const sunStrip = Math.exp(-Math.abs(u - 0.5) * (9 + wt * 14));
  water = [
    water[0] + sunStrip * ripple * 160 * (1 - wt * 0.5),
    water[1] + sunStrip * ripple * 125 * (1 - wt * 0.5),
    water[2] + sunStrip * ripple * 55 * (1 - wt * 0.5),
  ];
  return water;
});

// Scene 2: Aurora_360_Pano.png (2:1 360° Equirectangular Northern Lights)
writeRgbPng(path.join(demoDir, "Aurora_360_Pano.png"), 1024, 512, (u, v, x, y) => {
  const horizon = 0.62;
  const angle = u * Math.PI * 2; // Seamless 360 wrap!
  const mtn =
    horizon -
    0.09 * Math.abs(Math.sin(angle * 2.0 + 0.3)) -
    0.05 * Math.abs(Math.cos(angle * 3.0 - 0.8)) -
    0.025 * Math.sin(angle * 7.0);

  if (v < horizon) {
    // Deep arctic starry sky
    let col = lerpRgb([4, 11, 32], [15, 36, 68], v / horizon);

    // Vivid emerald-cyan-violet Aurora Borealis curtains sweeping 360°
    const wave1 = 0.28 + 0.1 * Math.sin(angle * 2.0) + 0.05 * Math.cos(angle * 3.0);
    const wave2 = 0.38 + 0.08 * Math.cos(angle * 2.0 + 1.2) + 0.04 * Math.sin(angle * 5.0);
    const band1 = Math.exp(-Math.pow((v - wave1) / 0.095, 2));
    const band2 = Math.exp(-Math.pow((v - wave2) / 0.085, 2));
    const curtain = 0.62 + 0.38 * Math.sin(angle * 18.0 + v * 12.0);

    col = [
      col[0] + band1 * curtain * 48 + band2 * curtain * 145,
      col[1] + band1 * curtain * 230 + band2 * curtain * 95,
      col[2] + band1 * curtain * 175 + band2 * curtain * 235,
    ];

    // Bright stars across 360° dome
    if (hash2d(x, y) > 0.9945) {
      const b = 170 + hash2d(x + 17, y + 31) * 85;
      col = [col[0] + b, col[1] + b, col[2] + b];
    }

    // Moon
    const md = Math.hypot((u - 0.72) * 2, v - 0.2);
    if (md < 0.048) {
      return [244, 248, 255];
    }
    col = [
      col[0] + Math.exp(-md * 7) * 55,
      col[1] + Math.exp(-md * 7) * 85,
      col[2] + Math.exp(-md * 7) * 115,
    ];

    // Snowy 360 mountains
    if (v > mtn) {
      const snowEdge = Math.max(0, 1 - (v - mtn) * 32);
      return lerpRgb([14, 24, 48], [185, 220, 240], snowEdge * 0.55);
    }
    return col;
  }

  // Arctic fjord reflection of Aurora
  const wt = (v - horizon) / (1 - horizon);
  const ripple = 0.6 + 0.4 * Math.sin(v * 110 + Math.sin(angle * 8) * 2);
  const glow = (0.5 + 0.5 * Math.sin(angle * 2.0)) * (1 - wt * 0.65) * ripple;
  return [
    10 + glow * 45,
    24 + glow * 130,
    46 + glow * 125,
  ];
});

// Scene 3: Anh3_Kyoto_Sakura.png (Spring Sakura & Mount Fuji Sunset)
writeRgbPng(path.join(demoDir, "Anh3_Kyoto_Sakura.png"), 1024, 576, (u, v) => {
  const horizon = 0.7;
  if (v < horizon) {
    const t = v / horizon;
    let col =
      t < 0.5
        ? lerpRgb([72, 22, 112], [225, 86, 148], t / 0.5)
        : lerpRgb([225, 86, 148], [254, 224, 200], (t - 0.5) / 0.5);

    // Big warm moon/sun behind Fuji
    const dSun = Math.hypot((u - 0.5) * 1.78, v - 0.42);
    if (dSun < 0.14) {
      col = lerpRgb([255, 244, 246], col, (dSun / 0.14) * 0.25);
    }

    // Mount Fuji cone
    const fujiHeight = horizon - Math.max(0, 0.34 - Math.abs(u - 0.5) * 1.25);
    if (v > fujiHeight) {
      const snowLine = 0.46 + 0.02 * Math.sin(u * 90);
      if (v < snowLine) return [248, 250, 255];
      return lerpRgb([86, 36, 118], [46, 18, 72], (v - snowLine) / 0.25);
    }

    // Pink sakura blossom canopies at left & right corners
    const leftBlossom = Math.hypot((u - 0.08) * 1.6, v - 0.16);
    const rightBlossom = Math.hypot((u - 0.92) * 1.6, v - 0.15);
    if (leftBlossom < 0.28 || rightBlossom < 0.28) {
      return lerpRgb([244, 114, 182], [253, 186, 218], Math.sin(u * 45 + v * 35) * 0.5 + 0.5);
    }
    return col;
  }

  const wt = (v - horizon) / (1 - horizon);
  const shimmer = Math.exp(-Math.abs(u - 0.5) * 7) * (0.6 + 0.4 * Math.sin(v * 120));
  const base = lerpRgb([196, 108, 158], [42, 18, 68], wt);
  return [base[0] + shimmer * 65, base[1] + shimmer * 45, base[2] + shimmer * 55];
});

// Scene 4: Anh4_Cyber_Harbor_360.png (2:1 360° Neon Harbor Skyline)
writeRgbPng(path.join(demoDir, "Anh4_Cyber_Harbor_360.png"), 1024, 512, (u, v, x, y) => {
  const horizon = 0.62;
  const colIdx = Math.floor(u * 32);
  const bldgHeight = horizon - (0.08 + hash2d(colIdx, 3) * 0.26);
  const inGap = (u * 32) % 1 > 0.78;

  if (v < horizon) {
    let sky = lerpRgb([6, 10, 32], [116, 28, 128], Math.pow(v / horizon, 1.35));
    if (v < 0.4 && hash2d(x, y) > 0.996) {
      sky = [245, 240, 255];
    }
    if (!inGap && v > bldgHeight) {
      // Neon windows & rooftop accents
      const neonHue = colIdx % 3 === 0 ? [34, 211, 238] : colIdx % 3 === 1 ? [244, 114, 182] : [168, 85, 247];
      if (v < bldgHeight + 0.015) return neonHue;
      const win = (x % 7 < 3 && y % 9 < 3 && hash2d(Math.floor(x / 7), Math.floor(y / 9)) > 0.45);
      if (win) return lerpRgb(neonHue, [255, 255, 255], 0.35);
      return [12, 16, 34];
    }
    return sky;
  }

  const wt = (v - horizon) / (1 - horizon);
  const neonHue = colIdx % 3 === 0 ? [34, 211, 238] : colIdx % 3 === 1 ? [244, 114, 182] : [168, 85, 247];
  const ripple = Math.sin(v * 130 + colIdx) * 0.5 + 0.5;
  const reflect = !inGap ? (1 - wt * 0.7) * ripple * 0.42 : 0.06;
  return [
    8 + neonHue[0] * reflect,
    12 + neonHue[1] * reflect,
    30 + neonHue[2] * reflect,
  ];
});

// Scene 5: Anh5_Alpine_Dawn.png (Crisp Alpine Sunrise)
writeRgbPng(path.join(demoDir, "Anh5_Alpine_Dawn.png"), 1024, 576, (u, v) => {
  const horizon = 0.68;
  const peak =
    horizon -
    0.22 * Math.abs(Math.sin(u * Math.PI * 2.6 + 0.5)) -
    0.09 * Math.abs(Math.cos(u * Math.PI * 6.2));

  if (v < horizon) {
    const t = v / horizon;
    let sky =
      t < 0.55
        ? lerpRgb([14, 116, 184], [125, 211, 252], t / 0.55)
        : lerpRgb([125, 211, 252], [254, 215, 170], (t - 0.55) / 0.45);

    const sd = Math.hypot((u - 0.68) * 1.78, v - 0.38);
    sky = [
      sky[0] + Math.exp(-sd * 4.5) * 110,
      sky[1] + Math.exp(-sd * 4.5) * 95,
      sky[2] + Math.exp(-sd * 4.5) * 60,
    ];
    if (sd < 0.07) return [255, 252, 238];

    if (v > peak) {
      const snow = Math.max(0, 1 - (v - peak) * 14);
      return lerpRgb([30, 58, 95], [244, 248, 255], snow * 0.9);
    }
    return sky;
  }

  const wt = (v - horizon) / (1 - horizon);
  return lerpRgb([32, 132, 192], [12, 46, 86], wt);
});
}

// ============================================================
// 2. GENERATE PLAYABLE AMBIENT LOUNGE WAV TRACKS (01, 02, 03, 10)
// ============================================================

function writeWav(filePath, sampleRate, samplesLeft, samplesRight) {
  const numChannels = 2;
  const bitsPerSample = 16;
  const numSamples = samplesLeft.length;
  const dataSize = numSamples * numChannels * (bitsPerSample / 8);
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * numChannels * (bitsPerSample / 8), 28);
  buffer.writeUInt16LE(numChannels * (bitsPerSample / 8), 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const l = Math.max(-1, Math.min(1, samplesLeft[i]));
    const r = Math.max(-1, Math.min(1, samplesRight[i]));
    buffer.writeInt16LE(Math.round(l * 32767), offset);
    buffer.writeInt16LE(Math.round(r * 32767), offset + 2);
    offset += 4;
  }
  fs.writeFileSync(filePath, buffer);
}

function generateAmbientTrack(filePath, chords, melodyNotes, bpm = 76, durationSec = 18) {
  const sampleRate = 22050;
  const totalSamples = Math.floor(sampleRate * durationSec);
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);
  const beatSec = 60 / bpm;
  const barSec = beatSec * 4;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const chord = chords[Math.floor(t / barSec) % chords.length];
    const barPos = (t % barSec) / barSec;
    const padEnv = Math.min(1, barPos / 0.14) * Math.min(1, (1 - barPos) / 0.18 + 0.25);

    let padL = 0;
    let padR = 0;
    for (let n = 0; n < chord.length; n++) {
      const f = chord[n];
      const detune = (n % 2 === 0 ? 1 : -1) * 0.35;
      padL += (Math.sin(2 * Math.PI * (f + detune) * t) + 0.35 * Math.sin(2 * Math.PI * f * 2 * t)) * (0.14 / chord.length);
      padR += (Math.sin(2 * Math.PI * (f - detune) * t) + 0.35 * Math.sin(2 * Math.PI * f * 2 * t)) * (0.14 / chord.length);
    }

    const stepSec = beatSec * 0.5;
    const stepIdx = Math.floor(t / stepSec);
    const stepT = t - stepIdx * stepSec;
    const noteFreq = melodyNotes[stepIdx % melodyNotes.length];
    const bellEnv = Math.exp(-stepT * 4.5) * Math.min(1, stepT / 0.012);
    const bell = (Math.sin(2 * Math.PI * noteFreq * t) + 0.25 * Math.sin(2 * Math.PI * noteFreq * 3 * t) * Math.exp(-stepT * 9)) * bellEnv * 0.16;

    const beatPos = t % beatSec;
    const subPulse = Math.sin(2 * Math.PI * 62 * t) * Math.exp(-beatPos * 7.5) * 0.14;
    const master = Math.min(1, t / 1.5) * Math.min(1, (durationSec - t) / 2.0);
    const pan = 0.5 + 0.3 * Math.sin(t * 0.6);

    left[i] = (padL * padEnv + bell * (1 - pan * 0.4) + subPulse) * master;
    right[i] = (padR * padEnv + bell * (0.6 + pan * 0.4) + subPulse) * master;
  }

  writeWav(filePath, sampleRate, left, right);
}

const tracks = [
  {
    fileName: "01 - Binh Minh Yen Binh.wav",
    chords: [
      [130.81, 196.0, 246.94, 329.63],
      [110.0, 164.81, 220.0, 261.63],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 329.63],
    ],
    melody: [523.25, 659.25, 783.99, 659.25, 587.33, 523.25, 440.0, 523.25],
    bpm: 74,
  },
  {
    fileName: "02 - Hoang Hon Ho Nuoc.wav",
    chords: [
      [146.83, 220.0, 277.18, 369.99],
      [123.47, 185.0, 246.94, 293.66],
      [196.0, 246.94, 293.66, 369.99],
      [110.0, 164.81, 220.0, 277.18],
    ],
    melody: [587.33, 739.99, 880.0, 739.99, 659.25, 587.33, 493.88, 587.33],
    bpm: 78,
  },
  {
    fileName: "03 - Dem Sao Lang Du.wav",
    chords: [
      [164.81, 246.94, 293.66, 369.99],
      [130.81, 196.0, 246.94, 329.63],
      [110.0, 164.81, 246.94, 261.63],
      [123.47, 185.0, 246.94, 311.13],
    ],
    melody: [659.25, 739.99, 783.99, 987.77, 783.99, 739.99, 659.25, 493.88],
    bpm: 70,
  },
  {
    fileName: "10 - Mua Nhe Quan Ca Phe.wav",
    chords: [
      [174.61, 220.0, 261.63, 329.63],
      [164.81, 196.0, 246.94, 293.66],
      [146.83, 220.0, 261.63, 329.63],
      [130.81, 196.0, 246.94, 293.66],
    ],
    melody: [523.25, 587.33, 659.25, 783.99, 659.25, 523.25, 440.0, 392.0],
    bpm: 68,
  },
];

const hasRealAudio = fs
  .readdirSync(demoDir)
  .some((f) => /\.(mp3|m4a|ogg|aac|flac)$/i.test(f));

if (!hasRealAudio) {
  for (const track of tracks) {
    const target = path.join(demoDir, track.fileName);
    if (!fs.existsSync(target)) {
      generateAmbientTrack(target, track.chords, track.melody, track.bpm, 18);
    }
  }
}

console.log("Demo assets verified (preserving real Anh1/Anh2 images & real MP3 tracks in public/demo/)");
