import { invoke } from '@tauri-apps/api/core';
import type {
  AppearanceApplyResult,
  AppearanceConfig,
  AppBootstrap,
  AppsCatalog,
  ApplyPlanOptions,
  ApplyPlanResult,
  InstallProgress,
  InstallResult,
  RestoreAppearanceResult,
  RevertResult,
  Snapshot,
  SnapshotItem,
  SnapshotSource,
  SystemHealth,
  TweakDetection,
  TweakView,
} from '../types';
import {
  APPS_CATALOG,
  STYLE_PRESETS,
  STYLE_PRESET_MAP,
  TWEAK_DEFINITIONS,
  TWEAK_MAP,
  createMockHealth,
  createMockSeedState,
  describeAppearance,
} from '../data/mockData';
import {
  REAL_APP_ITEMS,
  REAL_TWEAK_DEFINITIONS,
  buildDetectTweaksPayload,
  buildThemePresetPayload,
  buildTweakPlanPayload,
  mapBackendSnapshot,
  resolveWingetId,
  type BackendActionResult,
  type BackendSnapshotEntry,
} from './configAdapter';
import { appearanceEquals, clone, delay, uid } from './utils';

/* ------------------------------------------------------------------ */
/*  Runtime detection & storage keys                                   */
/* ------------------------------------------------------------------ */

const MOCK_STORAGE_KEY = 'winkit.mockState.v1';
const TAURI_APPS_STORAGE_KEY = 'winkit.installedApps';

/**
 * True inside a Tauri 2 webview. `@tauri-apps/api` is import-safe in a normal
 * browser, but we only ever call `invoke` when this returns true.
 */
export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/* ------------------------------------------------------------------ */
/*  Public auxiliary types                                             */
/* ------------------------------------------------------------------ */

export interface ThemeProgressEvent {
  percent: number;
  label: string;
  status: 'start' | 'done';
}

export type ThemeProgressHandler = (event: ThemeProgressEvent) => void;

export interface ThemeApplyOptions {
  presetName?: string;
  onProgress?: ThemeProgressHandler;
}

export interface AppearanceState {
  appearance: AppearanceConfig | null;
  appliedPresetId: string | null;
}

export interface RestorePointResult {
  snapshot: Snapshot;
  snapshots: Snapshot[];
}

export interface CreateRestorePointOptions {
  onProgress?: (percent: number, label: string) => void;
}

/* ------------------------------------------------------------------ */
/*  Mock backend state                                                 */
/* ------------------------------------------------------------------ */

interface MockState {
  version: 1;
  appliedTweakIds: string[];
  snapshots: Snapshot[];
  appearance: AppearanceConfig | null;
  appliedPresetId: string | null;
  installedAppIds: string[];
}

let memoryState: MockState | null = null;

const VALID_SOURCES: SnapshotSource[] = ['home', 'optimize', 'advanced', 'beautify', 'manual', 'single'];

function isAppearanceConfig(value: unknown): value is AppearanceConfig {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    (v.taskbarAlignment === 'left' || v.taskbarAlignment === 'center') &&
    (v.taskbarStyle === 'transparent' ||
      v.taskbarStyle === 'acrylic' ||
      v.taskbarStyle === 'blur' ||
      v.taskbarStyle === 'solid') &&
    (v.theme === 'light' || v.theme === 'dark') &&
    (v.accent === 'blue' ||
      v.accent === 'teal' ||
      v.accent === 'violet' ||
      v.accent === 'rose' ||
      v.accent === 'orange' ||
      v.accent === 'slate') &&
    (v.searchBox === 'hidden' || v.searchBox === 'icon' || v.searchBox === 'box') &&
    typeof v.widgets === 'boolean' &&
    (v.wallpaper === 'native' ||
      v.wallpaper === 'sky' ||
      v.wallpaper === 'aurora' ||
      v.wallpaper === 'sand' ||
      v.wallpaper === 'midnight' ||
      v.wallpaper === 'ocean' ||
      v.wallpaper === 'blossom' ||
      v.wallpaper === 'liquid')
  );
}

function normalizeSnapshot(value: unknown): Snapshot | null {
  if (!value || typeof value !== 'object') return null;
  const s = value as Partial<Snapshot>;
  if (typeof s.id !== 'string' || typeof s.title !== 'string' || typeof s.createdAt !== 'string') {
    return null;
  }
  if (s.kind !== 'tweaks' && s.kind !== 'appearance' && s.kind !== 'restore_point') return null;
  const items: SnapshotItem[] = Array.isArray(s.items)
    ? s.items
        .filter(
          (item): item is SnapshotItem =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as SnapshotItem).label === 'string' &&
            typeof (item as SnapshotItem).detail === 'string',
        )
        .map((item) => ({
          id: typeof item.id === 'string' ? item.id : uid('item'),
          label: item.label,
          detail: item.detail,
          tweakId: typeof item.tweakId === 'string' ? item.tweakId : undefined,
        }))
    : [];
  return {
    id: s.id,
    title: s.title,
    createdAt: s.createdAt,
    source: s.source && VALID_SOURCES.includes(s.source) ? s.source : 'optimize',
    kind: s.kind,
    items,
    tweakIds: Array.isArray(s.tweakIds) ? s.tweakIds.filter((id): id is string => typeof id === 'string') : [],
    reverted: Boolean(s.reverted),
    revertedAt: typeof s.revertedAt === 'string' ? s.revertedAt : null,
    appearance: isAppearanceConfig(s.appearance) ? s.appearance : null,
  };
}

function normalizeMockState(raw: unknown): MockState | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<MockState>;
  if (candidate.version !== 1) return null;
  if (!Array.isArray(candidate.appliedTweakIds) || !Array.isArray(candidate.snapshots)) return null;

  const snapshots = candidate.snapshots
    .map(normalizeSnapshot)
    .filter((snapshot): snapshot is Snapshot => snapshot !== null);
  const installed = Array.isArray(candidate.installedAppIds)
    ? candidate.installedAppIds.filter(
        (id): id is string => typeof id === 'string' && APPS_CATALOG.some((app) => app.id === id),
      )
    : [];

  return {
    version: 1,
    appliedTweakIds: candidate.appliedTweakIds.filter(
      (id): id is string => typeof id === 'string' && Boolean(TWEAK_MAP[id]),
    ),
    snapshots,
    appearance: isAppearanceConfig(candidate.appearance) ? candidate.appearance : null,
    appliedPresetId: typeof candidate.appliedPresetId === 'string' ? candidate.appliedPresetId : null,
    installedAppIds: installed,
  };
}

function createFreshState(): MockState {
  return { version: 1, ...createMockSeedState(new Date()) };
}

function persistState(): void {
  if (!memoryState || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(memoryState));
  } catch {
    // Private mode / quota issues should never break the UI; memory still works.
  }
}

function getState(): MockState {
  if (memoryState) return memoryState;
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(MOCK_STORAGE_KEY);
      if (raw) {
        const parsed = normalizeMockState(JSON.parse(raw) as unknown);
        if (parsed) {
          memoryState = parsed;
          return memoryState;
        }
      }
    } catch {
      // Corrupted cache: rebuild from seeds below.
    }
  }
  memoryState = createFreshState();
  persistState();
  return memoryState;
}

/* ------------------------------------------------------------------ */
/*  Mock helpers                                                       */
/* ------------------------------------------------------------------ */

function sortSnapshots(snapshots: Snapshot[]): Snapshot[] {
  return [...snapshots].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

function buildDetections(state: MockState): TweakDetection[] {
  return TWEAK_DEFINITIONS.map((def) => ({
    id: def.id,
    applied: state.appliedTweakIds.includes(def.id),
    supported: true,
    blockReason: null,
  }));
}

function makeTweakItems(ids: string[]): SnapshotItem[] {
  return ids.map((id) => {
    const tweak = TWEAK_MAP[id];
    return {
      id: uid('item'),
      tweakId: id,
      label: tweak.title,
      detail: tweak.benefit,
    };
  });
}

function defaultSnapshotTitle(source: SnapshotSource, tweakIds: string[], custom?: string): string {
  if (custom) return custom;
  const count = tweakIds.length;
  switch (source) {
    case 'home':
      return `小白放心版 · ${count} 项优化`;
    case 'advanced':
      return `高级实验室 · ${count} 项调整`;
    case 'single':
      return count === 1 ? `单项优化 · ${TWEAK_MAP[tweakIds[0]].title}` : `单项优化 · ${count} 项`;
    case 'optimize':
    default:
      return `场景预设 · ${count} 项优化`;
  }
}

function mockAppearanceState(state: MockState): AppearanceState {
  return {
    appearance: state.appearance ? clone(state.appearance) : null,
    appliedPresetId: state.appliedPresetId,
  };
}

function matchPresetId(appearance: AppearanceConfig): string | null {
  const match = STYLE_PRESETS.find((preset) => appearanceEquals(preset.appearance, appearance));
  return match?.id ?? null;
}

/* ------------------------------------------------------------------ */
/*  Tauri invoke helpers                                               */
/* ------------------------------------------------------------------ */

async function invokeDetectTweaks(): Promise<TweakDetection[]> {
  const rules = buildDetectTweaksPayload();
  const raw = await invoke<unknown>('detect_tweaks', { rules });
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry, index): TweakDetection => {
      const row = (entry ?? {}) as Record<string, unknown>;
      const id =
        typeof row.id === 'string'
          ? row.id
          : (REAL_TWEAK_DEFINITIONS[index]?.id ?? TWEAK_DEFINITIONS[index]?.id ?? '');
      const blockReason =
        typeof row.blockReason === 'string'
          ? row.blockReason
          : typeof row.block_reason === 'string'
            ? row.block_reason
            : null;
      return {
        id,
        applied: Boolean(row.applied),
        supported: row.supported !== false,
        blockReason,
      };
    })
    .filter((detection) => detection.id.length > 0);
}

async function invokeGetSnapshots(): Promise<Snapshot[]> {
  const raw = await invoke<Array<BackendSnapshotEntry | Snapshot>>('get_snapshots');
  if (!Array.isArray(raw)) return [];
  const mapped = raw.map((entry) => {
    if ('label' in entry && 'itemCount' in entry) {
      return mapBackendSnapshot(entry as BackendSnapshotEntry);
    }
    return entry as Snapshot;
  });
  return sortSnapshots(mapped);
}

async function invokeAppearanceState(): Promise<AppearanceState> {
  const snapshots = await invokeGetSnapshots();
  const active = snapshots.find((snapshot) => snapshot.kind === 'appearance' && !snapshot.reverted);
  const appearance = active?.appearance && isAppearanceConfig(active.appearance) ? active.appearance : null;
  return {
    appearance,
    appliedPresetId: appearance ? matchPresetId(appearance) : null,
  };
}

/* ------------------------------------------------------------------ */
/*  System health                                                      */
/* ------------------------------------------------------------------ */

interface BackendDiskSummary {
  letter?: string;
  totalGb?: number;
  freeGb?: number;
  mediaType?: string;
}

interface BackendSystemHealth {
  osName?: string;
  osDisplayVersion?: string;
  osBuild?: number;
  osUbr?: number;
  isSupportedWin11?: boolean;
  currentRefreshHz?: number;
  maxRefreshHz?: number;
  isLaptop?: boolean;
  batteryPercent?: number | null;
  isCharging?: boolean | null;
  memoryTotalGb?: number;
  memoryRatedMhz?: number | null;
  memoryConfiguredMhz?: number | null;
  bitlockerStatus?: string;
  activationStatus?: string;
  disks?: BackendDiskSummary[];
}

export function normalizeSystemHealth(raw: unknown): SystemHealth {
  if (raw && typeof raw === 'object' && Array.isArray((raw as SystemHealth).monitors)) {
    return raw as SystemHealth;
  }

  const r = (raw ?? {}) as BackendSystemHealth;
  const buildNum = typeof r.osBuild === 'number' && r.osBuild > 0 ? r.osBuild : 26100;
  const ubr = typeof r.osUbr === 'number' && r.osUbr >= 0 ? r.osUbr : 0;
  const currentHz = typeof r.currentRefreshHz === 'number' && r.currentRefreshHz > 0 ? r.currentRefreshHz : 60;
  const maxHz = typeof r.maxRefreshHz === 'number' && r.maxRefreshHz >= currentHz ? r.maxRefreshHz : currentHz;

  const disks = Array.isArray(r.disks)
    ? r.disks.map((d) => {
        const media = (d.mediaType ?? '').toLowerCase();
        const kind: 'ssd' | 'hdd' = media.includes('hdd') ? 'hdd' : 'ssd';
        const letter = d.letter ?? 'C:';
        return {
          drive: letter,
          label: letter === 'C:' ? '系统盘' : '数据盘',
          totalGb: typeof d.totalGb === 'number' ? d.totalGb : 0,
          freeGb: typeof d.freeGb === 'number' ? d.freeGb : 0,
          kind,
          interface: media.includes('hdd') ? 'SATA' : media.includes('ssd') ? 'NVMe/SSD' : '未知介质',
        };
      })
    : [];

  const ratedMhz = typeof r.memoryRatedMhz === 'number' ? r.memoryRatedMhz : 0;
  const configuredMhz = typeof r.memoryConfiguredMhz === 'number' ? r.memoryConfiguredMhz : ratedMhz;
  const ramXmpEnabled = ratedMhz > 0 && configuredMhz > 0 ? configuredMhz >= ratedMhz : true;

  const bitLockerRaw = (r.bitlockerStatus ?? 'unknown').toLowerCase();
  const bitLocker: SystemHealth['bitLocker'] =
    bitLockerRaw === 'on' ? 'on' : bitLockerRaw === 'partial' ? 'partial' : 'off';

  const actRaw = (r.activationStatus ?? 'unknown').toLowerCase();
  const activation: SystemHealth['activation'] =
    actRaw === 'unactivated' ? 'unactivated' : actRaw === 'notification' ? 'notification' : 'activated';

  const rawOsName = r.osName || 'Windows 11';
  const editionMatch = rawOsName.match(/(Pro|Home|Enterprise|Education|专业版|家庭版|企业版|教育版)/i);

  return {
    osName: 'Windows 11',
    edition: editionMatch ? editionMatch[0] : '',
    displayVersion: r.osDisplayVersion || 'Unknown',
    osBuild: `${buildNum}.${ubr}`,
    buildNumber: buildNum,
    cpu: '已检测（免管理员读取）',
    gpu: '已检测（免管理员读取）',
    monitors: [
      {
        name: '主显示器',
        currentHz,
        maxHz,
        resolution: '当前分辨率',
      },
    ],
    disks,
    deviceType: r.isLaptop ? 'laptop' : 'desktop',
    batteryHealthPercent: typeof r.batteryPercent === 'number' ? r.batteryPercent : null,
    batteryCycleCount: null,
    ramTotalGb: typeof r.memoryTotalGb === 'number' ? r.memoryTotalGb : 0,
    ramType: 'RAM',
    ramSpeedMhz: configuredMhz,
    ramRatedSpeedMhz: ratedMhz,
    ramXmpEnabled,
    bitLocker,
    activation,
    checkedAt: new Date().toISOString(),
    adminRequired: false,
  };
}

export async function getSystemHealth(): Promise<SystemHealth> {
  if (isTauriRuntime()) {
    const raw = await invoke<unknown>('get_system_health');
    return normalizeSystemHealth(raw);
  }
  return createMockHealth(new Date());
}

/* ------------------------------------------------------------------ */
/*  Tweaks                                                             */
/* ------------------------------------------------------------------ */

export function mergeTweaks(detections: TweakDetection[]): TweakView[] {
  const byId = new Map(detections.map((detection) => [detection.id, detection]));
  const definitions = isTauriRuntime() ? REAL_TWEAK_DEFINITIONS : TWEAK_DEFINITIONS;
  return definitions.map((definition) => {
    const detection = byId.get(definition.id);
    return {
      ...definition,
      applied: detection?.applied ?? false,
      supported: detection?.supported ?? true,
      blockReason: detection?.blockReason ?? null,
    };
  });
}

export async function detectTweaks(): Promise<TweakDetection[]> {
  if (isTauriRuntime()) {
    return invokeDetectTweaks();
  }
  return buildDetections(getState());
}

export async function applyTweakPlan(
  tweakIds: string[],
  options: ApplyPlanOptions = {},
): Promise<ApplyPlanResult> {
  const source: SnapshotSource = options.source ?? 'optimize';

  if (isTauriRuntime()) {
    const label = options.title ?? defaultSnapshotTitle(source, tweakIds);
    const { plan, includedIds, skippedIds } = buildTweakPlanPayload(tweakIds, { label });
    if (plan.items.length === 0) {
      throw new Error(
        skippedIds.length > 0
          ? '所选优化项属于引导类或暂不支持自动写入的项目，请查看卡片说明手动操作。'
          : '没有找到可执行的优化项。',
      );
    }

    const result = await invoke<BackendActionResult>('apply_tweak_plan', { plan });
    if (!result?.ok) {
      throw new Error(result?.message || '应用优化计划失败。');
    }

    const [snapshots, detections] = await Promise.all([
      invokeGetSnapshots(),
      invokeDetectTweaks(),
    ]);
    const matched = result.snapshotId
      ? snapshots.find((item) => item.id === result.snapshotId)
      : snapshots[0];
    const snapshot: Snapshot = matched
      ? { ...matched, source, tweakIds: includedIds }
      : {
          id: result.snapshotId ?? uid('snap'),
          title: label,
          createdAt: new Date().toISOString(),
          source,
          kind: 'tweaks',
          items: [],
          tweakIds: includedIds,
          reverted: false,
          revertedAt: null,
        };
    return { snapshot, detections, snapshots };
  }

  const state = getState();
  const uniqueIds = Array.from(new Set(tweakIds)).filter((id) => Boolean(TWEAK_MAP[id]));
  const targetIds = uniqueIds.filter((id) => !state.appliedTweakIds.includes(id));
  if (targetIds.length === 0) {
    throw new Error('这些优化项都已经应用过了，无需重复操作。');
  }

  const totalSteps = targetIds.length + 1;
  const progress = options.onProgress;

  progress?.({
    phase: 'snapshot',
    status: 'start',
    label: '正在创建还原点',
    percent: 3,
  });
  await delay(560);

  const snapshot: Snapshot = {
    id: uid('snap'),
    title: defaultSnapshotTitle(source, targetIds, options.title),
    createdAt: new Date().toISOString(),
    source,
    kind: 'tweaks',
    items: makeTweakItems(targetIds),
    tweakIds: targetIds,
    reverted: false,
    revertedAt: null,
  };
  state.snapshots.unshift(snapshot);

  progress?.({
    phase: 'snapshot',
    status: 'done',
    label: '已创建还原点',
    percent: Math.round((1 / totalSteps) * 100),
  });

  for (let i = 0; i < targetIds.length; i += 1) {
    const tweak = TWEAK_MAP[targetIds[i]];
    progress?.({
      phase: 'tweak',
      status: 'start',
      tweakId: tweak.id,
      label: tweak.title,
      index: i + 1,
      total: targetIds.length,
      percent: Math.round(((i + 1) / totalSteps) * 100),
    });
    await delay(300);
    if (!state.appliedTweakIds.includes(tweak.id)) {
      state.appliedTweakIds.push(tweak.id);
    }
    progress?.({
      phase: 'tweak',
      status: 'done',
      tweakId: tweak.id,
      label: tweak.title,
      index: i + 1,
      total: targetIds.length,
      percent: Math.round(((i + 2) / totalSteps) * 100),
    });
  }

  persistState();
  progress?.({ phase: 'finish', status: 'done', label: '全部完成', percent: 100 });

  return {
    snapshot: clone(snapshot),
    detections: buildDetections(state),
    snapshots: sortSnapshots(state.snapshots),
  };
}

export async function revertTweak(tweakId: string): Promise<RevertResult> {
  if (isTauriRuntime()) {
    await invoke('revert_tweak', { tweakId });
    const [snapshots, detections] = await Promise.all([invokeGetSnapshots(), invokeDetectTweaks()]);
    return {
      revertedTweakIds: [tweakId],
      detections,
      snapshots,
      appearance: null,
      appliedPresetId: null,
    };
  }

  const state = getState();
  const wasApplied = state.appliedTweakIds.includes(tweakId);
  if (wasApplied) {
    state.appliedTweakIds = state.appliedTweakIds.filter((id) => id !== tweakId);
    const now = new Date().toISOString();
    for (const snapshot of state.snapshots) {
      if (
        snapshot.kind === 'tweaks' &&
        !snapshot.reverted &&
        snapshot.tweakIds.length === 1 &&
        snapshot.tweakIds[0] === tweakId
      ) {
        snapshot.reverted = true;
        snapshot.revertedAt = now;
      }
    }
    persistState();
  }

  return {
    revertedTweakIds: wasApplied ? [tweakId] : [],
    detections: buildDetections(state),
    snapshots: sortSnapshots(state.snapshots),
    appearance: state.appearance ? clone(state.appearance) : null,
    appliedPresetId: state.appliedPresetId,
  };
}

/* ------------------------------------------------------------------ */
/*  Snapshots                                                          */
/* ------------------------------------------------------------------ */

export async function getSnapshots(): Promise<Snapshot[]> {
  if (isTauriRuntime()) {
    return invokeGetSnapshots();
  }
  return sortSnapshots(getState().snapshots);
}

export async function revertSnapshot(snapshotId: string): Promise<RevertResult> {
  if (isTauriRuntime()) {
    const snapshotsBefore = await invokeGetSnapshots();
    const target = snapshotsBefore.find((snapshot) => snapshot.id === snapshotId);
    if (!target) {
      throw new Error('未找到对应的还原点，可能已经被还原过了。');
    }
    if (target.kind === 'restore_point') {
      return {
        snapshotId,
        revertedTweakIds: [],
        detections: await invokeDetectTweaks(),
        snapshots: snapshotsBefore,
        appearance: null,
        appliedPresetId: null,
      };
    }
    if (target.kind === 'appearance') {
      const result = await invoke<BackendActionResult>('restore_default_appearance');
      if (result && result.ok === false) {
        throw new Error(result.message || '恢复默认外观失败。');
      }
      const [snapshots, detections] = await Promise.all([invokeGetSnapshots(), invokeDetectTweaks()]);
      return {
        snapshotId,
        revertedTweakIds: [],
        detections,
        snapshots,
        appearance: null,
        appliedPresetId: null,
      };
    }
    const result = await invoke<BackendActionResult>('revert_snapshot', { snapshotId });
    if (result && result.ok === false) {
      throw new Error(result.message || '回滚快照失败。');
    }
    const [snapshots, detections] = await Promise.all([invokeGetSnapshots(), invokeDetectTweaks()]);
    return {
      snapshotId,
      revertedTweakIds: target.tweakIds,
      detections,
      snapshots,
      appearance: null,
      appliedPresetId: null,
    };
  }

  const state = getState();
  const target = state.snapshots.find((snapshot) => snapshot.id === snapshotId);
  if (!target) {
    throw new Error('未找到对应的还原点，可能已经被还原过了。');
  }

  const currentSnapshot = (): Snapshot[] => sortSnapshots(state.snapshots);
  const currentAppearance = state.appearance ? clone(state.appearance) : null;

  if (target.reverted || target.kind === 'restore_point') {
    return {
      snapshotId,
      revertedTweakIds: [],
      detections: buildDetections(state),
      snapshots: currentSnapshot(),
      appearance: currentAppearance,
      appliedPresetId: state.appliedPresetId,
    };
  }

  const now = new Date().toISOString();

  if (target.kind === 'appearance') {
    for (const snapshot of state.snapshots) {
      if (snapshot.kind === 'appearance' && !snapshot.reverted) {
        snapshot.reverted = true;
        snapshot.revertedAt = now;
      }
    }
    state.appearance = null;
    state.appliedPresetId = null;
    persistState();
    return {
      snapshotId,
      revertedTweakIds: [],
      detections: buildDetections(state),
      snapshots: currentSnapshot(),
      appearance: null,
      appliedPresetId: null,
    };
  }

  // Tweaks snapshot: only switch off IDs that are not also held by another active snapshot.
  const otherActiveTweaks = new Set<string>();
  for (const snapshot of state.snapshots) {
    if (snapshot.id === target.id || snapshot.reverted || snapshot.kind !== 'tweaks') continue;
    for (const id of snapshot.tweakIds) otherActiveTweaks.add(id);
  }
  const revertedTweakIds = target.tweakIds.filter((id) => !otherActiveTweaks.has(id));
  state.appliedTweakIds = state.appliedTweakIds.filter((id) => !revertedTweakIds.includes(id));
  target.reverted = true;
  target.revertedAt = now;
  persistState();

  return {
    snapshotId,
    revertedTweakIds,
    detections: buildDetections(state),
    snapshots: currentSnapshot(),
    appearance: null,
    appliedPresetId: null,
  };
}

export async function createRestorePoint(
  label = '手动还原点',
  options: CreateRestorePointOptions = {},
): Promise<RestorePointResult> {
  if (isTauriRuntime()) {
    const raw = await invoke<{
      snapshot?: BackendSnapshotEntry | Snapshot;
      snapshots?: Array<BackendSnapshotEntry | Snapshot>;
    } & Partial<BackendSnapshotEntry & Snapshot>>('create_restore_point', { label });
    const rawSnap = raw.snapshot ?? (typeof raw.id === 'string' ? raw : null);
    if (!rawSnap) throw new Error('系统没有返回还原点信息。');
    const normalize = (entry: BackendSnapshotEntry | Snapshot | Partial<BackendSnapshotEntry & Snapshot>): Snapshot =>
      'label' in entry && 'itemCount' in entry
        ? mapBackendSnapshot(entry as BackendSnapshotEntry)
        : (entry as Snapshot);
    const snapshot = normalize(rawSnap);
    const snapshots = Array.isArray(raw.snapshots)
      ? sortSnapshots(raw.snapshots.map(normalize))
      : await invokeGetSnapshots();
    return { snapshot, snapshots };
  }

  options.onProgress?.(16, '正在准备系统还原点…');
  await delay(460);
  options.onProgress?.(68, '正在写入还原点记录…');
  await delay(420);

  const state = getState();
  const snapshot: Snapshot = {
    id: uid('snap'),
    title: label,
    createdAt: new Date().toISOString(),
    source: 'manual',
    kind: 'restore_point',
    items: [],
    tweakIds: [],
    reverted: false,
    revertedAt: null,
  };
  state.snapshots.unshift(snapshot);
  persistState();
  options.onProgress?.(100, '还原点已创建');
  return { snapshot: clone(snapshot), snapshots: sortSnapshots(state.snapshots) };
}

/* ------------------------------------------------------------------ */
/*  Desktop appearance                                                 */
/* ------------------------------------------------------------------ */

export async function getAppearanceState(): Promise<AppearanceState> {
  if (isTauriRuntime()) {
    return invokeAppearanceState();
  }
  return mockAppearanceState(getState());
}

export async function applyThemePreset(
  presetId: string,
  appearance: AppearanceConfig,
  options: ThemeApplyOptions = {},
): Promise<AppearanceApplyResult> {
  if (isTauriRuntime()) {
    const preset = buildThemePresetPayload(presetId, appearance);
    const result = await invoke<BackendActionResult>('apply_theme_preset', { preset });
    if (result && result.ok === false) {
      throw new Error(result.message || '应用桌面风格失败。');
    }
    const snapshots = await invokeGetSnapshots();
    const presetName =
      options.presetName ??
      (presetId === 'custom' ? '自定义风格' : (STYLE_PRESET_MAP[presetId]?.name ?? '自定义风格'));
    const snapshot: Snapshot = {
      id: result?.snapshotId ?? uid('snap'),
      title: `桌面风格 · ${presetName}`,
      createdAt: new Date().toISOString(),
      source: 'beautify',
      kind: 'appearance',
      items: describeAppearance(appearance),
      tweakIds: [],
      reverted: false,
      revertedAt: null,
      appearance: clone(appearance),
    };
    return {
      snapshot,
      appearance: clone(appearance),
      appliedPresetId: presetId,
      snapshots,
    };
  }

  const state = getState();
  const progress = options.onProgress;
  const nextAppearance = clone(appearance);
  const presetName =
    options.presetName ??
    (presetId === 'custom' ? '自定义风格' : (STYLE_PRESET_MAP[presetId]?.name ?? '自定义风格'));

  const stages: Array<{ label: string; start: number; end: number; wait: number }> = [
    { label: '保存当前外观为还原点', start: 6, end: 30, wait: 340 },
    { label: '写入任务栏、主题与强调色', start: 42, end: 74, wait: 460 },
    { label: '刷新桌面与资源管理器', start: 84, end: 100, wait: 420 },
  ];

  for (const stage of stages) {
    progress?.({ percent: stage.start, label: stage.label, status: 'start' });
    await delay(stage.wait);
    progress?.({ percent: stage.end, label: stage.label, status: 'done' });
  }

  const now = new Date().toISOString();
  for (const snapshot of state.snapshots) {
    if (snapshot.kind === 'appearance' && !snapshot.reverted) {
      snapshot.reverted = true;
      snapshot.revertedAt = now;
    }
  }

  const snapshot: Snapshot = {
    id: uid('snap'),
    title: `桌面风格 · ${presetName}`,
    createdAt: now,
    source: 'beautify',
    kind: 'appearance',
    items: describeAppearance(nextAppearance),
    tweakIds: [],
    reverted: false,
    revertedAt: null,
    appearance: nextAppearance,
  };
  state.snapshots.unshift(snapshot);
  state.appearance = nextAppearance;
  state.appliedPresetId = presetId;
  persistState();

  return {
    snapshot: clone(snapshot),
    appearance: clone(nextAppearance),
    appliedPresetId: presetId,
    snapshots: sortSnapshots(state.snapshots),
  };
}

export async function restoreDefaultAppearance(
  onProgress?: ThemeProgressHandler,
): Promise<RestoreAppearanceResult> {
  if (isTauriRuntime()) {
    const result = await invoke<BackendActionResult>('restore_default_appearance');
    if (result && result.ok === false) {
      throw new Error(result.message || '恢复默认外观失败。');
    }
    const snapshots = await invokeGetSnapshots();
    return { snapshot: null, appearance: null, appliedPresetId: null, snapshots };
  }

  const state = getState();
  const stages: Array<{ label: string; start: number; end: number; wait: number }> = [
    { label: '保存当前外观为还原点', start: 8, end: 28, wait: 300 },
    { label: '恢复任务栏、主题与强调色', start: 40, end: 74, wait: 420 },
    { label: '刷新桌面与资源管理器', start: 84, end: 100, wait: 380 },
  ];

  for (const stage of stages) {
    onProgress?.({ percent: stage.start, label: stage.label, status: 'start' });
    await delay(stage.wait);
    onProgress?.({ percent: stage.end, label: stage.label, status: 'done' });
  }

  const now = new Date().toISOString();
  let latest: Snapshot | null = null;
  for (const snapshot of state.snapshots) {
    if (snapshot.kind === 'appearance' && !snapshot.reverted) {
      snapshot.reverted = true;
      snapshot.revertedAt = now;
      latest = snapshot;
    }
  }
  state.appearance = null;
  state.appliedPresetId = null;
  persistState();

  return {
    snapshot: latest,
    appearance: null,
    appliedPresetId: null,
    snapshots: sortSnapshots(state.snapshots),
  };
}

/* ------------------------------------------------------------------ */
/*  Winget app hub                                                     */
/* ------------------------------------------------------------------ */

function loadTauriInstalledApps(): string[] {
  try {
    const raw = window.localStorage.getItem(TAURI_APPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (id): id is string => typeof id === 'string' && APPS_CATALOG.some((app) => app.id === id),
    );
  } catch {
    return [];
  }
}

function markTauriAppInstalled(appId: string): void {
  const next = Array.from(new Set([...loadTauriInstalledApps(), appId]));
  try {
    window.localStorage.setItem(TAURI_APPS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // best-effort cache only
  }
}

export async function getAppsCatalog(): Promise<AppsCatalog> {
  if (isTauriRuntime()) {
    return { apps: clone(REAL_APP_ITEMS), installedIds: loadTauriInstalledApps() };
  }
  const state = getState();
  return { apps: clone(APPS_CATALOG), installedIds: [...state.installedAppIds] };
}

export async function installWingetApp(
  appId: string,
  onProgress?: (progress: InstallProgress) => void,
): Promise<InstallResult> {
  const realWingetId = resolveWingetId(appId);
  const app =
    REAL_APP_ITEMS.find((item) => item.id === appId) ??
    APPS_CATALOG.find((item) => item.id === appId);
  if (!app && !realWingetId) {
    throw new Error('没有在精选清单里找到这款应用。');
  }

  if (isTauriRuntime()) {
    const wingetId = realWingetId ?? app?.wingetId ?? '';
    if (!wingetId) {
      throw new Error(`「${app?.name ?? appId}」暂未提供 Winget 包 ID，请通过官方链接下载。`);
    }
    onProgress?.({ appId, percent: 6, stage: '正在连接 Winget 源…' });
    const result = await invoke<BackendActionResult>('install_winget_app', { wingetId });
    if (result && result.ok === false) {
      throw new Error(result.message || `Winget 安装 ${wingetId} 失败。`);
    }
    markTauriAppInstalled(appId);
    onProgress?.({ appId, percent: 100, stage: '安装完成' });
    return { appId, installed: true };
  }

  if (!app) {
    throw new Error('没有在精选清单里找到这款应用。');
  }

  const state = getState();
  if (state.installedAppIds.includes(appId)) {
    onProgress?.({ appId, percent: 100, stage: '已安装' });
    return { appId, installed: true };
  }

  const stages: Array<{ percent: number; stage: string; wait: number }> = [
    { percent: 8, stage: '正在连接 Winget 源…', wait: 320 },
    { percent: 24, stage: `正在解析 ${app.name} 的官方包信息…`, wait: 380 },
    { percent: 52, stage: `正在下载 ${app.name}（${app.sizeMb} MB）…`, wait: 620 },
    { percent: 78, stage: '正在校验签名并安装…', wait: 520 },
    { percent: 94, stage: '正在写入开始菜单快捷方式…', wait: 320 },
    { percent: 100, stage: '安装完成', wait: 180 },
  ];

  for (const stage of stages) {
    onProgress?.({ appId, percent: stage.percent, stage: stage.stage });
    await delay(stage.wait);
  }

  if (!state.installedAppIds.includes(appId)) {
    state.installedAppIds.push(appId);
    persistState();
  }
  return { appId, installed: true };
}

/* ------------------------------------------------------------------ */
/*  App bootstrap + demo reset                                         */
/* ------------------------------------------------------------------ */

export async function bootstrap(): Promise<AppBootstrap> {
  const [detections, snapshots, health, appearanceState, catalog] = await Promise.all([
    detectTweaks(),
    getSnapshots(),
    getSystemHealth(),
    getAppearanceState(),
    getAppsCatalog(),
  ]);
  return {
    tweaks: mergeTweaks(detections),
    snapshots,
    health,
    appearance: appearanceState.appearance,
    appliedPresetId: appearanceState.appliedPresetId,
    apps: catalog.apps,
    installedAppIds: catalog.installedIds,
  };
}

export function resetDemoData(): void {
  memoryState = null;
  try {
    window.localStorage.removeItem(MOCK_STORAGE_KEY);
    window.localStorage.removeItem(TAURI_APPS_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/** Unified export object for callers that prefer a namespace-style API. */
export const winkitApi = {
  isTauriRuntime,
  bootstrap,
  getSystemHealth,
  detectTweaks,
  mergeTweaks,
  applyTweakPlan,
  revertTweak,
  revertSnapshot,
  createRestorePoint,
  getSnapshots,
  getAppearanceState,
  applyThemePreset,
  restoreDefaultAppearance,
  getAppsCatalog,
  installWingetApp,
  resetDemoData,
};
