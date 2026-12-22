import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  History,
  LoaderCircle,
  Palette,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { MythsView } from '../components/safety/MythsView';
import { RestoreAllModal } from '../components/safety/RestoreAllModal';
import { Badge } from '../components/ui/Badge';
import { useToast } from '../components/ui/Toast';
import { MYTHS, STYLE_PRESET_MAP } from '../data/mockData';
import { getIcon } from '../lib/icons';
import { restoreDefaultAppearance, revertSnapshot } from '../lib/winkitApi';
import { errorMessage, formatDateTime, formatRelative } from '../lib/utils';
import type {
  AppearanceConfig,
  RestoreAppearanceResult,
  RevertResult,
  SafetyTab,
  Snapshot,
  SnapshotKind,
  SnapshotSource,
  TweakView,
} from '../types';

const SOURCE_LABELS: Record<SnapshotSource, string> = {
  home: '首页「小白放心版」',
  optimize: '场景预设',
  advanced: '高级实验室',
  beautify: '桌面美化',
  manual: '手动创建',
  single: '单项优化',
};

const KIND_LABELS: Record<SnapshotKind, string> = {
  tweaks: '优化快照',
  appearance: '桌面风格',
  restore_point: '还原点标记',
};

function SnapshotKindIcon({ kind }: { kind: SnapshotKind }) {
  if (kind === 'tweaks') return <Wrench size={16} strokeWidth={1.9} aria-hidden="true" />;
  if (kind === 'appearance') return <Palette size={16} strokeWidth={1.9} aria-hidden="true" />;
  return <History size={16} strokeWidth={1.9} aria-hidden="true" />;
}

function snapshotPreview(snapshot: Snapshot): string {
  if (snapshot.kind === 'restore_point') {
    return '手动还原点标记：用于在系统还原中识别，不对应具体的设置修改。';
  }
  if (snapshot.items.length === 0) return '没有记录具体项目。';
  const labels = snapshot.items.slice(0, 3).map((item) => item.label);
  const suffix = snapshot.items.length > 3 ? ` 等 ${snapshot.items.length} 项` : '';
  return `${labels.join('、')}${suffix}`;
}

interface SafetyPageProps {
  tweaks: TweakView[];
  snapshots: Snapshot[];
  appliedAppearance: AppearanceConfig | null;
  appliedPresetId: string | null;
  busyTweakId: string | null;
  onRevertTweak: (tweak: TweakView) => Promise<void>;
  onSnapshotReverted: (result: RevertResult, appearanceChanged: boolean) => void;
  onAppearanceRestored: (result: RestoreAppearanceResult) => void;
}

export function SafetyPage({
  tweaks,
  snapshots,
  appliedAppearance,
  appliedPresetId,
  busyTweakId,
  onRevertTweak,
  onSnapshotReverted,
  onAppearanceRestored,
}: SafetyPageProps) {
  const toast = useToast();
  const [tab, setTab] = useState<SafetyTab>('overview');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [revertingId, setRevertingId] = useState<string | null>(null);
  const [restoringAppearance, setRestoringAppearance] = useState(false);
  const [restoreTargets, setRestoreTargets] = useState<Snapshot[] | null>(null);

  const appliedTweaks = useMemo(() => tweaks.filter((tweak) => tweak.applied), [tweaks]);

  const activeSnapshots = useMemo(
    () => snapshots.filter((snapshot) => !snapshot.reverted),
    [snapshots],
  );
  const restorableSnapshots = useMemo(
    () =>
      activeSnapshots
        .filter((snapshot) => snapshot.kind !== 'restore_point')
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    [activeSnapshots],
  );

  const hasAppearance = appliedAppearance !== null;
  const modifiedCount = appliedTweaks.length + (hasAppearance ? 1 : 0);
  const latestActive = activeSnapshots[0];
  const refusedCount = MYTHS.filter((myth) => myth.verdict === 'refuse').length;

  const appearanceName =
    appliedPresetId && STYLE_PRESET_MAP[appliedPresetId]
      ? STYLE_PRESET_MAP[appliedPresetId].name
      : '自定义风格';

  const anyBusy = revertingId !== null || restoringAppearance || busyTweakId !== null;

  const handleRevertSnapshot = async (snapshot: Snapshot) => {
    if (anyBusy || snapshot.reverted || snapshot.kind === 'restore_point') return;
    setRevertingId(snapshot.id);
    try {
      const result = await revertSnapshot(snapshot.id);
      const appearanceChanged = snapshot.kind === 'appearance';
      onSnapshotReverted(result, appearanceChanged);

      if (appearanceChanged) {
        toast.success(
          '已恢复 Windows 原生外观',
          `已还原「${snapshot.title}」，任务栏、主题与强调色都回到了系统默认。`,
        );
      } else {
        toast.success(
          '已还原到该快照之前',
          result.revertedTweakIds.length > 0
            ? `${result.revertedTweakIds.length} 项优化已恢复为 Windows 默认值，可在“已修改项目”里确认。`
            : '这个快照里的项目已经恢复过，或者仍被其他生效中的快照覆盖。',
        );
      }
    } catch (error) {
      toast.danger('还原快照失败', errorMessage(error));
    } finally {
      setRevertingId(null);
    }
  };

  const handleRestoreAppearance = async () => {
    if (restoringAppearance || anyBusy || !hasAppearance) return;
    setRestoringAppearance(true);
    try {
      const result = await restoreDefaultAppearance();
      onAppearanceRestored(result);
      toast.success('已恢复 Windows 原生外观', '任务栏、主题与强调色已回到系统默认。');
    } catch (error) {
      toast.danger('恢复原生外观失败', errorMessage(error));
    } finally {
      setRestoringAppearance(false);
    }
  };

  const openRestoreAll = () => {
    if (restorableSnapshots.length === 0) {
      toast.info('当前没有需要还原的修改', '所有优化和桌面风格都已经处于 Windows 默认状态。');
      return;
    }
    setRestoreTargets(restorableSnapshots);
  };

  return (
    <div className="page safety-page">
      <header className="page-header">
        <div>
          <div className="page-eyebrow">
            <ShieldCheck size={13} aria-hidden="true" />
            还原点 · 可逆承诺 · 避坑科普
          </div>
          <h1 className="page-title">安全中心</h1>
          <p className="page-subtitle">
            WinKit 动手前一定会留后路：所有优化与桌面风格都能还原。这里也能看到我们坚决拒绝的“网传负优化”，以及更安全的替代做法。
          </p>
        </div>
        <div className="page-header__actions">
          <Badge tone="success" dot>
            可逆保护已开启
          </Badge>
          <Badge tone="neutral">自动快照</Badge>
        </div>
      </header>

      <div className="safety-tabs">
        <div className="segmented" role="tablist" aria-label="安全中心视图">
          <button
            type="button"
            role="tab"
            id="safety-tab-overview"
            aria-selected={tab === 'overview'}
            aria-controls="safety-panel-overview"
            className="segmented__item"
            onClick={() => setTab('overview')}
          >
            <History size={13} aria-hidden="true" />
            快照与还原
          </button>
          <button
            type="button"
            role="tab"
            id="safety-tab-myths"
            aria-selected={tab === 'myths'}
            aria-controls="safety-panel-myths"
            className="segmented__item"
            onClick={() => setTab('myths')}
          >
            <ShieldAlert size={13} aria-hidden="true" />
            网传避坑科普
            <span className="text-[11px] tabular opacity-60">{MYTHS.length}</span>
          </button>
        </div>
      </div>

      {tab === 'overview' ? (
        <div id="safety-panel-overview" role="tabpanel" aria-labelledby="safety-tab-overview">
          <section className="card safety-summary" aria-labelledby="safety-summary-title">
            <div className="safety-summary__left">
              <span className="safety-summary__icon">
                <ShieldCheck size={21} strokeWidth={1.9} aria-hidden="true" />
              </span>
              <div>
                <h2 id="safety-summary-title" className="safety-summary__title">
                  所有改动，都留了退路
                </h2>
                <p className="safety-summary__desc">
                  每次优化和桌面美化前，WinKit 都会自动保存快照。想回到之前的模样，可以逐项恢复、还原单个快照，或者直接一键全部还原。
                </p>
                <div className="safety-stats">
                  <div className="safety-stat">
                    <span className="safety-stat__value tabular">{activeSnapshots.length}</span>
                    <span className="safety-stat__label">可用快照</span>
                  </div>
                  <div className="safety-stat">
                    <span className="safety-stat__value tabular">{modifiedCount}</span>
                    <span className="safety-stat__label">已修改项</span>
                  </div>
                  <div className="safety-stat">
                    <span className="safety-stat__value">{latestActive ? formatRelative(latestActive.createdAt) : '暂无'}</span>
                    <span className="safety-stat__label">最近备份</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="safety-summary__actions">
              <button
                type="button"
                className="btn btn--secondary"
                disabled={restorableSnapshots.length === 0 || anyBusy}
                title={
                  restorableSnapshots.length === 0
                    ? '当前没有需要还原的修改'
                    : '按时间顺序还原全部优化快照与桌面风格'
                }
                onClick={openRestoreAll}
              >
                <RotateCcw size={15} aria-hidden="true" />
                一键还原全部
              </button>
              <span className="safety-summary__hint tabular">
                {restorableSnapshots.length > 0
                  ? `${restorableSnapshots.length} 个快照可还原 · 不动个人文件`
                  : '当前已是 Windows 默认设置'}
              </span>
            </div>
          </section>

          <div className="safety-grid">
            <section className="card safety-panel" aria-labelledby="snapshots-title">
              <div className="safety-panel__head">
                <div>
                  <div className="safety-panel__title-row">
                    <h2 id="snapshots-title" className="safety-panel__title">
                      还原点历史
                    </h2>
                    <Badge tone="neutral" className="tabular">
                      {snapshots.length} 条记录
                    </Badge>
                  </div>
                  <p className="safety-panel__desc">
                    每次改动前的状态都记录在这里。展开可以查看具体改了哪些项。
                  </p>
                </div>
              </div>

              {snapshots.length === 0 ? (
                <div className="empty-state">
                  <span className="empty-state__icon">
                    <History size={20} aria-hidden="true" />
                  </span>
                  <div className="empty-state__title">还没有还原点</div>
                  <p className="empty-state__desc">
                    应用任意优化、桌面风格或手动创建还原点后，记录会自动出现在这里。
                  </p>
                </div>
              ) : (
                <ol className="snapshot-list">
                  {snapshots.map((snapshot) => {
                    const expanded = expandedId === snapshot.id;
                    const canRevert =
                      !snapshot.reverted && snapshot.kind !== 'restore_point';
                    const detailId = `snapshot-items-${snapshot.id}`;

                    return (
                      <li
                        className="snapshot-item"
                        key={snapshot.id}
                        data-reverted={snapshot.reverted ? 'true' : 'false'}
                        data-kind={snapshot.kind}
                      >
                        <div className="snapshot-item__head">
                          <span className="snapshot-item__head-icon">
                            <SnapshotKindIcon kind={snapshot.kind} />
                          </span>

                          <div className="snapshot-item__main">
                            <div className="snapshot-item__title-row">
                              <span className="snapshot-item__title">{snapshot.title}</span>
                              <Badge tone="neutral">{KIND_LABELS[snapshot.kind]}</Badge>
                              {snapshot.reverted ? (
                                <Badge tone="neutral">
                                  {snapshot.kind === 'appearance' ? '已替换或还原' : '已还原'}
                                </Badge>
                              ) : snapshot.kind === 'tweaks' ? (
                                <Badge tone="success" dot>
                                  可还原
                                </Badge>
                              ) : null}
                            </div>

                            <div className="snapshot-item__meta">
                              <span className="tabular">{formatDateTime(snapshot.createdAt)}</span>
                              <span className="snapshot-item__meta-dot" aria-hidden="true" />
                              <span>{SOURCE_LABELS[snapshot.source]}</span>
                              <span className="snapshot-item__meta-dot" aria-hidden="true" />
                              <span>
                                {snapshot.kind === 'restore_point'
                                  ? '仅作备份标记'
                                  : `${snapshot.items.length} 项记录`}
                              </span>
                              {snapshot.reverted && snapshot.revertedAt ? (
                                <>
                                  <span className="snapshot-item__meta-dot" aria-hidden="true" />
                                  <span>结束于 {formatDateTime(snapshot.revertedAt)}</span>
                                </>
                              ) : null}
                            </div>

                            <div className="snapshot-item__preview">{snapshotPreview(snapshot)}</div>
                          </div>

                          <div className="snapshot-item__actions">
                            <button
                              type="button"
                              className="btn btn--secondary btn--sm"
                              disabled={!canRevert || anyBusy || restoreTargets !== null}
                              title={
                                snapshot.kind === 'restore_point'
                                  ? '手动还原点仅作备份标记，不需要还原'
                                  : snapshot.reverted
                                    ? '这个快照已经结束'
                                    : '还原此快照中的修改'
                              }
                              onClick={() => void handleRevertSnapshot(snapshot)}
                            >
                              {revertingId === snapshot.id ? (
                                <LoaderCircle size={13} className="spin-icon" aria-hidden="true" />
                              ) : (
                                <RotateCcw size={13} aria-hidden="true" />
                              )}
                              {snapshot.reverted
                                ? '已结束'
                                : snapshot.kind === 'restore_point'
                                  ? '仅作备份'
                                  : snapshot.kind === 'appearance'
                                    ? '恢复原生'
                                    : '还原此快照'}
                            </button>
                            <button
                              type="button"
                              className="btn btn--ghost btn--icon btn--sm snapshot-expand"
                              aria-expanded={expanded}
                              aria-controls={detailId}
                              aria-label={expanded ? `收起 ${snapshot.title} 的内容` : `查看 ${snapshot.title} 的内容`}
                              title={expanded ? '收起内容' : '查看内容'}
                              onClick={() => setExpandedId(expanded ? null : snapshot.id)}
                            >
                              <ChevronDown size={15} aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {expanded ? (
                          <div className="snapshot-item__expanded" id={detailId}>
                            {snapshot.kind === 'restore_point' ? (
                              <p className="snapshot-note">
                                这是一个手动还原点标记，用于在系统还原里识别“动手之前”的状态，本身不包含需要撤回的设置修改。
                              </p>
                            ) : snapshot.items.length > 0 ? (
                              <div className="snapshot-detail-list">
                                {snapshot.items.map((item) => (
                                  <div className="snapshot-detail" key={item.id}>
                                    <span className="snapshot-detail__mark" aria-hidden="true">
                                      <Check size={10} strokeWidth={2.8} />
                                    </span>
                                    <div>
                                      <div className="snapshot-detail__label">{item.label}</div>
                                      <div className="snapshot-detail__text">{item.detail}</div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="snapshot-note">这个快照没有记录具体项目。</p>
                            )}
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>

            <div className="safety-column">
              <section className="card safety-panel" aria-labelledby="modified-title">
                <div className="safety-panel__head">
                  <div>
                    <div className="safety-panel__title-row">
                      <h2 id="modified-title" className="safety-panel__title">
                        已修改项目
                      </h2>
                      {modifiedCount > 0 ? <Badge tone="accent">{modifiedCount} 项</Badge> : null}
                    </div>
                    <p className="safety-panel__desc">当前仍然生效的改动，可以逐项恢复为 Windows 默认值。</p>
                  </div>
                </div>

                {modifiedCount === 0 ? (
                  <div className="modified-empty">
                    <div className="empty-state">
                      <span className="empty-state__icon">
                        <ShieldCheck size={20} aria-hidden="true" />
                      </span>
                      <div className="empty-state__title">当前就是 Windows 默认状态</div>
                      <p className="empty-state__desc">
                        还没有生效的优化或桌面风格。去“一键优化”或“桌面美化”试试，所有改动都会留下快照。
                      </p>
                    </div>
                  </div>
                ) : (
                  <ul className="modified-list">
                    {hasAppearance && appliedAppearance ? (
                      <li className="modified-item">
                        <span className="modified-item__icon modified-item__icon--appearance">
                          <Palette size={15} strokeWidth={1.9} aria-hidden="true" />
                        </span>
                        <div className="modified-item__body">
                          <div className="modified-item__title">桌面风格 · {appearanceName}</div>
                          <div className="modified-item__meta">
                            {appliedAppearance.theme === 'dark' ? '深色' : '浅色'}主题 · 任务栏
                            {appliedAppearance.taskbarAlignment === 'center' ? '居中' : '靠左'}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          disabled={restoringAppearance || anyBusy}
                          onClick={() => void handleRestoreAppearance()}
                        >
                          {restoringAppearance ? (
                            <LoaderCircle size={13} className="spin-icon" aria-hidden="true" />
                          ) : (
                            <RotateCcw size={13} aria-hidden="true" />
                          )}
                          恢复原生
                        </button>
                      </li>
                    ) : null}

                    {appliedTweaks.map((tweak) => {
                      const TweakIcon = getIcon(tweak.icon);
                      return (
                        <li className="modified-item" key={tweak.id}>
                          <span className="modified-item__icon">
                            <TweakIcon size={15} strokeWidth={1.9} aria-hidden="true" />
                          </span>
                          <div className="modified-item__body">
                            <div className="modified-item__title">{tweak.title}</div>
                            <div className="modified-item__meta">
                              {tweak.risk === 'advanced' ? '高级项目' : '安全优化'} · {tweak.benefit}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn btn--ghost btn--sm"
                            disabled={anyBusy}
                            onClick={() => void onRevertTweak(tweak)}
                          >
                            {busyTweakId === tweak.id ? (
                              <LoaderCircle size={13} className="spin-icon" aria-hidden="true" />
                            ) : (
                              <RotateCcw size={13} aria-hidden="true" />
                            )}
                            恢复
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section className="card myths-teaser" aria-labelledby="myths-teaser-title">
                <span className="myths-teaser__icon">
                  <ShieldAlert size={18} strokeWidth={1.9} aria-hidden="true" />
                </span>
                <div className="myths-teaser__body">
                  <h2 id="myths-teaser-title" className="myths-teaser__title">
                    网传“负优化”避坑指南
                  </h2>
                  <p className="myths-teaser__desc">
                    WinSxS 不能删、页面文件不能关、注册表不用清、Defender 不能关…… 看看 WinKit 为什么拒绝 {refusedCount} 个热门谣言，以及更安全的替代做法。
                  </p>
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm myths-teaser__link"
                    onClick={() => setTab('myths')}
                  >
                    <ShieldAlert size={13} aria-hidden="true" />
                    查看避坑清单
                    <ArrowRight size={13} aria-hidden="true" />
                  </button>
                </div>
              </section>
            </div>
          </div>
        </div>
      ) : null}

      {tab === 'myths' ? (
        <div id="safety-panel-myths" role="tabpanel" aria-labelledby="safety-tab-myths">
          <MythsView />
        </div>
      ) : null}

      <RestoreAllModal
        open={restoreTargets !== null}
        targets={restoreTargets ?? []}
        onClose={() => setRestoreTargets(null)}
        onSnapshotReverted={onSnapshotReverted}
      />
    </div>
  );
}
