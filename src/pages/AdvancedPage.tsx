import { useState } from 'react';
import { FlaskConical, LockKeyhole, RotateCw, ShieldCheck, TriangleAlert } from 'lucide-react';
import { AutounattendGenerator } from '../components/advanced/AutounattendGenerator';
import { TweakCard } from '../components/TweakCard';
import { Badge } from '../components/ui/Badge';
import type { TweakCategory, TweakView } from '../types';

interface AdvancedPageProps {
  tweaks: TweakView[];
  busyTweakId: string | null;
  onApplyTweak: (tweak: TweakView) => Promise<void>;
  onRevertTweak: (tweak: TweakView) => Promise<void>;
}

const GROUPS: Array<{ category: TweakCategory; title: string; description: string }> = [
  {
    category: 'interface',
    title: '界面与系统集成',
    description: '经典右键菜单与 Copilot 组策略，只影响当前用户的界面体验。',
  },
  {
    category: 'clean',
    title: '隐私与 Windows AI',
    description: '关闭 Recall 截屏回忆等 AI 数据收集功能，不影响截图工具和搜索。',
  },
  {
    category: 'performance',
    title: '电源与更新行为',
    description: '调整快速启动与更新后的重启方式；不会关闭或推迟安全更新。',
  },
];

export function AdvancedPage({
  tweaks,
  busyTweakId,
  onApplyTweak,
  onRevertTweak,
}: AdvancedPageProps) {
  const [acknowledged, setAcknowledged] = useState(false);

  const advancedTweaks = tweaks.filter((tweak) => tweak.risk === 'advanced');
  const appliedCount = advancedTweaks.filter((tweak) => tweak.applied).length;

  return (
    <div className="page advanced-page">
      <header className="page-header">
        <div>
          <div className="page-eyebrow page-eyebrow--warning">
            <FlaskConical size={13} aria-hidden="true" />
            高级实验室 · 进阶项目与装机工具
          </div>
          <h1 className="page-title">高级实验室</h1>
          <p className="page-subtitle">
            这里不是必做项。愿意多了解一点系统原理、又需要经典右键菜单或想关掉 Recall 的用户，可以在这里逐项调整；也可以用下面的生成器，为下一次重装系统提前准备好无人值守应答文件。
          </p>
        </div>
        <div className="page-header__actions">
          <Badge tone={appliedCount > 0 ? 'warning' : 'neutral'} dot>
            已启用 {appliedCount} / {advancedTweaks.length} 项
          </Badge>
        </div>
      </header>

      <AutounattendGenerator />

      <section className="advanced-banner" aria-labelledby="advanced-banner-title">
        <div className="advanced-banner__top">
          <span className="advanced-banner__icon">
            <FlaskConical size={20} strokeWidth={1.9} aria-hidden="true" />
          </span>
          <div>
            <h2 id="advanced-banner-title" className="advanced-banner__title">
              这里放的是“进阶玩法”，不是必做项
            </h2>
            <p className="advanced-banner__desc">
              高级项目会改到组策略、电源或系统级界面设置，可能影响双系统关机行为、更新后的重启提醒，或依赖新版右键菜单的软件。WinKit 仍会先创建还原点、保证可撤回，但请先看懂说明再打开——建议一次只调一项。
            </p>
          </div>
        </div>

        <div className="advanced-banner__facts">
          <Badge tone="warning" icon={<TriangleAlert size={12} aria-hidden="true" />}>
            仅建议了解系统原理的用户
          </Badge>
          <Badge tone="neutral" icon={<ShieldCheck size={12} aria-hidden="true" />}>
            每项仍自动备份、可撤回
          </Badge>
          <Badge tone="neutral" icon={<RotateCw size={12} aria-hidden="true" />}>
            部分项目需重启电脑或桌面
          </Badge>
        </div>

        <label className="risk-check">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(event) => setAcknowledged(event.target.checked)}
          />
          <span>
            我已经了解风险，并会一次只调整一项
            <span className="risk-check__hint">
              勾选后才会解锁下方开关；看不懂的项目建议保持默认。
            </span>
          </span>
        </label>
      </section>

      {GROUPS.map((group) => {
        const groupTweaks = advancedTweaks.filter((tweak) => tweak.category === group.category);
        if (groupTweaks.length === 0) return null;

        return (
          <section className="advanced-group" key={group.category} aria-label={group.title}>
            <div className="advanced-group__head">
              <h2 className="advanced-group__title">{group.title}</h2>
              <span className="advanced-group__count tabular">{groupTweaks.length} 项</span>
              {!acknowledged ? (
                <span className="advanced-lock-note advanced-group__lock">
                  <LockKeyhole size={12} aria-hidden="true" />
                  已锁定
                </span>
              ) : null}
            </div>
            <div className="tweak-list">
              {groupTweaks.map((tweak) => (
                <TweakCard
                  key={tweak.id}
                  tweak={tweak}
                  locked={!acknowledged}
                  lockHint="请先勾选上方“我已经了解风险”"
                  busy={busyTweakId === tweak.id}
                  disabled={busyTweakId !== null && busyTweakId !== tweak.id}
                  onApply={(item) => {
                    void onApplyTweak(item);
                  }}
                  onRevert={(item) => {
                    void onRevertTweak(item);
                  }}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
