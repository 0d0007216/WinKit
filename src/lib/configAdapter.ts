import rawTweaksJson from '../../config/tweaks.json';
import rawAppsJson from '../../config/apps.json';
import rawPresetsJson from '../../config/presets.json';
import rawMythsJson from '../../config/myths.json';
import type {
  AppearanceConfig,
  AppItem,
  DesktopAccentId,
  IconName,
  MythItem,
  OptimizePreset,
  RegistryChange,
  Snapshot,
  SnapshotItem,
  TweakCategory,
  TweakDefinition,
} from '../types';

/* ------------------------------------------------------------------ */
/*  Raw config/*.json types                                            */
/* ------------------------------------------------------------------ */

export interface RawRegistryAction {
  type: 'registry';
  hive: 'HKCU' | 'HKLM' | string;
  path: string;
  name: string;
  valueType: 'dword' | 'string' | 'expand_string' | string;
  value: number | string;
}

export interface RawServiceAction {
  type: 'service';
  name: string;
  startup: 'auto' | 'manual' | 'demand' | 'disabled' | string;
  stop?: boolean;
}

export interface RawGuideAction {
  type: 'appx_remove' | 'guide_url' | 'cmd_hint' | 'power_setting' | string;
  [key: string]: unknown;
}

export type RawTweakAction = RawRegistryAction | RawServiceAction | RawGuideAction;

export interface RawTweak {
  id: string;
  title: string;
  summary: string;
  detail: string;
  category: string;
  riskLevel: 'safe' | 'moderate' | string;
  recommended?: boolean;
  restartScope?: 'none' | 'explorer' | 'signout' | 'reboot' | string;
  minBuild?: number;
  maxBuild?: number;
  actions: RawTweakAction[];
  verify?: unknown;
  revertNote?: string;
}

export interface RawApp {
  id: string;
  tier: 'essential' | 'beautify' | 'poweruser' | string;
  name: string;
  summary: string;
  category: string;
  openSource?: boolean;
  license?: string;
  riskLevel?: string;
  wingetId?: string;
  url?: string;
  note?: string;
}

export interface RawOptimizationPreset {
  id: string;
  name: string;
  tagline: string;
  description: string;
  riskLevel: string;
  estimatedTime: string;
  tweakIds: string[];
  steps: string[];
}

export interface RawDesktopStyle {
  id: string;
  name: string;
  tagline: string;
  riskLevel: string;
  themeMode: 'light' | 'dark';
  accentHex?: string;
  taskbarAlign: 'left' | 'center';
  taskbarStyle?: string;
  showSearch: boolean;
  showWidgets: boolean;
  recommendedApps?: string[];
  wallpaperHint?: string;
  steps?: string[];
}

export interface RawMyth {
  id: string;
  title: string;
  myth?: string;
  claim?: string;
  verdict?: string;
  truth?: string;
  reality?: string;
  risk?: string;
  consequence?: string;
  alternative?: string;
  category?: string;
}

/* ------------------------------------------------------------------ */
/*  Backend IPC payload types (aligned with src-tauri/src/models.rs)   */
/* ------------------------------------------------------------------ */

export interface BackendRegistryActionSpec {
  hive: string;
  path: string;
  name: string;
  valueType: string;
  value: number | string;
}

export interface BackendServiceActionSpec {
  name: string;
  startType: 'auto' | 'demand' | 'disabled';
}

export type BackendTweakAction = BackendRegistryActionSpec | BackendServiceActionSpec;

export interface BackendTweakPlanPayload {
  snapshotId: string;
  label: string;
  createRestorePoint: boolean;
  items: BackendTweakAction[];
}

export interface BackendThemePresetPayload {
  id: string;
  themeMode: 'light' | 'dark';
  accentHex: string | null;
  taskbarAlign: 'left' | 'center';
  showSearch: boolean;
  showWidgets: boolean;
}

export interface BackendTweakDetectRule {
  id: string;
  minBuild: number | null;
  maxBuild: number | null;
  items: BackendTweakAction[];
}

export interface BackendActionResult {
  ok: boolean;
  message: string;
  snapshotId?: string | null;
  restartScope?: string | null;
}

export interface BackendRegistryBackup {
  hive: string;
  path: string;
  name: string;
  existed: boolean;
  regType?: string | null;
  previousValue?: string | null;
}

export interface BackendServiceBackup {
  name: string;
  previousStartType: number;
}

export interface BackendSnapshotEntry {
  id: string;
  createdAt: string;
  label: string;
  itemCount: number;
  restored: boolean;
  changes?: BackendRegistryBackup[];
  serviceChanges?: BackendServiceBackup[];
}

/* ------------------------------------------------------------------ */
/*  Real config exports                                                */
/* ------------------------------------------------------------------ */

export const REAL_TWEAKS: RawTweak[] = (rawTweaksJson as { tweaks: RawTweak[] }).tweaks;
export const REAL_TWEAK_MAP: Record<string, RawTweak> = Object.fromEntries(
  REAL_TWEAKS.map((item) => [item.id, item]),
);

export const REAL_APPS: RawApp[] = (rawAppsJson as { apps: RawApp[] }).apps;
export const REAL_APP_MAP: Record<string, RawApp> = Object.fromEntries(
  REAL_APPS.map((item) => [item.id, item]),
);

export const REAL_OPTIMIZATION_PRESETS: RawOptimizationPreset[] = (
  rawPresetsJson as { optimizationPresets: RawOptimizationPreset[] }
).optimizationPresets;

export const REAL_DESKTOP_STYLES: RawDesktopStyle[] = (
  rawPresetsJson as { desktopStyles: RawDesktopStyle[] }
).desktopStyles;

export const REAL_MYTHS: RawMyth[] = (rawMythsJson as { myths: RawMyth[] }).myths;

/* ------------------------------------------------------------------ */
/*  Accent hex lookup (aligned with src/data/mockData.ts)              */
/* ------------------------------------------------------------------ */

const ACCENT_HEX_MAP: Record<DesktopAccentId, string> = {
  blue: '#3D8BFD',
  teal: '#22B09C',
  violet: '#8B6FE8',
  rose: '#DE6A98',
  orange: '#E28B3C',
  slate: '#7C8BA1',
};

export function accentIdToHex(accent: DesktopAccentId): string {
  return ACCENT_HEX_MAP[accent] ?? '#3D8BFD';
}

/* ------------------------------------------------------------------ */
/*  Mapping helpers: config/*.json -> backend IPC payloads             */
/* ------------------------------------------------------------------ */

export function normalizeServiceStartType(startup: string): 'auto' | 'demand' | 'disabled' {
  switch (startup.trim().toLowerCase()) {
    case 'auto':
    case 'automatic':
      return 'auto';
    case 'disabled':
      return 'disabled';
    case 'manual':
    case 'demand':
    default:
      return 'demand';
  }
}

export function extractBackendActions(rawActions: RawTweakAction[] = []): BackendTweakAction[] {
  const result: BackendTweakAction[] = [];
  for (const action of rawActions) {
    if (action.type === 'registry') {
      const reg = action as RawRegistryAction;
      result.push({
        hive: reg.hive,
        path: reg.path,
        name: reg.name,
        valueType: reg.valueType,
        value: reg.value,
      });
    } else if (action.type === 'service') {
      const svc = action as RawServiceAction;
      result.push({
        name: svc.name,
        startType: normalizeServiceStartType(svc.startup),
      });
    }
  }
  return result;
}

export interface BuiltTweakPlan {
  plan: BackendTweakPlanPayload;
  includedIds: string[];
  skippedIds: string[];
}

/**
 * Convert a list of tweak IDs into the exact `TweakPlan` payload expected by
 * Rust command `apply_tweak_plan(plan: TweakPlan)`.
 */
export function buildTweakPlanPayload(
  tweakIds: string[],
  options: { snapshotId?: string; label?: string; createRestorePoint?: boolean } = {},
): BuiltTweakPlan {
  const uniqueIds = Array.from(new Set(tweakIds));
  const items: BackendTweakAction[] = [];
  const includedIds: string[] = [];
  const skippedIds: string[] = [];

  for (const id of uniqueIds) {
    const raw = REAL_TWEAK_MAP[id];
    if (!raw) {
      skippedIds.push(id);
      continue;
    }
    const actions = extractBackendActions(raw.actions);
    if (actions.length === 0) {
      skippedIds.push(id);
      continue;
    }
    includedIds.push(id);
    items.push(...actions);
  }

  return {
    plan: {
      snapshotId: options.snapshotId ?? '',
      label: options.label ?? `WinKit 优化 · ${includedIds.length} 项`,
      createRestorePoint: Boolean(options.createRestorePoint),
      items,
    },
    includedIds,
    skippedIds,
  };
}

/**
 * Convert frontend appearance state into the exact `ThemePresetRequest`
 * payload expected by Rust command `apply_theme_preset(preset: ThemePresetRequest)`.
 */
export function buildThemePresetPayload(
  presetId: string,
  appearance: AppearanceConfig,
): BackendThemePresetPayload {
  return {
    id: presetId,
    themeMode: appearance.theme,
    accentHex: accentIdToHex(appearance.accent),
    taskbarAlign: appearance.taskbarAlignment,
    showSearch: appearance.searchBox !== 'hidden',
    showWidgets: appearance.widgets,
  };
}

/**
 * Build the detection rules list sent to Rust command `detect_tweaks(rules)`.
 */
export function buildDetectTweaksPayload(): BackendTweakDetectRule[] {
  return REAL_TWEAKS.map((tweak) => ({
    id: tweak.id,
    minBuild: typeof tweak.minBuild === 'number' ? tweak.minBuild : null,
    maxBuild: typeof tweak.maxBuild === 'number' ? tweak.maxBuild : null,
    items: extractBackendActions(tweak.actions),
  }));
}

/**
 * Resolve an app ID (or direct Winget ID) against `config/apps.json`.
 */
export function resolveWingetId(appIdOrWingetId: string): string | null {
  const direct = REAL_APP_MAP[appIdOrWingetId];
  if (direct?.wingetId) return direct.wingetId;
  const byLower = REAL_APPS.find(
    (app) => app.id.toLowerCase() === appIdOrWingetId.toLowerCase(),
  );
  if (byLower?.wingetId) return byLower.wingetId;
  const byWinget = REAL_APPS.find(
    (app) => app.wingetId?.toLowerCase() === appIdOrWingetId.toLowerCase(),
  );
  if (byWinget?.wingetId) return byWinget.wingetId;
  return null;
}

/* ------------------------------------------------------------------ */
/*  Mapping helpers: backend SnapshotEntry -> frontend Snapshot        */
/* ------------------------------------------------------------------ */

export function mapBackendSnapshot(entry: BackendSnapshotEntry): Snapshot {
  const regItems: SnapshotItem[] = (entry.changes ?? []).map((change, idx) => ({
    id: `${entry.id}-reg-${idx}`,
    label: `${change.hive}\\${change.path}\\${change.name}`,
    detail: change.existed
      ? `原值：${change.previousValue ?? '(空)'}`
      : '原值：不存在（回滚时将删除）',
  }));
  const svcItems: SnapshotItem[] = (entry.serviceChanges ?? []).map((change, idx) => ({
    id: `${entry.id}-svc-${idx}`,
    label: `服务 ${change.name}`,
    detail: `原启动类型代码：${change.previousStartType}`,
  }));

  const isRestorePoint =
    entry.itemCount === 0 && regItems.length === 0 && svcItems.length === 0;

  return {
    id: entry.id,
    title: entry.label || 'WinKit 快照',
    createdAt: entry.createdAt,
    source: isRestorePoint ? 'manual' : 'optimize',
    kind: isRestorePoint ? 'restore_point' : 'tweaks',
    items: [...regItems, ...svcItems],
    tweakIds: [],
    reverted: Boolean(entry.restored),
    revertedAt: null,
    appearance: null,
  };
}

/* ------------------------------------------------------------------ */
/*  Mapping helpers: config/*.json -> frontend UI domain types         */
/* ------------------------------------------------------------------ */

const CATEGORY_TO_UI: Record<string, TweakCategory> = {
  privacy: 'clean',
  explorer: 'interface',
  taskbar: 'interface',
  input: 'interface',
  performance: 'performance',
  network: 'performance',
  storage: 'performance',
  system: 'performance',
};

const CATEGORY_TO_ICON: Record<string, IconName> = {
  privacy: 'shield-check',
  explorer: 'folder-open',
  taskbar: 'layout',
  performance: 'zap',
  network: 'activity',
  storage: 'hard-drive',
  input: 'mouse-pointer',
  system: 'wrench',
};

const APP_TIER_TO_UI: Record<string, AppItem['tier']> = {
  essential: 'essential',
  beautify: 'aesthetic',
  poweruser: 'enthusiast',
};

const APP_CATEGORY_TINT: Record<string, string> = {
  文件效率: '#3D8BFD',
  系统增强: '#2563EB',
  传输分享: '#22B09C',
  音频控制: '#8B6FE8',
  显示控制: '#E28B3C',
  截图标注: '#DE6A98',
};

export function mapRawTweakToDefinition(raw: RawTweak): TweakDefinition {
  const registryChanges: RegistryChange[] = [];
  const services: string[] = [];
  const commands: string[] = [];

  for (const action of raw.actions ?? []) {
    if (action.type === 'registry') {
      const reg = action as RawRegistryAction;
      const hive = reg.hive.toUpperCase() === 'HKLM' ? 'HKLM' : 'HKCU';
      const type =
        reg.valueType.toLowerCase() === 'dword'
          ? 'REG_DWORD'
          : 'REG_SZ';
      registryChanges.push({
        hive,
        path: reg.path,
        name: reg.name,
        type,
        from: '系统默认值（写前自动快照）',
        to: String(reg.value),
      });
    } else if (action.type === 'service') {
      const svc = action as RawServiceAction;
      services.push(`${svc.name} -> ${svc.startup}`);
    } else if (action.type === 'cmd_hint' && typeof action.command === 'string') {
      commands.push(action.command);
    }
  }

  return {
    id: raw.id,
    title: raw.title,
    benefit: raw.summary,
    description: raw.detail,
    safetyNote: raw.revertNote ?? '应用前会自动保存原始状态，可随时在「安全中心」一键回滚。',
    category: CATEGORY_TO_UI[raw.category] ?? 'clean',
    risk: raw.riskLevel === 'safe' ? 'safe' : 'advanced',
    icon: CATEGORY_TO_ICON[raw.category] ?? 'sliders',
    needsExplorerRestart: raw.restartScope === 'explorer',
    needsReboot: raw.restartScope === 'reboot' || raw.restartScope === 'signout',
    technical: {
      registry: registryChanges.length > 0 ? registryChanges : undefined,
      services: services.length > 0 ? services : undefined,
      commands: commands.length > 0 ? commands : undefined,
      builds: typeof raw.minBuild === 'number' ? `>= ${raw.minBuild}` : undefined,
      note: raw.revertNote,
    },
  };
}

export function mapRawAppToItem(raw: RawApp): AppItem {
  return {
    id: raw.id,
    name: raw.name,
    tagline: raw.summary,
    description: raw.note ?? raw.summary,
    tier: APP_TIER_TO_UI[raw.tier] ?? 'essential',
    category: raw.category,
    wingetId: raw.wingetId ?? '',
    icon: raw.tier === 'beautify' ? 'sparkles' : raw.tier === 'poweruser' ? 'wrench' : 'app-window',
    tint: APP_CATEGORY_TINT[raw.category] ?? '#3D8BFD',
    sizeMb: 0,
  };
}

export function mapRawOptPreset(raw: RawOptimizationPreset): OptimizePreset {
  const tone: OptimizePreset['tone'] =
    raw.id === 'gamer-smooth' ? 'violet' : raw.id === 'office-focus' ? 'teal' : 'blue';
  const icon: IconName =
    raw.id === 'gamer-smooth' ? 'gamepad-2' : raw.id === 'office-focus' ? 'leaf' : 'shield-check';
  return {
    id: raw.id,
    name: raw.name,
    kicker: raw.estimatedTime,
    description: raw.description,
    icon,
    tone,
    tweakIds: raw.tweakIds,
  };
}

export function mapRawMyth(raw: RawMyth, index: number): MythItem {
  return {
    id: raw.id,
    index: String(index + 1).padStart(2, '0'),
    title: raw.title,
    claim: raw.claim ?? raw.myth ?? raw.title,
    category: raw.category ?? '系统优化',
    verdict: raw.verdict === 'caution' ? 'caution' : 'refuse',
    severity: raw.risk === 'medium' || raw.risk === '中' ? '中' : '高',
    reality: raw.reality ?? raw.truth ?? '',
    consequence: raw.consequence ?? '',
    alternative: raw.alternative ?? '',
  };
}

export const REAL_TWEAK_DEFINITIONS: TweakDefinition[] = REAL_TWEAKS.map(mapRawTweakToDefinition);
export const REAL_APP_ITEMS: AppItem[] = REAL_APPS.map(mapRawAppToItem);
export const REAL_OPTIMIZE_PRESETS_UI: OptimizePreset[] = REAL_OPTIMIZATION_PRESETS.map(mapRawOptPreset);
export const REAL_MYTH_ITEMS: MythItem[] = REAL_MYTHS.map(mapRawMyth);
