import { Check, LoaderCircle } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Badge } from '../ui/Badge';

export interface ChecklistStepView {
  id: string;
  title: string;
  description: string;
  done: boolean;
  actionLabel: string;
  loading?: boolean;
  onAction: () => void;
}

interface OnboardingChecklistProps {
  steps: ChecklistStepView[];
}

export function OnboardingChecklist({ steps }: OnboardingChecklistProps) {
  const doneCount = steps.filter((step) => step.done).length;
  const allDone = doneCount === steps.length;

  return (
    <section className="card home-checklist" aria-labelledby="checklist-title">
      <div className="home-checklist__head">
        <div>
          <h2 id="checklist-title" className="card__title">
            新手开荒三步走
          </h2>
          <p className="card__desc">按顺序来，十分钟内搞定；跳过哪一步都不影响其他功能。</p>
        </div>
        <Badge tone={allDone ? 'success' : 'accent'} dot>
          {allDone ? '开荒完成' : `已完成 ${doneCount} / ${steps.length}`}
        </Badge>
      </div>

      <ol className="checklist">
        {steps.map((step, index) => (
          <li className={cn('checklist-step', step.done && 'is-done')} key={step.id}>
            <div className="checklist-step__top">
              <span className="checklist-step__num" aria-hidden="true">
                {step.done ? <Check size={14} strokeWidth={2.6} /> : index + 1}
              </span>
              <span className="checklist-step__state">{step.done ? '已完成' : '待完成'}</span>
            </div>
            <h3 className="checklist-step__title">{step.title}</h3>
            <p className="checklist-step__desc">{step.description}</p>
            <button
              type="button"
              className={cn(
                'btn btn--sm checklist-step__action',
                step.done ? 'btn--secondary' : 'btn--primary',
              )}
              disabled={step.loading}
              onClick={step.onAction}
            >
              {step.loading ? <LoaderCircle size={13} className="spin-icon" aria-hidden="true" /> : null}
              {step.actionLabel}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
