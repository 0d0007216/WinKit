import type { AppearanceConfig } from '../types';

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat('zh-CN', {
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const TIME_FORMATTER = new Intl.DateTimeFormat('zh-CN', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const FULL_DATE_FORMATTER = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'long',
});

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '时间未知';
  return DATE_TIME_FORMATTER.format(date);
}

export function formatTime(date: Date): string {
  return TIME_FORMATTER.format(date);
}

export function formatFullDate(date: Date): string {
  return FULL_DATE_FORMATTER.format(date);
}

export function formatRelative(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '时间未知';
  const diffMinutes = Math.floor((now.getTime() - date.getTime()) / 60000);
  if (diffMinutes < 1) return '刚刚';
  if (diffMinutes < 60) return `${diffMinutes} 分钟前`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} 小时前`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return `昨天 ${TIME_FORMATTER.format(date)}`;
  if (diffDays < 7) return `${diffDays} 天前`;
  return formatDateTime(iso);
}

export function formatSizeMb(sizeMb: number): string {
  if (sizeMb >= 1024) return `约 ${(sizeMb / 1024).toFixed(1)} GB`;
  return `约 ${sizeMb} MB`;
}

export function formatGb(value: number): string {
  return value >= 1024 ? `${(value / 1024).toFixed(1)} TB` : `${value} GB`;
}

const APPEARANCE_KEYS: Array<keyof AppearanceConfig> = [
  'taskbarAlignment',
  'taskbarStyle',
  'theme',
  'accent',
  'searchBox',
  'widgets',
  'wallpaper',
];

export function appearanceEquals(
  a: AppearanceConfig | null | undefined,
  b: AppearanceConfig | null | undefined,
): boolean {
  if (!a || !b) return a === b;
  return APPEARANCE_KEYS.every((key) => a[key] === b[key]);
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return '发生了未知错误，请稍后重试。';
}
