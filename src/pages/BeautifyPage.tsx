import { useMemo, useState, type CSSProperties } from 'react';
import {
  AudioLines,
  Check,
  CircleCheck,
  Clock,
  Eye,
  ExternalLink,
  Info,
  LoaderCircle,
  Monitor,
  Moon,
  Music2,
  RotateCcw,
  Sparkles,
  Star,
  Sun,
  Timer,
  type LucideIcon,
} from 'lucide-react';
import { MiniDesktopPreview } from '../components/beautify/MiniDesktopPreview';
import { Badge } from '../components/ui/Badge';
import { Switch } from '../components/ui/Switch';
import { useToast } from '../components/ui/Toast';
import {
  DEFAULT_APPEARANCE,
  DEFAULT_LUME_WIDGETS,
  DESKTOP_ACCENTS,
  STYLE_PRESET_MAP,
  STYLE_PRESETS,
} from '../data/mockData';
import {
  applyThemePreset,
  isTauriRuntime,
  restoreDefaultAppearance,
  type ThemeProgressHandler,
} from '../lib/winkitApi';
import { appearanceEquals, clone, errorMessage } from '../lib/utils';
import type {
  AppearanceApplyResult,
  AppearanceConfig,
  LumeWidgetConfig,
  RestoreAppearanceResult,
  SearchBoxStyle,
  StylePreset,
  TaskbarStyle,
} from '../types';

const TASKBAR_STYLES: Array<{ value: TaskbarStyle; label: string }> = [
  { value: 'transparent', label: '透明' },
  { value: 'acrylic', label: '亚克力' },
  { value: 'blur', label: '模糊' },
  { value: 'solid', label: '纯色' },
];

const SEARCH_OPTIONS: Array<{ value: SearchBoxStyle; label: string }> = [
  { value: 'icon', label: '图标' },
  { value: 'box', label: '搜索框' },
  { value: 'hidden', label: '隐藏' },
];

type CompareMode = 'preview' | 'native';
type LumeWidgetKey = keyof LumeWidgetConfig;

const LUME_WIDGET_OPTIONS: Array<{
  key: LumeWidgetKey;
  label: string;
  hint: string;
  icon: LucideIcon;
}> = [
  {
    key: 'dynamicIsland',
    label: '顶部灵动岛',
    hint: '紧凑药丸 · 音乐波形 / 文件暂存提示',
    icon: AudioLines,
  },
  {
    key: 'glassClock',
    label: '玻璃时钟 & 日历',
    hint: '大时钟 + 一周日期玻璃卡',
    icon: Clock,
  },
  {
    key: 'pomodoro',
    label: '番茄钟 / 待办',
    hint: '25:00 专注环 + 两条今日待办',
    icon: Timer,
  },
  {
    key: 'musicStrip',
    label: 'SMTC 音乐播放条',
    hint: '上一首 / 播放 / 下一首 + 进度条',
    icon: Music2,
  },
];

interface BeautifyPageProps {
  appliedAppearance: AppearanceConfig | null;
  appliedPresetId: string | null;
  onAppearanceApplied: (result: AppearanceApplyResult) => void;
  onAppearanceRestored: (result: RestoreAppearanceResult) => void;
}

function resolvePresetId(presetId: string | null): string | null {
  return presetId && STYLE_PRESET_MAP[presetId] ? presetId : null;
}

function lumeOfPreset(presetId: string | null): LumeWidgetConfig {
  const preset = presetId ? STYLE_PRESET_MAP[presetId] : null;
  return { ...(preset?.lumeWidgets ?? DEFAULT_LUME_WIDGETS) };
}

function accentNameOf(id: AppearanceConfig['accent']): string {
  return DESKTOP_ACCENTS.find((accent) => accent.id === id)?.name ?? '海湾蓝';
}

export function BeautifyPage({
  appliedAppearance,
  appliedPresetId,
  onAppearanceApplied,
  onAppearanceRestored,
}: BeautifyPageProps) {
  const toast = useToast();
  const isTauri = isTauriRuntime();

  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(() =>
    resolvePresetId(appliedPresetId),
  );
  const [draft, setDraft] = useState<AppearanceConfig>(() =>
    clone(appliedAppearance ?? DEFAULT_APPEARANCE),
  );
  const [lumeWidgets, setLumeWidgets] = useState<LumeWidgetConfig>(() =>
    lumeOfPreset(resolvePresetId(appliedPresetId)),
  );
  const [compareMode, setCompareMode] = useState<CompareMode>('preview');
  const [holdingNative, setHoldingNative] = useState(false);
  const [applying, setApplying] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [progress, setProgress] = useState<{ percent: number; label: string } | null>(null);

  const busy = applying || restoring;
  const draftIsNative = appearanceEquals(draft, DEFAULT_APPEARANCE);
  const matchesApplied = appearanceEquals(draft, appliedAppearance ?? DEFAULT_APPEARANCE);
  const canApply = !busy && !draftIsNative && !matchesApplied;
  const canRestore = !busy && appliedAppearance !== null;

  const matchedPreset = useMemo(
    () => STYLE_PRESETS.find((preset) => appearanceEquals(preset.appearance, draft)) ?? null,
    [draft],
  );

  const selectedPreset = selectedPresetId ? STYLE_PRESET_MAP[selectedPresetId] : null;
  const tweakedFromSelected = Boolean(
    selectedPreset && !appearanceEquals(selectedPreset.appearance, draft),
  );
  const showNative = compareMode === 'native' || holdingNative;
  const displayedAppearance = showNative ? DEFAULT_APPEARANCE : draft;

  const draftTitle = tweakedFromSelected
    ? `${selectedPreset?.name ?? ''} · 已微调`
    : matchedPreset
      ? matchedPreset.name
      : draftIsNative
        ? 'Windows 11 原生外观'
        : '自定义风格';

  const draftDescription = tweakedFromSelected
    ? '正在实时预览你的手动调整；点“应用这套调整”才会写入系统并创建还原点。'
    : matchedPreset
      ? `${matchedPreset.tagline} · ${matchedPreset.tags.join(' / ')}`
      : draftIsNative
        ? '居中任务栏 · 柔和模糊 · 浅色 · 海湾蓝 · 完整搜索框 · 开启小组件'
        : '在控制面板里继续调整，或点选左侧任意一套预设。';

  const appliedName = appliedAppearance
    ? appliedPresetId && STYLE_PRESET_MAP[appliedPresetId]
      ? STYLE_PRESET_MAP[appliedPresetId].name
      : '自定义风格'
    : 'Windows 原生外观';

  const selectPreset = (preset: StylePreset) => {
    if (busy) return;
    setSelectedPresetId(preset.id);
    setDraft(clone(preset.appearance));
    setLumeWidgets({ ...(preset.lumeWidgets ?? DEFAULT_LUME_WIDGETS) });
    setCompareMode('preview');
    setHoldingNative(false);
  };

  const updateDraft = <K extends keyof AppearanceConfig>(key: K, value: AppearanceConfig[K]) => {
    if (busy) return;
    setDraft((previous) => ({ ...previous, [key]: value }));
    setCompareMode('preview');
  };

  const updateLumeWidget = (key: LumeWidgetKey, value: boolean) => {
    if (busy) return;
    setLumeWidgets((previous) => ({ ...previous, [key]: value }));
    setCompareMode('preview');
  };

  const handleApply = async () => {
    if (!canApply) return;
    setApplying(true);
    setCompareMode('preview');
    setHoldingNative(false);
    setProgress({ percent: 6, label: '正在准备应用桌面风格…' });

    const presetId = matchedPreset?.id ?? 'custom';
    const presetName = matchedPreset?.name ?? '自定义风格';
    const onProgress: ThemeProgressHandler | undefined = isTauri
      ? undefined
      : (event) => {
          setProgress({
            percent: event.percent,
            label: event.percent >= 100 ? '桌面风格已生效' : event.label,
          });
        };

    try {
      const result = await applyThemePreset(presetId, draft, { presetName, onProgress });
      onAppearanceApplied(result);
      setDraft(clone(result.appearance));
      setSelectedPresetId(matchedPreset?.id ?? null);
      toast.success(
        '桌面风格已应用',
        `已保存还原点「${result.snapshot.title}」，不满意随时可以恢复 Windows 原生外观。`,
      );
    } catch (error) {
      toast.danger('桌面风格应用失败', errorMessage(error));
    } finally {
      setApplying(false);
      setProgress(null);
    }
  };

  const handleRestore = async () => {
    if (!canRestore) return;
    setRestoring(true);
    setCompareMode('preview');
    setHoldingNative(false);
    setProgress({ percent: 6, label: '正在恢复 Windows 原生外观…' });

    const onProgress: ThemeProgressHandler | undefined = isTauri
      ? undefined
      : (event) => {
          setProgress({
            percent: event.percent,
            label: event.percent >= 100 ? '已恢复 Windows 原生外观' : event.label,
          });
        };

    try {
      const result = await restoreDefaultAppearance(onProgress);
      onAppearanceRestored(result);
      setDraft(clone(DEFAULT_APPEARANCE));
      setLumeWidgets({ ...DEFAULT_LUME_WIDGETS });
      setSelectedPresetId(null);
      toast.success('已恢复 Windows 原生外观', '任务栏、主题与强调色都回到了 Windows 11 默认样式。');
    } catch (error) {
      toast.danger('恢复原生外观失败', errorMessage(error));
    } finally {
      setRestoring(false);
      setProgress(null);
    }
  };

  const primaryLabel = applying
    ? '正在应用…'
    : restoring
      ? '正在恢复…'
      : draftIsNative
        ? '原生外观无需应用'
        : matchesApplied
          ? '当前方案已应用'
          : appliedAppearance
            ? '应用这套调整'
            : '应用这套风格';

  return (
    <div className="page beautify-page">
      <header className="page-header">
        <div>
          <div className="page-eyebrow">
            <Sparkles size={13} aria-hidden="true" />
            7 套预设 · 实时预览 · 随时还原原生
          </div>
          <h1 className="page-title">桌面美化</h1>
          <p className="page-subtitle">
            选一套喜欢的风格，右侧会立刻变成你的桌面。任务栏位置、材质、主题色、搜索框和小组件都能随手微调，应用前自动保存还原点。
          </p>
        </div>
        <div className="page-header__actions">
          <Badge tone={appliedAppearance ? 'success' : 'neutral'} dot>
            当前：{appliedName}
          </Badge>
        </div>
      </header>

      <div className="beautify-layout">
        <div className="beautify-left">
          <div className="preset-picker" role="group" aria-label="桌面风格预设">
            {STYLE_PRESETS.map((preset) => {
              const selected = selectedPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className="style-card"
                  aria-pressed={selected}
                  disabled={busy}
                  onClick={() => selectPreset(preset)}
                >
                  <div className="style-card__thumb">
                    <MiniDesktopPreview
                      appearance={preset.appearance}
                      variant="thumb"
                      lumeWidgets={preset.lumeWidgets ?? DEFAULT_LUME_WIDGETS}
                    />
                    {selected ? (
                      <span className="style-card__selected" aria-hidden="true">
                        <Check size={13} strokeWidth={2.8} />
                      </span>
                    ) : null}
                    {preset.featured ? (
                      <span className="style-card__featured">
                        <Star size={10} fill="currentColor" aria-hidden="true" />
                        {preset.highlight ?? '推荐'}
                      </span>
                    ) : null}
                  </div>

                  <div className="style-card__body">
                    <div className="style-card__title-row">
                      <span className="style-card__name">{preset.name}</span>
                      <span className="style-card__vibe">{preset.vibe}</span>
                    </div>
                    <span className="style-card__tagline">{preset.tagline}</span>
                    <span className="style-card__desc line-clamp-2">{preset.description}</span>
                    <div className="style-card__tags">
                      {preset.tags.map((tag) => (
                        <span className="tag" key={tag}>
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="beautify-tip">
            <Info size={15} aria-hidden="true" />
            <span>
              <strong>先预览，再应用。</strong>
              修改右侧任意选项都会实时反映到迷你桌面里；只有点“应用”才会真正写入系统，并且会先创建还原点。
            </span>
          </div>
        </div>

        <div className="preview-column">
          <section className="card preview-card" aria-labelledby="live-preview-title">
            <div className="preview-head">
              <div className="preview-title">
                <span className="live-dot" aria-hidden="true" />
                <h2 id="live-preview-title" className="preview-title__text">
                  实时预览
                </h2>
                <span className="preview-title__hint">Live Preview</span>
              </div>

              <div className="segmented segmented--sm" role="group" aria-label="前后对比模式">
                <button
                  type="button"
                  className="segmented__item"
                  aria-pressed={compareMode === 'preview'}
                  onClick={() => setCompareMode('preview')}
                >
                  <Eye size={12} aria-hidden="true" />
                  预览效果
                </button>
                <button
                  type="button"
                  className="segmented__item"
                  aria-pressed={compareMode === 'native'}
                  onClick={() => setCompareMode('native')}
                >
                  <Monitor size={12} aria-hidden="true" />
                  Windows 原生
                </button>
              </div>
            </div>

            <div className="preview-stage">
              <MiniDesktopPreview
                appearance={displayedAppearance}
                variant="live"
                lumeWidgets={showNative ? DEFAULT_LUME_WIDGETS : lumeWidgets}
              />

              {busy ? (
                <div className="preview-stage__busy" role="status" aria-live="polite">
                  <LoaderCircle size={22} className="spin-icon" aria-hidden="true" />
                  <span>{progress?.label ?? (restoring ? '正在恢复原生外观…' : '正在应用桌面风格…')}</span>
                  <div className="preview-busy-progress" aria-hidden="true">
                    <span style={{ width: `${progress?.percent ?? 40}%` }} />
                  </div>
                  <span className="tabular text-[11.5px] opacity-85">{progress?.percent ?? 40}%</span>
                </div>
              ) : null}
            </div>

            <div className="preview-caption">
              <div className="preview-caption__main">
                <div className="preview-caption__name">
                  {showNative ? 'Windows 11 原生外观' : draftTitle}
                  {showNative ? (
                    <Badge tone="neutral">Before / After 对比中</Badge>
                  ) : selectedPresetId && selectedPresetId === appliedPresetId && !tweakedFromSelected ? (
                    <Badge tone="success" dot>
                      已应用到桌面
                    </Badge>
                  ) : tweakedFromSelected ? (
                    <Badge tone="warning">未应用的微调</Badge>
                  ) : null}
                </div>
                <div className="preview-caption__desc" title={showNative ? 'Windows 11 默认外观' : draftDescription}>
                  {showNative
                    ? '居中任务栏 · 柔和模糊 · 浅色 · 海湾蓝 · 完整搜索框 · 开启小组件'
                    : draftDescription}
                </div>
              </div>

              <button
                type="button"
                className="btn btn--secondary btn--sm hold-compare"
                data-active={holdingNative ? 'true' : undefined}
                disabled={busy || compareMode === 'native'}
                title={
                  compareMode === 'native'
                    ? '当前已切换到“Windows 原生”'
                    : '按住查看 Windows 原生外观，松开回到当前方案'
                }
                onPointerDown={(event) => {
                  event.preventDefault();
                  try {
                    event.currentTarget.setPointerCapture(event.pointerId);
                  } catch {
                    // Pointer capture is a nice-to-have; leave/up handlers still reset.
                  }
                  setHoldingNative(true);
                }}
                onPointerUp={() => setHoldingNative(false)}
                onPointerLeave={() => setHoldingNative(false)}
                onPointerCancel={() => setHoldingNative(false)}
                onBlur={() => setHoldingNative(false)}
                onKeyDown={(event) => {
                  if (event.key === ' ' || event.key === 'Enter') {
                    event.preventDefault();
                    setHoldingNative(true);
                  }
                }}
                onKeyUp={(event) => {
                  if (event.key === ' ' || event.key === 'Enter') {
                    event.preventDefault();
                    setHoldingNative(false);
                  }
                }}
              >
                <Eye size={13} aria-hidden="true" />
                {holdingNative ? '正在看原生…' : '按住对比原生'}
              </button>
            </div>

            <div className="preview-controls">
              <div className="control-row">
                <span className="control-row__label">任务栏图标</span>
                <div className="segmented segmented--sm" role="group" aria-label="任务栏图标对齐方式">
                  <button
                    type="button"
                    className="segmented__item"
                    aria-pressed={draft.taskbarAlignment === 'left'}
                    disabled={busy}
                    onClick={() => updateDraft('taskbarAlignment', 'left')}
                  >
                    靠左
                  </button>
                  <button
                    type="button"
                    className="segmented__item"
                    aria-pressed={draft.taskbarAlignment === 'center'}
                    disabled={busy}
                    onClick={() => updateDraft('taskbarAlignment', 'center')}
                  >
                    居中
                  </button>
                </div>
              </div>

              <div className="control-row">
                <span className="control-row__label">任务栏材质</span>
                <div className="segmented segmented--sm segmented--wrap" role="group" aria-label="任务栏材质">
                  {TASKBAR_STYLES.map((style) => (
                    <button
                      key={style.value}
                      type="button"
                      className="segmented__item"
                      aria-pressed={draft.taskbarStyle === style.value}
                      disabled={busy}
                      onClick={() => updateDraft('taskbarStyle', style.value)}
                    >
                      {style.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="control-row">
                <span className="control-row__label">桌面主题</span>
                <div className="segmented segmented--sm" role="group" aria-label="桌面深浅色主题">
                  <button
                    type="button"
                    className="segmented__item"
                    aria-pressed={draft.theme === 'light'}
                    disabled={busy}
                    onClick={() => updateDraft('theme', 'light')}
                  >
                    <Sun size={12} aria-hidden="true" />
                    浅色
                  </button>
                  <button
                    type="button"
                    className="segmented__item"
                    aria-pressed={draft.theme === 'dark'}
                    disabled={busy}
                    onClick={() => updateDraft('theme', 'dark')}
                  >
                    <Moon size={12} aria-hidden="true" />
                    深色
                  </button>
                </div>
              </div>

              <div className="control-row">
                <span className="control-row__label">强调色</span>
                <div className="accent-swatches" role="group" aria-label="桌面强调色">
                  {DESKTOP_ACCENTS.map((accent) => (
                    <button
                      key={accent.id}
                      type="button"
                      className="accent-swatch"
                      style={{ '--swatch': accent.color } as CSSProperties}
                      aria-label={`强调色：${accent.name}`}
                      aria-pressed={draft.accent === accent.id}
                      title={accent.name}
                      disabled={busy}
                      onClick={() => updateDraft('accent', accent.id)}
                    >
                      {draft.accent === accent.id ? (
                        <Check size={12} strokeWidth={2.8} aria-hidden="true" />
                      ) : null}
                    </button>
                  ))}
                </div>
              </div>

              <div className="control-row">
                <span className="control-row__label">搜索框</span>
                <div className="segmented segmented--sm" role="group" aria-label="任务栏搜索框样式">
                  {SEARCH_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className="segmented__item"
                      aria-pressed={draft.searchBox === option.value}
                      disabled={busy}
                      onClick={() => updateDraft('searchBox', option.value)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="control-row">
                <div>
                  <div className="control-row__label">桌面小组件</div>
                  <div className="control-row__hint">右上角的天气与时钟卡片</div>
                </div>
                <div className="widgets-control">
                  <span className="widgets-control__state">{draft.widgets ? '开启' : '关闭'}</span>
                  <Switch
                    checked={draft.widgets}
                    onChange={(next) => updateDraft('widgets', next)}
                    label="桌面小组件"
                    disabled={busy}
                  />
                </div>
              </div>

              <div className="lume-controls">
                <div className="lume-controls__head">
                  <div>
                    <div className="control-row__label lume-controls__title">
                      <Sparkles size={13} aria-hidden="true" />
                      Lume 灵动组件
                    </div>
                    <div className="control-row__hint">
                      纯 CSS 预览，用来试看桌面氛围，不会写入 Windows。
                    </div>
                  </div>
                  <span className="tag tag--accent">仅预览</span>
                </div>

                <div className="lume-controls__rows">
                  {LUME_WIDGET_OPTIONS.map((option) => {
                    const Icon = option.icon;
                    return (
                      <div className="lume-control-row" key={option.key}>
                        <div className="lume-control-row__main">
                          <span className="lume-control-row__icon" aria-hidden="true">
                            <Icon size={14} strokeWidth={1.9} />
                          </span>
                          <div>
                            <div className="control-row__label lume-control-row__label">
                              {option.label}
                            </div>
                            <div className="control-row__hint">{option.hint}</div>
                          </div>
                        </div>
                        <Switch
                          checked={lumeWidgets[option.key]}
                          onChange={(next) => updateLumeWidget(option.key, next)}
                          label={option.label}
                          disabled={busy}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="preview-actions">
              <div className="preview-actions__row">
                <button
                  type="button"
                  className="btn btn--primary btn--lg btn--block"
                  disabled={!canApply}
                  onClick={() => void handleApply()}
                >
                  {applying ? (
                    <LoaderCircle size={16} className="spin-icon" aria-hidden="true" />
                  ) : matchesApplied && !draftIsNative ? (
                    <Check size={16} aria-hidden="true" />
                  ) : (
                    <Sparkles size={16} aria-hidden="true" />
                  )}
                  {primaryLabel}
                </button>
              </div>
              <button
                type="button"
                className="btn btn--secondary btn--block"
                disabled={!canRestore}
                title={appliedAppearance ? '恢复 Windows 11 默认任务栏、主题与强调色' : '当前已是 Windows 原生外观'}
                onClick={() => void handleRestore()}
              >
                <RotateCcw size={15} aria-hidden="true" />
                {restoring ? '正在恢复原生外观…' : '恢复 Windows 原生外观'}
              </button>
              <div className="preview-status-line">
                {appliedAppearance ? (
                  <CircleCheck size={13} aria-hidden="true" />
                ) : (
                  <Info size={13} aria-hidden="true" />
                )}
                <span>
                  当前已应用：{appliedName}
                  {appliedAppearance ? ` · 强调色 ${accentNameOf(appliedAppearance.accent)}` : ' · 随时可以挑一套风格试试'}
                </span>
              </div>
            </div>
          </section>

          <aside className="lume-credit" aria-label="关于 Lume Desktop">
            <span className="lume-credit__icon" aria-hidden="true">
              <Info size={15} />
            </span>
            <div className="lume-credit__body">
              <div className="lume-credit__title">关于 Lume Desktop 与这些玻璃组件</div>
              <p className="lume-credit__text">
                WinKit 没有内置或改写 Lume Desktop 的 AGPL-3.0 代码；上面的灵动岛、玻璃时钟和音乐条都是纯 CSS
                预览，帮你先看看桌面感觉。想要完整的 mpv 视频壁纸和 Dock，请前往 Lume Desktop 官方仓库。
              </p>
              <a
                className="lume-credit__link"
                href="https://github.com/HloongDev/Lumedesktop"
                target="_blank"
                rel="noopener noreferrer"
              >
                访问 Lume Desktop 官方 GitHub 仓库
                <ExternalLink size={12} aria-hidden="true" />
              </a>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
