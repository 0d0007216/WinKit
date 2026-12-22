import { ArrowRight, Check, ShieldCheck, Sparkles } from 'lucide-react';
import type { TweakView } from '../../types';
import { Badge } from '../ui/Badge';

interface QuickStartCardProps {
  recommended: TweakView[];
  onOpenPlan: () => void;
}

export function QuickStartCard({ recommended, onOpenPlan }: QuickStartCardProps) {
  const appliedCount = recommended.filter((tweak) => tweak.applied).length;
  const remainingCount = recommended.length - appliedCount;
  const allDone = remainingCount === 0;

  return (
    <section className="card home-plan" aria-labelledby="quick-start-title">
      <div className="home-plan__kicker">
        <Sparkles size={13} aria-hidden="true" />
        为你选好的 · 小白放心版
      </div>

      <h2 id="quick-start-title" className="home-plan__title">
        一键给新电脑做个「基础清爽」
      </h2>
      <p className="home-plan__desc">
        不碰系统组件、不关安全防护，只关掉广告、推荐和用不上的打扰。每一项都能单独撤回。
      </p>

      <ul className="home-plan__list" aria-label="基础清爽包含的项目">
        {recommended.map((tweak) => (
          <li className={`plan-item${tweak.applied ? ' is-applied' : ''}`} key={tweak.id}>
            <span className="plan-item__check" aria-hidden="true">
              <Check size={12} strokeWidth={2.6} />
            </span>
            <span className="plan-item__text" title={tweak.title}>
              {tweak.title}
            </span>
            <span className="plan-item__state">{tweak.applied ? '已应用' : '待应用'}</span>
          </li>
        ))}
      </ul>

      <div className="home-plan__promise">
        <ShieldCheck size={16} aria-hidden="true" />
        <span>
          <strong>先备份，再动手。</strong>
          应用前自动创建还原点，任何一步都能在安全中心逐项撤回或一键还原。
        </span>
      </div>

      <div className="home-plan__footer">
        <button
          type="button"
          className={`btn btn--lg ${allDone ? 'btn--secondary' : 'btn--primary'}`}
          disabled={allDone}
          onClick={onOpenPlan}
        >
          {allDone ? (
            <>
              <Check size={16} aria-hidden="true" />
              基础清爽已全部应用
            </>
          ) : (
            <>
              预览并一键应用
              <ArrowRight size={16} aria-hidden="true" />
            </>
          )}
        </button>
        <span className="home-plan__meta tabular">
          {allDone
            ? `${recommended.length} 项全部生效 · 可在安全中心随时撤回`
            : `共 ${recommended.length} 项 · 约 15 秒 · 还有 ${remainingCount} 项待应用`}
        </span>
        {allDone ? (
          <Badge tone="success" dot>
            清爽完成
          </Badge>
        ) : null}
      </div>
    </section>
  );
}
