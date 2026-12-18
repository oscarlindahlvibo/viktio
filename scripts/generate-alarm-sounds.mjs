// Original alarm tones synthesized without samples or external dependencies.
import { mkdir, writeFile } from 'node:fs/promises';

const rate = 22050;
const sounds = {
  morgonglimt: { notes: [523.25, 659.25, 783.99, 1046.5], step: 0.39, decay: 3.8, overtones: [0.19, 0.07] },
  daggry: { notes: [392, 523.25, 659.25], step: 0.65, decay: 2.9, overtones: [0.12, 0.05] },
  klang: { notes: [440, 587.33, 440, 698.46], step: 0.32, decay: 4.5, overtones: [0.24, 0.11] },
};
const destinations = ['../public/sounds/', '../android/app/src/main/res/raw/', '../ios/App/App/'];

function wav({ notes, step, decay, overtones }) {
  const length = Math.round(3.2 * rate);
  const data = Buffer.alloc(44 + 2 * length);
  data.write('RIFF', 0);
  data.writeUInt32LE(data.length - 8, 4);
  data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20); // Linear PCM
  data.writeUInt16LE(1, 22); // Mono
  data.writeUInt32LE(rate, 24);
  data.writeUInt32LE(rate * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(2 * length, 40);

  for (let sample = 0; sample < length; sample++) {
    const time = sample / rate;
    let value = 0;
    for (const [index, frequency] of notes.entries()) {
      const age = time - index * step;
      if (age <= 0) continue;
      const phase = 2 * Math.PI * frequency * age;
      const attack = Math.min(1, age / 0.035);
      const envelope = attack * Math.exp(-age * decay);
      value += envelope * (Math.sin(phase) + overtones[0] * Math.sin(2 * phase) + overtones[1] * Math.sin(3 * phase));
    }
    const fade = Math.min(1, (length - 1 - sample) / (rate * 0.15));
    data.writeInt16LE(Math.round(32767 * 0.48 * Math.tanh(value) * fade), 44 + 2 * sample);
  }
  return data;
}

for (const destination of destinations) {
  const directory = new URL(destination, import.meta.url);
  await mkdir(directory, { recursive: true });
  for (const [name, settings] of Object.entries(sounds)) {
    await writeFile(new URL(`${name}.wav`, directory), wav(settings));
  }
}
