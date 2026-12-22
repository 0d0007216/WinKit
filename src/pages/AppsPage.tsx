import { useMemo, useState } from 'react';
import {
  ChevronDown,
  CircleCheck,
  Download,
  FlaskConical,
  LoaderCircle,
  Package,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { useToast } from '../components/ui/Toast';
import { APP_TIER_META } from '../data/mockData';
import { getIcon } from '../lib/icons';
import { installWingetApp } from '../lib/winkitApi';
import { errorMessage, formatSizeMb } from '../lib/utils';
import type { AppItem, AppTier, InstallProgress } from '../types';

interface AppsPageProps {
  apps: AppItem[];
  installedAppIds: string[];
  onInstalled: (appId: string) => void;
}

const TIERS: AppTier[] = ['essential', 'aesthetic', 'enthusiast'];

export function AppsPage({ apps, installedAppIds, onInstalled }: AppsPageProps) {
  const toast = useToast();
  const [installing, setInstalling] = useState<Record<string, InstallProgress>>({});
  const [enthusiastOpen, setEnthusiastOpen] = useState(false);

  const installedSet = useMemo(() => new Set(installedAppIds), [installedAppIds]);

  const byTier = useMemo(
    () =>
      TIERS.reduce<Record<AppTier, AppItem[]>>(
        (accumulator, tier) => {
          accumulator[tier] = apps.filter((app) => app.tier === tier);
          return accumulator;
        },
        { essential: [], aesthetic: [], enthusiast: [] },
      ),
    [apps],
  );

  const handleInstall = async (app: AppItem) => {
    if (installedSet.has(app.id) || installing[app.id]) return;
    setInstalling((previous) => ({
      ...previous,
      [app.id]: { appId: app.id, percent: 4, stage: '正在准备 Winget…' },
    }));

    try {
      await installWingetApp(app.id, (progress) => {
        setInstalling((previous) => ({ ...previous, [app.id]: progress }));
      });
      onInstalled(app.id);
      toast.success(`${app.name} 安装完成`, `已通过 Winget 官方源安装，可从开始菜单直接打开。`);
    } catch (error) {
      toast.danger(`${app.name} 安装失败`, errorMessage(error));
    } finally {
      setInstalling((previous) => {
        const next = { ...previous };
        delete next[app.id];
        return next;
      });
    }
  };

  const renderAppCard = (app: AppItem) => {
    const Icon = getIcon(app.icon);
    const installed = installedSet.has(app.id);
    const progress = installing[app.id];

    return (
      <article className="app-card" key={app.id} data-installed={installed ? 'true' : 'false'}>
        <div className="app-card__head">
          <span
            className="app-card__icon"
            style={{
              color: app.tint,
              background: `color-mix(in srgb, ${app.tint} 14%, transparent)`,
              borderColor: `color-mix(in srgb, ${app.tint} 24%, transparent)`,
            }}
          >
            <Icon size={19} strokeWidth={1.9} aria-hidden="true" />
          </span>
          <div className="app-card__heading">
            <div className="app-card__name-row">
              <h3 className="app-card__name">{app.name}</h3>
              <span className="app-card__category">{app.category}</span>
              {installed ? (
                <Badge tone="success" icon={<CircleCheck size={11} aria-hidden="true" />}>
                  已安装
                </Badge>
              ) : null}
            </div>
            <div className="app-card__tagline">{app.tagline}</div>
          </div>
        </div>

        <p className="app-card__desc">{app.description}</p>

        {progress ? (
          <div className="app-card__progress" role="status" aria-live="polite">
            <div className="app-card__progress-label">
              <span>{progress.stage}</span>
              <strong className="tabular">{progress.percent}%</strong>
            </div>
            <div className="progress">
              <div className="progress__bar" style={{ width: `${progress.percent}%` }} />
            </div>
          </div>
        ) : null}

        <div className="app-card__foot">
          <div className="app-card__meta">
            <span className="app-card__winget" title={`winget install --id ${app.wingetId} --exact`}>
              {app.wingetId}
            </span>
            <span className="app-card__size">{formatSizeMb(app.sizeMb)} · Winget 官方源</span>
          </div>

          {installed ? (
            <button type="button" className="btn btn--secondary btn--sm" disabled>
              <CircleCheck size={13} aria-hidden="true" />
              已安装
            </button>
          ) : (
            <button
              type="button"
              className="btn btn--subtle btn--sm"
              disabled={Boolean(progress)}
              title={`winget install --id ${app.wingetId} --exact`}
              onClick={() => void handleInstall(app)}
            >
              {progress ? (
                <LoaderCircle size={13} className="spin-icon" aria-hidden="true" />
              ) : (
                <Download size={13} aria-hidden="true" />
              )}
              {progress ? '安装中' : '安装'}
            </button>
          )}
        </div>
      </article>
    );
  };

  const renderFlatTier = (tier: AppTier) => {
    const tierApps = byTier[tier];
    const meta = APP_TIER_META[tier];
    const installedCount = tierApps.filter((app) => installedSet.has(app.id)).length;

    return (
      <section className={`app-tier app-tier--${tier}`} key={tier} aria-labelledby={`tier-${tier}-title`}>
        <div className="app-tier__head">
          <div>
            <div className="app-tier__eyebrow">{meta.eyebrow}</div>
            <div className="app-tier__title-row">
              <h2 id={`tier-${tier}-title`} className="app-tier__title">
                {meta.name}
              </h2>
              <Badge tone={tier === 'essential' ? 'accent' : 'neutral'}>{tierApps.length} 款精选</Badge>
            </div>
            <p className="app-tier__desc">{meta.description}</p>
          </div>
          <span className="app-tier__installed tabular">
            已安装 {installedCount} / {tierApps.length}
          </span>
        </div>
        <div className="app-grid">{tierApps.map(renderAppCard)}</div>
      </section>
    );
  };

  const enthusiastApps = byTier.enthusiast;
  const enthusiastInstalled = enthusiastApps.filter((app) => installedSet.has(app.id)).length;
  const totalInstalled = apps.filter((app) => installedSet.has(app.id)).length;

  return (
    <div className="page apps-page">
      <header className="page-header">
        <div>
          <div className="page-eyebrow">
            <Package size={13} aria-hidden="true" />
            Winget 三层精选 · 零捆绑 · 零广告
          </div>
          <h1 className="page-title">装机必备</h1>
          <p className="page-subtitle">
            新电脑装什么？我们按“必备 → 好看 → 折腾”分了三层。每一款都来自官方源、安静、能卸干净——只装你真正需要的。
          </p>
        </div>
        <div className="page-header__actions">
          <Badge tone={totalInstalled > 0 ? 'success' : 'neutral'} dot>
            已安装 {totalInstalled} / {apps.length} 款
          </Badge>
          <Badge tone="neutral" icon={<ShieldCheck size={12} aria-hidden="true" />}>
            全部来自 Winget
          </Badge>
        </div>
      </header>

      <div className="apps-note">
        <ShieldCheck size={15} aria-hidden="true" />
        <span>
          <strong>只从官方源安装。</strong>
          所有软件都通过 Microsoft Winget 官方清单调用 <code className="mono">winget install</code>
          ，不捆绑、不改包、不内置第三方提取版；卸载后不留下后台服务。
        </span>
      </div>

      {renderFlatTier('essential')}
      {renderFlatTier('aesthetic')}

      <section className="app-tier app-tier--enthusiast" aria-label="发烧友清单">
        <button
          type="button"
          className="tier-toggle"
          aria-expanded={enthusiastOpen}
          aria-controls="enthusiast-app-grid"
          onClick={() => setEnthusiastOpen((value) => !value)}
        >
          <span className="tier-toggle__icon">
            <FlaskConical size={18} strokeWidth={1.9} aria-hidden="true" />
          </span>
          <span className="tier-toggle__body">
            <span className="app-tier__eyebrow">{APP_TIER_META.enthusiast.eyebrow}</span>
            <span className="tier-toggle__title-row">
              <span className="tier-toggle__title">{APP_TIER_META.enthusiast.name}清单</span>
              <Badge tone="warning">{enthusiastApps.length} 款</Badge>
              {enthusiastInstalled > 0 ? <Badge tone="success">已装 {enthusiastInstalled}</Badge> : null}
            </span>
            <span className="tier-toggle__desc">{APP_TIER_META.enthusiast.description}</span>
          </span>
          <span className="tier-toggle__meta">{enthusiastOpen ? '收起' : '展开查看'}</span>
          <ChevronDown className="tier-toggle__chevron" size={18} aria-hidden="true" />
        </button>

        {enthusiastOpen ? (
          <div className="app-grid enthusiast-grid" id="enthusiast-app-grid">
            {enthusiastApps.map(renderAppCard)}
          </div>
        ) : null}
      </section>

      <div className="apps-trust" aria-label="安装来源说明">
        <div className="apps-trust__item">
          <span className="apps-trust__icon">
            <ShieldCheck size={15} aria-hidden="true" />
          </span>
          <div>
            <div className="apps-trust__title">只用官方源</div>
            <div className="apps-trust__desc">全部通过 Microsoft Winget 清单安装，不去第三方下载站抓安装包。</div>
          </div>
        </div>
        <div className="apps-trust__item">
          <span className="apps-trust__icon">
            <Package size={15} aria-hidden="true" />
          </span>
          <div>
            <div className="apps-trust__title">不捆绑、不改包</div>
            <div className="apps-trust__desc">装一个就是一个，没有全家桶、主页劫持或悄悄加进来的后台服务。</div>
          </div>
        </div>
        <div className="apps-trust__item">
          <span className="apps-trust__icon">
            <Terminal size={15} aria-hidden="true" />
          </span>
          <div>
            <div className="apps-trust__title">安装命令完全透明</div>
            <code className="apps-trust__code">winget install --id &lt;ID&gt; --exact</code>
          </div>
        </div>
      </div>
    </div>
  );
}
