import { useEffect, useId, useState } from 'react';
import {
  Check,
  CircleCheck,
  FlaskConical,
  KeyRound,
  LoaderCircle,
  RotateCw,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  X,
} from 'lucide-react';
import { getIcon } from '../../lib/icons';
import { applyTweakPlan, isTauriRuntime } from '../../lib/winkitApi';
import { cn, errorMessage } from '../../lib/utils';
import type { ApplyPlanResult, ProgressEvent, SnapshotSource, TweakView } from '../../types';
import { Modal } from '../ui/Modal';

type Phase = 'preview' | 'applying' | 'done' | 'error';
type StepStatus = 'pending' | 'active' | 'done';

interface StepState {
  id: string;
  tweakId?: string;
  label: string;
  status: StepStatus;
}

interface ApplyPlanModalProps {
  open: boolean;
  onClose: () => void;
  tweaks: TweakView[];
  title: string;
  kicker: string;
  subtitle: string;
  source: SnapshotSource;
  planTitle?: string;
  variant?: 'recommended' | 'preset' | 'advanced';
  onApplied: (result: ApplyPlanResult) => void;
  onViewSnapshots: () => void;
}

function buildSteps(tweaks: TweakView[]): StepState[] {
  return [
    { id: '__snapshot__', label: '创建系统还原点（自动备份当前状态）', status: 'pending' },
    ...tweaks.map<StepState>((tweak) => ({
      id: tweak.id,
      tweakId: tweak.id,
      label: tweak.title,
      status: 'pending',
    })),
  ];
}

export function ApplyPlanModal({
  open,
  onClose,
  tweaks,
  title,
  kicker,
  subtitle,
  source,
  planTitle,
  variant = 'preset',
  onApplied,
  onViewSnapshots,
}: ApplyPlanModalProps) {
  const titleId = useId();
  const [phase, setPhase] = useState<Phase>('preview');
  const [steps, setSteps] = useState<StepState[]>(() => buildSteps(tweaks));
  const [percent, setPercent] = useState(0);
  const [result, setResult] = useState<ApplyPlanResult | null>(null);
  const [error, setError] = useState('');

  const isTauri = isTauriRuntime();

  useEffect(() => {
    if (!open) return;
    setPhase('preview');
    setSteps(buildSteps(tweaks));
    setPercent(0);
    setResult(null);
    setError('');
    // We intentionally initialise only when the modal opens; `tweaks` is a
    // frozen plan captured by the caller while the modal is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const apply = async () => {
    if (tweaks.length === 0) return;

    setPhase('applying');
    setError('');
    setPercent(4);
    setResult(null);
    setSteps(buildSteps(tweaks).map((step, index) => (index === 0 ? { ...step, status: 'active' } : step)));

    const setStepStatus = (tweakId: string | undefined, status: StepStatus) => {
      setSteps((prev) =>
        prev.map((step) => {
          if (tweakId === undefined) {
            return step.id === '__snapshot__' ? { ...step, status } : step;
          }
          return step.tweakId === tweakId ? { ...step, status } : step;
        }),
      );
    };

    const handleProgress = (event: ProgressEvent) => {
      setPercent(event.percent);
      if (event.phase === 'snapshot') {
        setStepStatus(undefined, event.status === 'done' ? 'done' : 'active');
      } else if (event.phase === 'tweak') {
        setStepStatus(event.tweakId, event.status === 'done' ? 'done' : 'active');
      } else if (event.phase === 'finish') {
        setPercent(100);
        setSteps((prev) => prev.map((step) => ({ ...step, status: 'done' })));
      }
    };

    try {
      const response = await applyTweakPlan(
        tweaks.map((tweak) => tweak.id),
        {
          source,
          title: planTitle,
          onProgress: isTauri ? undefined : handleProgress,
        },
      );
      if (isTauri) {
        setSteps((prev) => prev.map((step) => ({ ...step, status: 'done' })));
        setPercent(100);
      }
      setResult(response);
      onApplied(response);
      setPhase('done');
    } catch (caught) {
      setError(errorMessage(caught));
      setPhase('error');
    }
  };

  const handleClose = () => {
    if (phase === 'applying') return;
    onClose();
  };

  const handleViewSnapshots = () => {
    onViewSnapshots();
  };

  const isApplying = phase === 'applying';
  const needsRestart = tweaks.some((tweak) => tweak.needsExplorerRestart || tweak.needsReboot);
  const needsReboot = tweaks.some((tweak) => tweak.needsReboot);
  const HeaderIcon = variant === 'advanced' ? FlaskConical : Sparkles;

  return (
    <Modal
      open={open}
      onClose={handleClose}
      labelledBy={titleId}
      closeDisabled={isApplying}
    >
      <div className="modal-header">
        <span
          className={cn(
            'modal-header__icon',
            variant === 'advanced' && 'modal-header__icon--warning',
          )}
        >
          <HeaderIcon size={19} aria-hidden="true" />
        </span>
        <div className="modal-header__main">
          <div className={cn('modal-kicker', variant === 'advanced' && 'modal-kicker--warning')}>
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
          aria-label="关闭预览"
          disabled={isApplying}
          onClick={handleClose}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="modal-body">
        {phase === 'preview' ? (
          <>
            <div className="plan-promises">
              <div className="plan-promise">
                <span className="plan-promise__icon">
                  <ShieldCheck size={15} aria-hidden="true" />
                </span>
                <div>
                  <div className="plan-promise__title">动手前先存还原点</div>
                  <div className="plan-promise__desc">
                    先把当前状态保存成快照；不满意可在安全中心逐项撤回或一键还原。
                  </div>
                </div>
              </div>
              <div className="plan-promise plan-promise--accent">
                <span className="plan-promise__icon">
                  <KeyRound size={15} aria-hidden="true" />
                </span>
                <div>
                  <div className="plan-promise__title">
                    {variant === 'advanced' ? '可能需要一次 UAC 授权' : '不需要管理员权限'}
                  </div>
                  <div className="plan-promise__desc">
                    {variant === 'advanced'
                      ? '系统级项目由独立 winkit-helper 一次性请求授权，主程序保持普通权限。'
                      : '所有改动只涉及当前用户，不会弹出 UAC，也不碰系统组件。'}
                  </div>
                </div>
              </div>
            </div>

            {variant === 'advanced' ? (
              <div className="callout callout--warning" role="note">
                <span className="callout__icon">
                  <TriangleAlert size={16} aria-hidden="true" />
                </span>
                <div className="callout__body">
                  <div className="callout__title">高级项目，请确认后再继续</div>
                  这些改动比普通优化更接近系统底层。WinKit 会先备份，但部分功能在重启资源管理器或重启电脑后才会完全生效。
                </div>
              </div>
            ) : null}

            <div className="plan-list">
              <div className="plan-list__head">
                <span>即将进行的更改</span>
                <span className="tabular">共 {tweaks.length} 项</span>
              </div>
              {tweaks.length > 0 ? (
                <div className="plan-list__scroll">
                  {tweaks.map((tweak) => {
                    const Icon = getIcon(tweak.icon);
                    return (
                      <div className="plan-list__item" key={tweak.id} data-risk={tweak.risk}>
                        <span className="plan-list__icon">
                          <Icon size={16} aria-hidden="true" />
                        </span>
                        <div className="plan-list__body">
                          <div className="plan-list__title-row">
                            <span className="plan-list__title">{tweak.title}</span>
                            {tweak.needsReboot ? (
                              <span className="tag">需重启电脑</span>
                            ) : tweak.needsExplorerRestart ? (
                              <span className="tag">需重启桌面</span>
                            ) : null}
                          </div>
                          <div className="plan-list__desc">{tweak.benefit}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="plan-list__empty">没有需要应用的更改，这些项目已经处于优化状态。</div>
              )}
            </div>
          </>
        ) : null}

        {phase === 'applying' ? (
          <div className="plan-progress">
            <div className="plan-progress__top">
              <span>正在动手，请保持窗口打开…</span>
              <span className="plan-progress__percent tabular">{isTauri ? '处理中' : `${percent}%`}</span>
            </div>
            <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={isTauri ? undefined : percent}>
              <div
                className={cn('progress__bar', isTauri && 'progress__bar--indeterminate')}
                style={isTauri ? undefined : { width: `${percent}%` }}
              />
            </div>

            <div className="plan-steps">
              {steps.map((step) => (
                <div className="plan-step" key={step.id} data-status={step.status}>
                  <span className="plan-step__marker">
                    {step.status === 'done' ? (
                      <Check size={12} strokeWidth={2.6} aria-hidden="true" />
                    ) : step.status === 'active' ? (
                      <LoaderCircle size={12} className="spin-icon" aria-hidden="true" />
                    ) : (
                      <span
                        aria-hidden="true"
                        style={{
                          width: 5,
                          height: 5,
                          borderRadius: '50%',
                          background: 'currentColor',
                          opacity: 0.5,
                        }}
                      />
                    )}
                  </span>
                  <span className="plan-step__label">{step.label}</span>
                  <span className="plan-step__state">
                    {step.status === 'done' ? '完成' : step.status === 'active' ? '进行中' : '等待中'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {phase === 'done' && result ? (
          <div className="plan-result">
            <span className="plan-result__icon">
              <CircleCheck size={28} strokeWidth={1.9} aria-hidden="true" />
            </span>
            <div className="plan-result__title">搞定，已应用 {result.snapshot.tweakIds.length} 项优化</div>
            <p className="plan-result__desc">
              {needsReboot
                ? '改动已写入。其中部分项目需要重启电脑（或注销）后完全生效，别忘了稍后重启一次。'
                : needsRestart
                  ? '改动已写入。任务栏相关项目会在资源管理器刷新后生效，桌面可能会闪一下，这是正常现象。'
                  : '改动已经生效，不需要重启。动手前的状态已保存为还原点，随时可以撤回。'}
            </p>
            <div className="plan-result__facts">
              <span className="badge badge--success">
                <ShieldCheck size={12} aria-hidden="true" />
                还原点已保存
              </span>
              <span className="badge badge--neutral">{result.snapshot.title}</span>
              {needsReboot ? (
                <span className="badge badge--warning">
                  <RotateCw size={12} aria-hidden="true" />
                  有项目需重启
                </span>
              ) : null}
            </div>
          </div>
        ) : null}

        {phase === 'error' ? (
          <div className="plan-result">
            <span className="plan-result__icon plan-result__icon--warning">
              <TriangleAlert size={26} strokeWidth={1.9} aria-hidden="true" />
            </span>
            <div className="plan-result__title">这次没有应用成功</div>
            <p className="plan-result__desc">{error}</p>
            <div className="callout callout--info" style={{ width: '100%', textAlign: 'left' }}>
              <span className="callout__icon">
                <ShieldCheck size={16} aria-hidden="true" />
              </span>
              <div className="callout__body">
                如果过程中已经生成了还原点，你可以在安全中心查看并还原。也可以关闭窗口后重新尝试。
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {phase === 'preview' ? (
        <div className="modal-footer">
          <span className="modal-footer__note">应用前会自动备份，可随时撤回</span>
          <button type="button" className="btn btn--ghost" onClick={handleClose}>
            取消
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={tweaks.length === 0}
            onClick={() => void apply()}
          >
            <ShieldCheck size={15} aria-hidden="true" />
            确认并应用 {tweaks.length} 项
          </button>
        </div>
      ) : null}

      {phase === 'applying' ? (
        <div className="modal-footer">
          <span className="modal-footer__note">正在逐项应用，请不要关闭窗口或休眠电脑</span>
          <button type="button" className="btn btn--primary" disabled>
            <LoaderCircle size={15} className="spin-icon" aria-hidden="true" />
            应用中…
          </button>
        </div>
      ) : null}

      {phase === 'done' ? (
        <div className="modal-footer">
          <button type="button" className="btn btn--ghost" onClick={handleViewSnapshots}>
            查看还原点
          </button>
          <button type="button" className="btn btn--primary" onClick={handleClose}>
            完成
          </button>
        </div>
      ) : null}

      {phase === 'error' ? (
        <div className="modal-footer">
          <button type="button" className="btn btn--ghost" onClick={handleClose}>
            关闭
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={tweaks.length === 0}
            onClick={() => void apply()}
          >
            重试一次
          </button>
        </div>
      ) : null}
    </Modal>
  );
}
