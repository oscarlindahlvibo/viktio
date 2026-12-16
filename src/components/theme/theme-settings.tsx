import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { loadTheme, parseTheme, resolveTheme, saveTheme, SYSTEM_THEME_QUERY, THEME_KEY } from '@/lib/theme';

const THEME_CHANGED = 'viktio:theme-changed';

export function useAppTheme() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    document.documentElement.classList.contains('dark') ? 'dark' : 'light');

  useEffect(() => {
    const media = window.matchMedia(SYSTEM_THEME_QUERY);
    let preference = loadTheme();
    const applyTheme = () => {
      const resolved = resolveTheme(preference, media.matches);
      setTheme(resolved);
      document.documentElement.classList.toggle('dark', resolved === 'dark');
      const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
      const color = meta?.dataset[resolved];
      if (meta && color) meta.content = color;
      if (Capacitor.isNativePlatform()) {
        void StatusBar.setStyle({ style: resolved === 'dark' ? Style.Dark : Style.Light }).catch(() => undefined);
        if (Capacitor.getPlatform() === 'android' && color) {
          void StatusBar.setBackgroundColor({ color }).catch(() => undefined);
        }
      }
    };
    const sync = (event: StorageEvent) => {
      if (event.key !== THEME_KEY && event.key !== null) return;
      preference = loadTheme();
      applyTheme();
    };
    const change = (event: Event) => {
      preference = (event as CustomEvent<ReturnType<typeof loadTheme>>).detail;
      applyTheme();
    };
    applyTheme();
    media.addEventListener('change', applyTheme);
    window.addEventListener('storage', sync);
    window.addEventListener(THEME_CHANGED, change);
    return () => {
      media.removeEventListener('change', applyTheme);
      window.removeEventListener('storage', sync);
      window.removeEventListener(THEME_CHANGED, change);
    };
  }, []);

  return theme;
}

export function ThemeSettings() {
  const [theme, setTheme] = useState(loadTheme);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === THEME_KEY || event.key === null) setTheme(loadTheme());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  return (
    <label className="flex items-center justify-between gap-4 text-sm">
      <span>Tema</span>
      <select value={theme} className="min-h-11 rounded-lg border border-input bg-background px-3 text-foreground"
        onChange={(event) => {
          const value = parseTheme(event.currentTarget.value);
          saveTheme(value);
          setTheme(value);
          window.dispatchEvent(new CustomEvent(THEME_CHANGED, { detail: value }));
        }}>
        <option value="system">System</option>
        <option value="light">Ljust</option>
        <option value="dark">Mörkt</option>
      </select>
    </label>
  );
}
