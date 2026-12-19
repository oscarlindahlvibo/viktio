// Builds iOS alarm tones with the volume increase baked in. iOS plays AlarmKit sounds itself, so the
// in-app volume ramp cannot apply there. Each file: the 3.2 s tone looped, rising from 12 % to full volume
// over the ramp, then full volume for the rest (the system repeats the file when it ends).
//   node scripts/generate-alarm-ramps.mjs   (needs macOS afconvert for the compact CAF files)
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const TOTAL_SEC = 180;
const dir = new URL('../ios/App/App/', import.meta.url).pathname;
const work = join(tmpdir(), 'viktio-ramps');
await mkdir(work, { recursive: true });

for (const id of ['morgonglimt', 'daggry', 'klang']) {
  const source = await readFile(join(dir, `${id}.wav`));
  const rate = source.readUInt32LE(24);
  const tone = new Int16Array(source.buffer.slice(source.byteOffset + 44, source.byteOffset + source.length));
  for (const ramp of [30, 60]) {
    const length = TOTAL_SEC * rate;
    const data = Buffer.alloc(44 + 2 * length);
    source.copy(data, 0, 0, 44);
    data.writeUInt32LE(data.length - 8, 4);
    data.writeUInt32LE(2 * length, 40);
    for (let i = 0; i < length; i++) {
      const gain = Math.min(1, 0.12 + 0.88 * (i / rate / ramp));
      data.writeInt16LE(Math.round(tone[i % tone.length] * gain), 44 + 2 * i);
    }
    const wav = join(work, `${id}-ramp${ramp}.wav`);
    await writeFile(wav, data);
    execFileSync('afconvert', ['-f', 'caff', '-d', 'ima4', wav, join(dir, `${id}-ramp${ramp}.caf`)]);
    await rm(wav);
  }
}
