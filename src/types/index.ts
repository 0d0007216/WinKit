/* ------------------------------------------------------------------ */
/*  WinKit shared domain types                                         */
/* ------------------------------------------------------------------ */

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';
export type AccentId = 'blue' | 'teal' | 'violet' | 'berry' | 'amber';

export type PageId =
  | 'home'
  | 'optimize'
  | 'beautify'
  | 'apps'
  | 'safety'
  | 'advanced'
  | 'settings';

export type SafetyTab = 'overview' | 'myths';

/** Lucide icon keys registered in src/lib/icons.ts */
export type IconName =
  | 'megaphone'
  | 'layout-grid'
  | 'search'
  | 'sparkles'
  | 'file-text'
  | 'folder-open'
  | 'lightbulb'
  | 'bot'
  | 'timer'
  | 'app-window'
  | 'gamepad-2'
  | 'mouse-pointer'
  | 'history'
  | 'ban'
  | 'zap'
  | 'power'
  | 'shield-check'
  | 'shield'
  | 'eye'
  | 'send'
  | 'archive'
  | 'wrench'
  | 'pin'
  | 'volume'
  | 'sun'
  | 'command'
  | 'panel'
  | 'music'
  | 'sun-moon'
  | 'hard-drive'
  | 'usb'
  | 'activity'
  | 'disc'
  | 'list-tree'
  | 'rocket'
  | 'leaf'
  | 'moon'
  | 'layout'
  | 'sliders'
  | 'monitor'
  | 'refresh-cw'
  | 'battery'
  | 'memory'
  | 'cpu'
  | 'lock'
  | 'circle-check';

/* ----------------------------- Health ----------------------------- */

export interface DiskInfo {
  drive: string;
  label: string;
  totalGb: number;
  freeGb: number;
  kind: 'ssd' | 'hdd';
  interface: string;
}

export interface MonitorInfo {
  name: string;
  currentHz: number;
  maxHz: number;
  resolution: string;
}

export type BitLockerStatus = 'on' | 'partial' | 'off';
export type ActivationStatus = 'activated' | 'notification' | 'unactivated';

export interface SystemHealth {
  osName: string;
  edition: string;
  displayVersion: string;
  osBuild: string;
  buildNumber: number;
  cpu: string;
  gpu: string;
  monitors: MonitorInfo[];
  disks: DiskInfo[];
  deviceType: 'laptop' | 'desktop';
  batteryHealthPercent: number | null;
  batteryCycleCount: number | null;
  ramTotalGb: number;
  ramType: string;
  ramSpeedMhz: number;
  ramRatedSpeedMhz: number;
  ramXmpEnabled: boolean;
  bitLocker: BitLockerStatus;
  activation: ActivationStatus;
  checkedAt: string;
  adminRequired: false;
}

/* ----------------------------- Tweaks ----------------------------- */

export type TweakCategory = 'clean' | 'interface' | 'performance';
export type TweakRisk = 'safe' | 'advanced';

export interface RegistryChange {
  hive: 'HKCU' | 'HKLM';
  path: string;
  name: string;
  type: 'REG_DWORD' | 'REG_SZ' | 'REG_BINARY';
  from: string;
  to: string;
}

export interface TweakTechnical {
  registry?: RegistryChange[];
  services?: string[];
  commands?: string[];
  builds?: string;
  note?: string;
}

export interface TweakDefinition {
  id: string;
  title: string;
  benefit: string;
  description: string;
  safetyNote: string;
  category: TweakCategory;
  risk: TweakRisk;
  icon: IconName;
  needsExplorerRestart?: boolean;
  needsReboot?: boolean;
  technical: TweakTechnical;
}

export interface TweakDetection {
  id: string;
  applied: boolean;
  supported: boolean;
  blockReason?: string | null;
}

/** Definition merged with live detection state for the UI. */
export interface TweakView extends TweakDefinition {
  applied: boolean;
  supported: boolean;
  blockReason?: string | null;
}

export type TweakMap = Record<string, TweakView>;

export interface OptimizePreset {
  id: string;
  name: string;
  kicker: string;
  description: string;
  icon: IconName;
  tone: 'blue' | 'teal' | 'violet';
  tweakIds: string[];
}

/* ---------------------------- Snapshots --------------------------- */

export type SnapshotKind = 'tweaks' | 'appearance' | 'restore_point';
export type SnapshotSource = 'home' | 'optimize' | 'advanced' | 'beautify' | 'manual' | 'single';

export interface SnapshotItem {
  id: string;
  label: string;
  detail: string;
  tweakId?: string;
}

export interface Snapshot {
  id: string;
  title: string;
  createdAt: string;
  source: SnapshotSource;
  kind: SnapshotKind;
  items: SnapshotItem[];
  tweakIds: string[];
  reverted: boolean;
  revertedAt?: string | null;
  appearance?: AppearanceConfig | null;
}

/* ---------------------------- Appearance -------------------------- */

export type TaskbarAlignment = 'left' | 'center';
export type TaskbarStyle = 'transparent' | 'acrylic' | 'blur' | 'solid';
export type AppearanceTheme = 'light' | 'dark';
export type SearchBoxStyle = 'hidden' | 'icon' | 'box';
export type DesktopAccentId = 'blue' | 'teal' | 'violet' | 'rose' | 'orange' | 'slate';
export type WallpaperId =
  | 'native'
  | 'sky'
  | 'aurora'
  | 'sand'
  | 'midnight'
  | 'ocean'
  | 'blossom'
  | 'liquid';

export interface AppearanceConfig {
  taskbarAlignment: TaskbarAlignment;
  taskbarStyle: TaskbarStyle;
  theme: AppearanceTheme;
  accent: DesktopAccentId;
  searchBox: SearchBoxStyle;
  widgets: boolean;
  wallpaper: WallpaperId;
}

export interface DesktopAccent {
  id: DesktopAccentId;
  name: string;
  color: string;
}

/** Lume-inspired preview-only glass widgets (pure CSS, never written to Windows). */
export interface LumeWidgetConfig {
  dynamicIsland: boolean;
  glassClock: boolean;
  pomodoro: boolean;
  musicStrip: boolean;
}

export interface StylePreset {
  id: string;
  name: string;
  tagline: string;
  description: string;
  vibe: string;
  tags: string[];
  appearance: AppearanceConfig;
  featured?: boolean;
  /** Optional label for the featured pill; defaults to “推荐”. */
  highlight?: string;
  /** Optional Lume widget arrangement suggested when this preset is selected. */
  lumeWidgets?: LumeWidgetConfig;
}

/* ------------------------------- Apps ----------------------------- */

export type AppTier = 'essential' | 'aesthetic' | 'enthusiast';

export interface AppItem {
  id: string;
  name: string;
  tagline: string;
  description: string;
  tier: AppTier;
  category: string;
  wingetId: string;
  icon: IconName;
  tint: string;
  sizeMb: number;
}

export interface AppsCatalog {
  apps: AppItem[];
  installedIds: string[];
}

/* ------------------------------ Myths ----------------------------- */

export type MythVerdict = 'refuse' | 'caution';

export interface MythItem {
  id: string;
  index: string;
  title: string;
  claim: string;
  category: string;
  verdict: MythVerdict;
  severity: '高' | '中';
  reality: string;
  consequence: string;
  alternative: string;
}

/* ------------------------------ Bridge ---------------------------- */

export interface ProgressEvent {
  phase: 'snapshot' | 'tweak' | 'finish';
  status: 'start' | 'done';
  label: string;
  tweakId?: string;
  index?: number;
  total?: number;
  percent: number;
}

export type ProgressHandler = (event: ProgressEvent) => void;

export interface ApplyPlanOptions {
  source?: SnapshotSource;
  title?: string;
  onProgress?: ProgressHandler;
}

export interface ApplyPlanResult {
  snapshot: Snapshot;
  detections: TweakDetection[];
  snapshots: Snapshot[];
}

export interface RevertResult {
  snapshotId?: string;
  revertedTweakIds: string[];
  detections: TweakDetection[];
  snapshots: Snapshot[];
  appearance: AppearanceConfig | null;
  appliedPresetId: string | null;
}

export interface AppearanceApplyResult {
  snapshot: Snapshot;
  appearance: AppearanceConfig;
  appliedPresetId: string;
  snapshots: Snapshot[];
}

export interface RestoreAppearanceResult {
  snapshot: Snapshot | null;
  appearance: null;
  appliedPresetId: null;
  snapshots: Snapshot[];
}

export interface InstallProgress {
  appId: string;
  percent: number;
  stage: string;
}

export interface InstallResult {
  appId: string;
  installed: true;
}

export interface AppBootstrap {
  tweaks: TweakView[];
  snapshots: Snapshot[];
  health: SystemHealth;
  appearance: AppearanceConfig | null;
  appliedPresetId: string | null;
  apps: AppItem[];
  installedAppIds: string[];
}
