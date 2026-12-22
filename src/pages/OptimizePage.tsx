import { useMemo, useState } from 'react';
import { ArrowRight, Check, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { ApplyPlanModal } from '../components/plan/ApplyPlanModal';
import { TweakCard } from '../components/TweakCard';
import { Badge } from '../components/ui/Badge';
import { useToast } from '../components/ui/Toast';
import {
  OPTIMIZE_PRESETS,
  TWEAK_CATEGORY_TABS,
} from '../data/mockData';
import { getIcon } from '../lib/icons';
import type {
  ApplyPlanResult,
  OptimizePreset,
  PageId,
  TweakCategory,
  TweakView,
} from '../types';

type CategoryFilter = 'all' | TweakCategory;

interface OptimizePageProps {
  tweaks: TweakView[];
  busyTweakId: string | null;
  onApplyTweak: (tweak: TweakView) => Promise<void>;
  onRevertTweak: (tweak: TweakView) => Promise<void>;
  onApplied: (result: ApplyPlanResult) => void;
  onNavigate: (page: PageId) => void;
}

export function OptimizePage({
  tweaks,
  busyTweakId,
  onApplyTweak,
  onRevertTweak,
  onApplied,
  onNavigate,
}: OptimizePageProps) {
  const toast = useToast();
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [query, setQuery] = useState('');
  const [plan, setPlan] = useState<{ preset: OptimizePreset; tweaks: TweakView[] } | null>(null);

  const safeTweaks = useMemo(() => tweaks.filter((tweak) => tweak.risk === 'safe'), [tweaks]);

  const counts = useMemo<Record<CategoryFilter, number>>(
    () => ({
      all: safeTweaks.length,
      clean: safeTweaks.filter((tweak) => tweak.category === 'clean').length,
      interface: safeTweaks.filter((tweak) => tweak.category === 'interface').length,
      performance: safeTweaks.filter((tweak) => tweak.category === 'performance').length,
    }),
    [safeTweaks],
  );

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return safeTweaks.filter((tweak) => {
      const inCategory = category === 'all' || tweak.category === category;
      if (!inCategory) return false;
      if (!keyword) return true;
      return `${tweak.title} ${tweak.benefit} ${tweak.description}`.toLowerCase().includes(keyword);
    });
  }, [safeTweaks, category, query]);

  const appliedCount = safeTweaks.filter((tweak) => tweak.applied).length;

  const openPreset = (preset: OptimizePreset) => {
    const presetTweaks = preset.tweakIds
      .map((id) => tweaks.find((tweak) => tweak.id === id))
      .filter((tweak): tweak is TweakView => Boolean(tweak));
    const remaining = presetTweaks.filter((tweak) => !tweak.applied);
    if (remaining.length === 0) {
      toast.info('这套预设已经全部生效', '不需要重复应用，可以在下方列表里单独调整某一项。');
      return;
    }
    setPlan({ preset, tweaks: remaining });
  };

  const resetFilters = () => {
    setCategory('all');
    setQuery('');
  };

  const focusAntiReinstall = () => {
    setCategory('clean');
    setQuery('广告');
    document
      .getElementById('optimize-tweak-toolbar')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="page optimize-page">
      <header className="page-header">
        <div>
          <div className="page-eyebrow">
            <Sparkles size={13} aria-hidden="true" />
            安全可撤 · 每项都能看技术细节
          </div>
          <h1 className="page-title">一键优化</h1>
          <p className="page-subtitle">
            每个开关都用大白话写清楚改了什么。不确定就先点开看；所有改动都会先备份，随时能在安全中心撤回。
          </p>
        </div>
        <div className="page-header__actions">
          <Badge tone={appliedCount > 0 ? 'success' : 'neutral'} dot>
            已优化 {appliedCount} / {safeTweaks.length} 项
          </Badge>
          <Badge tone="neutral" icon={<ShieldCheck size={12} aria-hidden="true" />}>
            自动备份
          </Badge>
        </div>
      </header>

      <aside className="anti-reinstall" aria-labelledby="anti-reinstall-title">
        <span className="anti-reinstall__icon" aria-hidden="true">
          <ShieldCheck size={17} strokeWidth={1.9} />
        </span>
        <div className="anti-reinstall__body">
          <div className="anti-reinstall__head">
            <h2 id="anti-reinstall-title" className="anti-reinstall__title">
              防预装垃圾回潮
            </h2>
            <span className="anti-reinstall__pill">CloudContent 组策略</span>
            <span className="anti-reinstall__pill">ContentDeliveryManager</span>
          </div>
          <p className="anti-reinstall__desc">
            关掉广告只是第一步。WinKit 会同时写入 CloudContent 组策略和
            ContentDeliveryManager 的静默安装开关，Windows 更新后也不容易把推荐应用和“猜你喜欢”重新装回来。
          </p>
        </div>
        <button
          type="button"
          className="anti-reinstall__action"
          onClick={focusAntiReinstall}
        >
          查看相关项
          <ArrowRight size={12} aria-hidden="true" />
        </button>
      </aside>

      <section className="optimize-presets" aria-labelledby="optimize-presets-title">
        <div className="section-heading">
          <div>
            <h2 id="optimize-presets-title" className="section-heading__title">
              场景预设
            </h2>
            <p className="section-heading__desc">不知道从哪开始？选一套现成的，先预览清单再应用。</p>
          </div>
          <span className="tag">只会应用尚未生效的项目</span>
        </div>

        <div className="preset-grid">
          {OPTIMIZE_PRESETS.map((preset) => {
            const PresetIcon = getIcon(preset.icon);
            const presetTweaks = preset.tweakIds
              .map((id) => tweaks.find((tweak) => tweak.id === id))
              .filter((tweak): tweak is TweakView => Boolean(tweak));
            const remaining = presetTweaks.filter((tweak) => !tweak.applied).length;
            const total = presetTweaks.length;
            const allDone = remaining === 0;

            return (
              <article className="card preset-card" data-tone={preset.tone} key={preset.id}>
                <div className="preset-card__head">
                  <span className="preset-card__icon">
                    <PresetIcon size={17} strokeWidth={1.9} aria-hidden="true" />
                  </span>
                  <div>
                    <div className="preset-card__kicker">{preset.kicker}</div>
                    <h3 className="preset-card__name">{preset.name}</h3>
                  </div>
                </div>
                <p className="preset-card__desc">{preset.description}</p>
                <div className="preset-card__foot">
                  <span className="preset-card__count tabular">
                    {allDone
                      ? `${total} 项已全部应用`
                      : remaining < total
                        ? `还剩 ${remaining} / ${total} 项`
                        : `共 ${total} 项 · 约 15 秒`}
                  </span>
                  <button
                    type="button"
                    className={`btn btn--sm ${allDone ? 'btn--secondary' : 'btn--subtle'}`}
                    disabled={allDone}
                    onClick={() => openPreset(preset)}
                  >
                    {allDone ? (
                      <>
                        <Check size={13} aria-hidden="true" />
                        已全部应用
                      </>
                    ) : (
                      <>
                        预览并应用
                        <ArrowRight size={13} aria-hidden="true" />
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <div className="tweak-toolbar" id="optimize-tweak-toolbar">
        <div className="segmented segmented--wrap" role="group" aria-label="按分类筛选优化项">
          {TWEAK_CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className="segmented__item"
              aria-pressed={category === tab.id}
              onClick={() => setCategory(tab.id)}
            >
              {tab.label}
              <span className="text-[11px] tabular opacity-60">{counts[tab.id]}</span>
            </button>
          ))}
        </div>

        <div className="tweak-toolbar__right">
          <div className="input-shell tweak-toolbar__search">
            <Search className="input-shell__icon" size={15} aria-hidden="true" />
            <input
              type="search"
              className="input input--with-icon"
              placeholder="搜索优化项"
              aria-label="搜索优化项"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <span className="tweak-toolbar__count tabular">显示 {filtered.length} 项</span>
        </div>
      </div>

      <div className="tweak-list">
        {filtered.length === 0 ? (
          <div className="tweak-empty">
            <div className="empty-state">
              <span className="empty-state__icon">
                <Search size={20} aria-hidden="true" />
              </span>
              <div className="empty-state__title">没有找到匹配的优化项</div>
              <p className="empty-state__desc">换个关键词，或者切回「全部」分类再看看。</p>
              <button type="button" className="btn btn--secondary btn--sm mt-2" onClick={resetFilters}>
                清除筛选条件
              </button>
            </div>
          </div>
        ) : (
          filtered.map((tweak) => (
            <TweakCard
              key={tweak.id}
              tweak={tweak}
              busy={busyTweakId === tweak.id}
              disabled={busyTweakId !== null && busyTweakId !== tweak.id}
              onApply={(item) => {
                void onApplyTweak(item);
              }}
              onRevert={(item) => {
                void onRevertTweak(item);
              }}
            />
          ))
        )}
      </div>

      <ApplyPlanModal
        open={plan !== null}
        onClose={() => setPlan(null)}
        tweaks={plan?.tweaks ?? []}
        title={`预览「${plan?.preset.name ?? ''}」`}
        kicker="场景预设 · 先看清单再动手"
        subtitle={plan?.preset.description ?? ''}
        source="optimize"
        planTitle={plan ? `场景预设 · ${plan.preset.name}` : undefined}
        variant="preset"
        onApplied={onApplied}
        onViewSnapshots={() => {
          setPlan(null);
          onNavigate('safety');
        }}
      />
    </div>
  );
}
