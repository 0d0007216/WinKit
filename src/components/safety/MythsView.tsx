import { Lightbulb, Quote, ShieldAlert, ShieldCheck, ShieldX, TriangleAlert } from 'lucide-react';
import { MYTHS } from '../../data/mockData';
import { Badge } from '../ui/Badge';

export function MythsView() {
  const refused = MYTHS.filter((myth) => myth.verdict === 'refuse').length;
  const caution = MYTHS.filter((myth) => myth.verdict === 'caution').length;

  return (
    <div className="myths-view">
      <section className="myths-hero" aria-labelledby="myths-hero-title">
        <span className="myths-hero__icon">
          <ShieldAlert size={20} strokeWidth={1.9} aria-hidden="true" />
        </span>
        <div className="myths-hero__body">
          <h2 id="myths-hero-title" className="myths-hero__title">
            网传“负优化”避坑指南
          </h2>
          <p className="myths-hero__desc">
            WinKit 的原则是：只做可解释、可撤销、有明确收益的改动。下面这些操作听起来很爽，但轻则白折腾，重则重装系统——我们已经在引擎里拒绝执行，并给出更安全的替代做法。
          </p>
          <div className="myths-hero__stats">
            <Badge tone="danger" icon={<ShieldX size={12} aria-hidden="true" />}>
              坚决拒绝 {refused} 项
            </Badge>
            <Badge tone="warning" icon={<TriangleAlert size={12} aria-hidden="true" />}>
              谨慎评估、不默认提供 {caution} 项
            </Badge>
            <Badge tone="success" icon={<ShieldCheck size={12} aria-hidden="true" />}>
              每项都给出更安全的替代方案
            </Badge>
          </div>
        </div>
      </section>

      <div className="myths-grid">
        {MYTHS.map((myth) => {
          const refuse = myth.verdict === 'refuse';
          return (
            <article className="card myth-card" key={myth.id} data-verdict={myth.verdict}>
              <div className="myth-card__top">
                <span className="myth-card__index">{myth.index}</span>
                <span className="tag">{myth.category}</span>
                <span className="tag">风险：{myth.severity}</span>
                <Badge
                  tone={refuse ? 'danger' : 'warning'}
                  icon={
                    refuse ? (
                      <ShieldX size={12} aria-hidden="true" />
                    ) : (
                      <TriangleAlert size={12} aria-hidden="true" />
                    )
                  }
                  className="myth-card__verdict"
                >
                  {refuse ? 'WinKit 坚决拒绝' : '不默认提供'}
                </Badge>
              </div>

              <h3 className="myth-card__title">{myth.title}</h3>

              <div className="myth-claim">
                <Quote size={14} aria-hidden="true" />
                <span>{myth.claim}</span>
              </div>

              <dl className="myth-facts">
                <div className="myth-fact">
                  <dt>真相</dt>
                  <dd>{myth.reality}</dd>
                </div>
                <div className="myth-fact myth-fact--danger">
                  <dt>可能后果</dt>
                  <dd>{myth.consequence}</dd>
                </div>
              </dl>

              <div className="myth-alt">
                <Lightbulb size={14} aria-hidden="true" />
                <div>
                  <strong>更安全的做法</strong>
                  <p>{myth.alternative}</p>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
