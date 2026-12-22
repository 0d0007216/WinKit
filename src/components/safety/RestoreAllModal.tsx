import { useEffect, useId, useState } from 'react';
import {
  Check,
  CircleCheck,
  Info,
  LoaderCircle,
  RotateCcw,
  TriangleAlert,
  X,
} from 'lucide-react';
import { revertSnapshot } from '../../lib/winkitApi';
import { cn, delay, errorMessage } from '../../lib/utils';
import type { RevertResult, Snapshot } from '../../types';
import { Modal } from '../ui/Modal';

type Phase = 'confirm' | 'running' | 'done' | 'error';
type StepStatus = 'pending' | 'active' | 'done';

interface RestoreAllModalProps {
  open: boolean;
  targets: Snapshot[];
  onClose: () => void;
  onSnapshotReverted: (result: RevertResult, appearanceChanged: boolean) => void;
}

function targetLabel(snapshot: Snapshot): string {
  if (snapshot.kind === 'appearance') return `恢复桌面为 Windows 原生外观（${snapshot.title}）`;
  return `还原快照：${snapshot.title}（${snapshot.tweakIds.length} 项）`;
}

export function RestoreAllModal({
  open,
  targets,
  onClose,
  onSnapshotReverted,
}: RestoreAllModalProps) {
  const titleId = useId();
  const [phase, setPhase] = useState<Phase>('confirm');
  const [statuses, setStatuses] = useState<Record<string, StepStatus>>({});
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setPhase('confirm');
    setError('');
    setStatuses(Object.fromEntries(targets.map((target) => [target.id, 'pending' as StepStatus])));
    // Targets are frozen by the caller while this modal is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleConfirm = async () => {
    if (targets.length === 0) return;
    setError('');
    setPhase('running');
    setStatuses(Object.fromEntries(targets.map((target) => [target.id, 'pending' as StepStatus])));

    try {
      for (const target of targets) {
        setStatuses((previous) => ({ ...previous, [target.id]: 'active' }));
        await delay(240);
        const result = await revertSnapshot(target.id);
        onSnapshotReverted(result, target.kind === 'appearance');
        setStatuses((previous) => ({ ...previous, [target.id]: 'done' }));
      }
      await delay(240);
      setPhase('done');
    } catch (caught) {
      setError(errorMessage(caught));
      setPhase('error');
    }
  };

  const handleClose = () => {
    if (phase === 'running') return;
    onClose();
  };

  const doneCount = targets.filter((target) => statuses[target.id] === 'done').length;
  const percent = targets.length === 0 ? 0 : Math.round((doneCount / targets.length) * 100);
  const isRunning = phase === 'running';

  const kicker =
    phase === 'done'
      ? '还原完成'
      : phase === 'error'
        ? '还原中断'
        : phase === 'running'
          ? '正在还原'
          : '一键还原全部';

  const title =
    phase === 'done'
      ? '已还原全部修改'
      : phase === 'error'
        ? '还原中途遇到问题'
        : phase === 'running'
          ? '正在逐项还原，请稍候…'
          : `确定要还原 ${targets.length} 个快照吗？`;

  const subtitle =
    phase === 'done'
      ? '所有可以撤回的修改都已恢复为 Windows 默认状态。'
      : phase === 'error'
        ? '已经完成的还原不会回退，可以关闭后查看最新的还原点状态。'
        : phase === 'running'
          ? '请不要关闭窗口，完成后会自动更新还原点与已修改项。'
          : '这会把你手动启用过的优化和桌面风格恢复为 Windows 默认值。';

  const HeaderIcon = phase === 'done' ? CircleCheck : phase === 'error' ? TriangleAlert : RotateCcw;

  return (
    <Modal open={open} onClose={handleClose} labelledBy={titleId} size="sm" closeDisabled={isRunning}>
      <div className="modal-header">
        <span
          className={cn(
            'modal-header__icon',
            phase === 'done' && 'modal-header__icon--success',
            phase === 'error' && 'modal-header__icon--warning',
            phase === 'confirm' && 'modal-header__icon--warning',
          )}
        >
          <HeaderIcon size={19} aria-hidden="true" />
        </span>
        <div className="modal-header__main">
          <div className={cn('modal-kicker', (phase === 'confirm' || phase === 'error') && 'modal-kicker--warning')}>
            {kicker}
          </div>
          <h2 id={titleId} className="modal-title">
            {title}
          </h2>
          <p className="modal-subtitle">{subtitle}</p>
        </div>
        <button
          type="button"
          className="modal-close"
          aria-label="关闭"
          disabled={isRunning}
          onClick={handleClose}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="modal-body">
        {phase === 'confirm' ? (
          <>
            <div className="callout callout--warning">
              <span className="callout__icon">
                <TriangleAlert size={16} aria-hidden="true" />
              </span>
              <div className="callout__body">
                <div className="callout__title">只会还原系统设置，不会删除个人文件</div>
                还原后，广告推荐、小组件、菜单延迟等优化会回到 Windows 默认值；桌面风格会恢复为 Windows 原生外观。
              </div>
            </div>

            <div className="restore-list">
              {targets.map((target) => (
                <div className="restore-item" key={target.id}>
                  <span className="restore-item__icon">
                    {target.kind === 'appearance' ? (
                      <RotateCcw size={11} aria-hidden="true" />
                    ) : (
                      <Check size={11} aria-hidden="true" />
                    )}
                  </span>
                  <span className="restore-item__label">{targetLabel(target)}</span>
                </div>
              ))}
            </div>

            <div className="callout callout--info">
              <span className="callout__icon">
                <Info size={15} aria-hidden="true" />
              </span>
              <div className="callout__body">还原操作本身也会记录在快照历史里，方便你随时确认结果。</div>
            </div>
          </>
        ) : null}

        {phase === 'running' ? (
          <div className="plan-progress">
            <div className="plan-progress__top">
              <span>
                已处理 {doneCount} / {targets.length} 个快照
              </span>
              <span className="plan-progress__percent tabular">{percent}%</span>
            </div>
            <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
              <div className="progress__bar" style={{ width: `${percent}%` }} />
            </div>

            <div className="restore-list">
              {targets.map((target) => {
                const status = statuses[target.id] ?? 'pending';
                return (
                  <div className="restore-item" key={target.id} data-status={status}>
                    <span className="restore-item__icon">
                      {status === 'done' ? (
                        <Check size={11} strokeWidth={2.6} aria-hidden="true" />
                      ) : status === 'active' ? (
                        <LoaderCircle size={11} className="spin-icon" aria-hidden="true" />
                      ) : (
                        <span
                          aria-hidden="true"
                          style={{ width: 4, height: 4, borderRadius: '50%', background: 'currentColor' }}
                        />
                      )}
                    </span>
                    <span className="restore-item__label">{targetLabel(target)}</span>
                    <span className="restore-item__state">
                      {status === 'done' ? '已还原' : status === 'active' ? '还原中' : '等待中'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {phase === 'done' ? (
          <div className="plan-result">
            <span className="plan-result__icon">
              <CircleCheck size={28} strokeWidth={1.9} aria-hidden="true" />
            </span>
            <div className="plan-result__title">已处理 {targets.length} 个快照</div>
            <p className="plan-result__desc">
              所有可撤回的优化和桌面风格都已回到 Windows 默认状态。你可以在快照历史里看到每一项的还原时间。
            </p>
          </div>
        ) : null}

        {phase === 'error' ? (
          <div className="plan-result">
            <span className="plan-result__icon plan-result__icon--warning">
              <TriangleAlert size={26} strokeWidth={1.9} aria-hidden="true" />
            </span>
            <div className="plan-result__title">还原中途停下了</div>
            <p className="plan-result__desc">{error}</p>
            <div className="callout callout--info" style={{ width: '100%', textAlign: 'left' }}>
              <span className="callout__icon">
                <Info size={15} aria-hidden="true" />
              </span>
              <div className="callout__body">
                {doneCount > 0
                  ? `已经完成 ${doneCount} 个快照的还原。关闭窗口后，可以针对剩下的项目单独重试。`
                  : '还没有任何快照被修改。关闭窗口后可以稍后再试。'}
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {phase === 'confirm' ? (
        <div className="modal-footer">
          <button type="button" className="btn btn--ghost" onClick={handleClose}>
            取消
          </button>
          <button type="button" className="btn btn--primary" onClick={() => void handleConfirm()}>
            <RotateCcw size={15} aria-hidden="true" />
            确认还原全部
          </button>
        </div>
      ) : null}

      {phase === 'running' ? (
        <div className="modal-footer">
          <span className="modal-footer__note">正在逐项还原，请不要关闭窗口</span>
          <button type="button" className="btn btn--primary" disabled>
            <LoaderCircle size={15} className="spin-icon" aria-hidden="true" />
            还原中…
          </button>
        </div>
      ) : null}

      {phase === 'done' || phase === 'error' ? (
        <div className="modal-footer">
          <button type="button" className="btn btn--primary" onClick={handleClose}>
            完成
          </button>
        </div>
      ) : null}
    </Modal>
  );
}
