// Cuts content/grooves.json, the waveform drawn on each record at /music.
// Run `npm run grooves` after changing content.music.tracks.
// shortcut: decodes with afconvert, so macOS only; use ffmpeg to run it elsewhere.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { resolveDeezerPreviews } from '../api/_resolveDeezerPreviews.js';

const RATE = 22050;
const WINDOW = RATE / 100; // 100 loudness samples a second
const TONE_EVERY = 4; // and 25 tone samples

const content = JSON.parse(readFileSync('content/portfolio-content.json', 'utf8'));
const ids = content.music.tracks.map((t) => t.deezerId).filter(Boolean);
const previews = await resolveDeezerPreviews(ids);
const dir = mkdtempSync(join(tmpdir(), 'grooves-'));

async function cut(id, url) {
  if (!url) throw new Error(`Deezer has no preview for ${id}`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Preview for ${id} failed: ${res.status}`);
  const mp3 = join(dir, `${id}.mp3`);
  const wav = join(dir, `${id}.wav`);
  writeFileSync(mp3, Buffer.from(await res.arrayBuffer()));
  execFileSync('afconvert', ['-f', 'WAVE', '-d', `LEI16@${RATE}`, '-c', '1', mp3, wav]);

  const file = readFileSync(wav);
  const start = file.indexOf('data') + 8;
  const pcm = new Int16Array(file.buffer.slice(file.byteOffset + start, file.byteOffset + file.length - ((file.length - start) % 2)));

  // Loudness is RMS per window. Tone is the share of energy above roughly 600 Hz.
  const k = 1 - Math.exp((-2 * Math.PI * 600) / RATE);
  const loud = [];
  const tone = [];
  let low = 0;
  let low2 = 0;
  let toneAll = 0;
  let toneHigh = 0;
  for (let w = 0; (w + 1) * WINDOW <= pcm.length; w++) {
    let sum = 0;
    for (let i = w * WINDOW; i < (w + 1) * WINDOW; i++) {
      const s = pcm[Math.floor(i)] / 32768;
      low += k * (s - low);
      low2 += k * (low - low2);
      sum += s * s;
      toneAll += s * s;
      toneHigh += (s - low2) ** 2;
    }
    loud.push(Math.sqrt(sum / WINDOW));
    if (w % TONE_EVERY === TONE_EVERY - 1) {
      tone.push(toneAll ? Math.sqrt(toneHigh / toneAll) : 0);
      toneAll = 0;
      toneHigh = 0;
    }
  }

  // Each track is scaled to its own range so quiet recordings still read.
  const pack = (list, lo, hi) => {
    const sorted = [...list].sort((a, b) => a - b);
    const at = (q) => sorted[Math.floor(q * (sorted.length - 1))];
    const [min, max] = [lo && at(lo), at(hi)];
    return Buffer.from(
      list.map((v) => Math.round(255 * Math.min(1, Math.max(0, (v - min) / (max - min || 1)))))
    ).toString('base64');
  };
  return [id, { loud: pack(loud, 0, 0.995), tone: pack(tone, 0.02, 0.98) }];
}

try {
  const cuts = await Promise.all(ids.map((id, i) => cut(id, previews[i])));
  writeFileSync('content/grooves.json', `${JSON.stringify(Object.fromEntries(cuts), null, 1)}\n`);
  console.log(`Cut ${cuts.length} records`);
} finally {
  rmSync(dir, { recursive: true });
}
