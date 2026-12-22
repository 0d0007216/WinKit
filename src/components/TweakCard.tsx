import { useId, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Code2,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react';
import { getIcon } from '../lib/icons';
import { cn } from '../lib/utils';
import type { TweakView } from '../types';
import { Badge } from './ui/Badge';
import { Switch } from './ui/Switch';

interface TweakCardProps {
  tweak: TweakView;
  busy?: boolean;
  disabled?: boolean;
  locked?: boolean;
  lockHint?: string;
  onApply: (tweak: TweakView) => void;
  onRevert: (tweak: TweakView) => void;
}

function displayValue(value: string): string {
  if (value === '') return '（空字符串）';
  return value;
}

/**
 * WinUI SettingsCard + SettingsExpander hybrid:
 * icon, plain-language verb title, one-line benefit, max two soft badges + switch.
 * Click the summary to reveal what changes, technical details and "restore default".
 */
export function TweakCard({
  tweak,
  busy = false,
  disabled = false,
  locked = false,
  lockHint = '请先完成上方确认',
  onApply,
  onRevert,
}: TweakCardProps) {
  const [open, setOpen] = useState(false);
  const [techOpen, setTechOpen] = useState(false);
  const baseId = useId().replace(/:/g, '');
  const bodyId = `${baseId}-body`;
  const techId = `${baseId}-tech`;

  const Icon = getIcon(tweak.icon);
  const isAdvanced = tweak.risk === 'advanced';
  const needsRestart = Boolean(tweak.needsExplorerRestart || tweak.needsReboot);
  const interactionDisabled = !tweak.supported || locked || disabled || busy;
  const safetyBadgeLabel = isAdvanced ? '进阶可撤' : '安全可撤';
  const restartLabel = tweak.needsReboot ? '需重启电脑' : '需重启桌面';

  const handleToggle = (next: boolean) => {
    if (interactionDisabled) return;
    if (next) onApply(tweak);
    else onRevert(tweak);
  };

  const switchTitle = !tweak.supported
    ? '当前系统不支持此项'
    : locked
      ? lockHint
      : disabled
        ? '请等待当前操作完成'
        : tweak.applied
          ? '点击恢复默认'
          : '点击启用此项优化';

  return (
    <article
      className="tweak-card"
      data-open={open ? 'true' : 'false'}
      data-applied={tweak.applied ? 'true' : 'false'}
      data-risk={tweak.risk}
      data-locked={locked ? 'true' : 'false'}
    >
      <div className="tweak-card__head">
        <button
          type="button"
          className="tweak-card__summary"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((value) => !value)}
        >
          <span className="tweak-card__icon">
            <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
          </span>
          <span className="tweak-card__titles">
            <span className="tweak-card__title">{tweak.title}</span>
            <span className="tweak-card__benefit">{tweak.benefit}</span>
          </span>
          <ChevronDown className="tweak-card__chevron" size={16} aria-hidden="true" />
        </button>

        <div className="tweak-card__meta">
          {needsRestart ? (
            <span className="tweak-card__restart-hint" title={restartLabel}>
              <RotateCw size={11} aria-hidden="true" />
              {restartLabel}
            </span>
          ) : null}

          <div className="tweak-card__badges">
            <Badge
              tone={isAdvanced ? 'warning' : 'neutral'}
              className="badge--safety"
              title={
                isAdvanced
                  ? '高级项目，可撤回；请先了解说明后再开启'
                  : '安全可撤：所有改动都会先创建还原点，可随时恢复默认'
              }
            >
              {safetyBadgeLabel}
            </Badge>
            <Badge tone={tweak.applied ? 'success' : 'neutral'} dot>
              {tweak.applied ? '已优化' : '默认状态'}
            </Badge>
          </div>

          <Switch
            checked={tweak.applied}
            onChange={handleToggle}
            label={`${tweak.applied ? '关闭' : '启用'}：${tweak.title}`}
            title={switchTitle}
            disabled={!tweak.supported || locked || disabled}
            busy={busy}
          />
        </div>
      </div>

      {open ? (
        <div className="tweak-card__body" id={bodyId}>
          <p className="tweak-card__explain">{tweak.description}</p>

          {!tweak.supported ? (
            <div className="tweak-card__blocked">
              当前系统不支持此项：{tweak.blockReason ?? '需要更高版本的 Windows 11。'}
            </div>
          ) : null}

          <div className={cn('tweak-card__note', isAdvanced && 'tweak-card__note--warning')}>
            {isAdvanced ? (
              <TriangleAlert size={14} aria-hidden="true" />
            ) : (
              <ShieldCheck size={14} aria-hidden="true" />
            )}
            <span>
              {isAdvanced ? '进阶项目 · 仍可撤回：' : '安全可撤：'}
              {tweak.safetyNote}
            </span>
          </div>

          {needsRestart ? (
            <span className="tweak-card__restart-line">
              <RotateCw size={12} aria-hidden="true" />
              {tweak.needsReboot
                ? '生效提示：需要注销或重启电脑后完全生效。'
                : '生效提示：需要重启资源管理器（桌面会闪一下）。'}
            </span>
          ) : null}

          <button
            type="button"
            className="tech-toggle"
            aria-expanded={techOpen}
            aria-controls={techId}
            onClick={() => setTechOpen((value) => !value)}
          >
            <Code2 size={13} aria-hidden="true" />
            查看技术细节（注册表 / 服务 / Build）
            <ChevronDown size={13} aria-hidden="true" />
          </button>

          {techOpen ? (
            <div className="tech-panel" id={techId}>
              {tweak.technical.registry && tweak.technical.registry.length > 0 ? (
                <>
                  <div className="tech-panel__label">注册表改动</div>
                  {tweak.technical.registry.map((change) => (
                    <div className="tech-row" key={`${change.path}-${change.name}`}>
                      <div className="tech-row__path">
                        {change.hive}\{change.path}
                      </div>
                      <div className="tech-row__name">
                        <span>{change.name}</span>
                        <span className="tech-row__type">{change.type}</span>
                      </div>
                      <div className="tech-row__change">
                        <span className="tech-value">{displayValue(change.from)}</span>
                        <ArrowRight size={12} aria-hidden="true" />
                        <span className="tech-value tech-value--to">{displayValue(change.to)}</span>
                      </div>
                    </div>
                  ))}
                </>
              ) : null}

              {tweak.technical.services && tweak.technical.services.length > 0 ? (
                <div className="tech-row">
                  <div className="tech-panel__label">服务</div>
                  <div className="tech-note mono">{tweak.technical.services.join(' · ')}</div>
                </div>
              ) : null}

              {tweak.technical.commands && tweak.technical.commands.length > 0 ? (
                <div className="tech-row">
                  <div className="tech-panel__label">命令</div>
                  <div className="tech-note mono">{tweak.technical.commands.join(' · ')}</div>
                </div>
              ) : null}

              {tweak.technical.builds ? (
                <div className="tech-note">
                  <strong>适用版本：</strong>
                  {tweak.technical.builds}
                </div>
              ) : null}

              {tweak.technical.note ? <div className="tech-note">{tweak.technical.note}</div> : null}
            </div>
          ) : null}

          <div className="tweak-card__actions">
            <span className="tweak-card__actions-note">
              {!tweak.supported
                ? '当前系统不支持此项'
                : locked
                  ? `已锁定 · ${lockHint}`
                  : disabled
                    ? '请等待其他操作完成'
                    : tweak.applied
                      ? '当前已优化，可随时恢复为 Windows 默认值'
                      : '当前为 Windows 默认状态'}
            </span>
            <div className="tweak-card__actions-buttons">
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                disabled={!tweak.applied || locked || disabled || busy || !tweak.supported}
                onClick={() => onRevert(tweak)}
              >
                <RotateCcw size={13} aria-hidden="true" />
                恢复默认
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </article>
  );
}
