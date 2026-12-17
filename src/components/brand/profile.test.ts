import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (file: string) => readFileSync(resolve(file), 'utf8');
const css = read('src/index.css');
function palette(selector: string) {
  const body = css.slice(css.indexOf(selector)).split('}')[0];
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%;/g)].map(([, name, hue, saturation, lightness]) => {
    const h = Number(hue) / 360, s = Number(saturation) / 100, l = Number(lightness) / 100;
    const a = s * Math.min(l, 1 - l);
    const channel = (n: number) => {
      const k = (n + h * 12) % 12;
      return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    };
    return [name, [channel(0), channel(8), channel(4)]];
  }));
}
function luminance(rgb: number[]) {
  return rgb.map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)
    .reduce((sum, c, i) => sum + c * [.2126, .7152, .0722][i], 0);
}
function contrast(a: number[], b: number[]) {
  const [lo, hi] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (hi + .05) / (lo + .05);
}
const categories = ['breakfast', 'lunch', 'dinner', 'snack', 'training', 'progress', 'nutrition'];
for (const mode of [':root {', '.dark {']) describe(`WCAG AA ${mode}`, () => {
  const colors = palette(mode);
  const pairs = [
    ['brand', 'brand-soft'], ['foreground', 'brand-soft'],
    ...['background', 'card', 'surface', 'muted'].flatMap(bg => ['foreground', 'muted-foreground', 'brand', 'highlight'].map(fg => [fg, bg])),
    ...['primary', 'destructive', 'success', 'warning', 'energy'].map(bg => [bg + '-foreground', bg]),
    ...categories.map(name => ['category-' + name, 'category-' + name + '-soft']),
  ];
  it.each(pairs)('%s text on %s is at least 4.5:1', (fg, bg) => {
    expect(contrast(colors[fg], colors[bg])).toBeGreaterThanOrEqual(4.5);
  });
  it('keeps input borders and focus indicators distinguishable', () => {
    for (const bg of ['background', 'card', 'surface']) {
      expect(contrast(colors.input, colors[bg])).toBeGreaterThanOrEqual(3);
      expect(contrast(colors.brand, colors[bg])).toBeGreaterThanOrEqual(3);
    }
  });
  it('keeps hero text above 4.5:1 across both gradient segments', () => {
    for (const [a, b] of [['hero-from', 'hero-via'], ['hero-via', 'hero-to']]) {
      for (let step = 0; step <= 1000; step++) {
        const t = step / 1000;
        const background = colors[a].map((c, i) => c * (1 - t) + colors[b][i] * t);
        for (const fg of ['hero-foreground', 'hero-accent']) expect(contrast(colors[fg], background)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
function pngSize(file: string) {
  const data = readFileSync(resolve(file));
  return [data.readUInt32BE(16), data.readUInt32BE(20)];
}
describe('shipped icons and illustrations', () => {
  it('exports every declared iOS size at its actual pixel dimensions', () => {
    const dir = 'ios/App/App/Assets.xcassets/AppIcon.appiconset';
    const contents = JSON.parse(read(`${dir}/Contents.json`));
    for (const image of contents.images) {
      const n = Number(image.size.split('x')[0]) * Number(image.scale.replace('x', ''));
      expect(pngSize(`${dir}/${image.filename}`)).toEqual([n, n]);
    }
    expect(pngSize('public/brand/app-icon.png')).toEqual([1024, 1024]);
  });
  it.each([['mdpi', 48, 108], ['hdpi', 72, 162], ['xhdpi', 96, 216], ['xxhdpi', 144, 324], ['xxxhdpi', 192, 432]])('exports Android %s foreground, background and legacy icons', (density, legacy, adaptive) => {
    const dir = `android/app/src/main/res/mipmap-${density}`;
    for (const name of ['ic_launcher', 'ic_launcher_round']) expect(pngSize(`${dir}/${name}.png`)).toEqual([legacy, legacy]);
    for (const name of ['ic_launcher_foreground', 'ic_launcher_background']) expect(pngSize(`${dir}/${name}.png`)).toEqual([adaptive, adaptive]);
  });
  it('ships eight WebP illustrations, each below 60 kB', () => {
    const files = readdirSync(resolve('public/illustrations')).filter(f => f.endsWith('.webp'));
    expect(files).toHaveLength(8);
    for (const file of files) {
      const data = readFileSync(resolve('public/illustrations', file));
      expect(data.toString('ascii', 8, 12)).toBe('WEBP');
      expect(data.length).toBeLessThanOrEqual(60_000);
    }
  });
  it('ships all PWA icon dimensions declared in the manifest', () => {
    for (const icon of JSON.parse(read('public/manifest.json')).icons) {
      expect(pngSize(`public${icon.src}`)).toEqual(icon.sizes.split('x').map(Number));
    }
  });
});
