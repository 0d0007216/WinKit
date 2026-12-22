import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AccentId, ResolvedTheme, ThemeMode } from '../types';

const THEME_KEY = 'winkit.theme';
const ACCENT_KEY = 'winkit.accent';
const VALID_MODES: ThemeMode[] = ['light', 'dark', 'system'];
const VALID_ACCENTS: AccentId[] = ['blue', 'teal', 'violet', 'berry', 'amber'];

function readMode(): ThemeMode {
  try {
    const stored = window.localStorage.getItem(THEME_KEY);
    if (stored && (VALID_MODES as string[]).includes(stored)) return stored as ThemeMode;
  } catch {
    // Storage can be unavailable in hardened webviews; fall back to system.
  }
  return 'system';
}

function readAccent(): AccentId {
  try {
    const stored = window.localStorage.getItem(ACCENT_KEY);
    if (stored && (VALID_ACCENTS as string[]).includes(stored)) return stored as AccentId;
  } catch {
    // ignore
  }
  return 'blue';
}

function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export interface ThemeController {
  mode: ThemeMode;
  resolved: ResolvedTheme;
  accent: AccentId;
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: AccentId) => void;
  toggleResolved: () => void;
}

export function useTheme(): ThemeController {
  const [mode, setModeState] = useState<ThemeMode>(readMode);
  const [accent, setAccentState] = useState<AccentId>(readAccent);
  const [systemDark, setSystemDark] = useState<boolean>(systemPrefersDark);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const resolved: ResolvedTheme = mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = resolved;
    root.dataset.themeMode = mode;
    root.style.colorScheme = resolved;
    try {
      window.localStorage.setItem(THEME_KEY, mode);
    } catch {
      // ignore write failures
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', resolved === 'dark' ? '#13151a' : '#f3f5f8');
  }, [mode, resolved]);

  useEffect(() => {
    document.documentElement.dataset.accent = accent;
    try {
      window.localStorage.setItem(ACCENT_KEY, accent);
    } catch {
      // ignore write failures
    }
  }, [accent]);

  const setMode = useCallback((next: ThemeMode) => setModeState(next), []);
  const setAccent = useCallback((next: AccentId) => setAccentState(next), []);
  const toggleResolved = useCallback(() => {
    setModeState(resolved === 'dark' ? 'light' : 'dark');
  }, [resolved]);

  return useMemo(
    () => ({ mode, resolved, accent, setMode, setAccent, toggleResolved }),
    [mode, resolved, accent, setMode, setAccent, toggleResolved],
  );
}
