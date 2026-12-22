import { useState } from 'react';
import { ShieldCheck, Sparkles } from 'lucide-react';
import { HealthCheckCard } from '../components/home/HealthCheckCard';
import { OnboardingChecklist, type ChecklistStepView } from '../components/home/OnboardingChecklist';
import { QuickStartCard } from '../components/home/QuickStartCard';
import { ApplyPlanModal } from '../components/plan/ApplyPlanModal';
import { Badge } from '../components/ui/Badge';
import { useToast } from '../components/ui/Toast';
import { HOME_RECOMMENDED_IDS } from '../data/mockData';
import { createRestorePoint, isTauriRuntime } from '../lib/winkitApi';
import { errorMessage, formatFullDate } from '../lib/utils';
import type {
  ApplyPlanResult,
  PageId,
  Snapshot,
  SystemHealth,
  TweakView,
} from '../types';

interface HomePageProps {
  health: SystemHealth;
  healthLoading: boolean;
  onRefreshHealth: () => void;
  tweaks: TweakView[];
  snapshots: Snapshot[];
  appearanceApplied: boolean;
  onNavigate: (page: PageId) => void;
  onApplied: (result: ApplyPlanResult) => void;
  onSnapshotsChange: (snapshots: Snapshot[]) => void;
}

export function HomePage({
  health,
  healthLoading,
  onRefreshHealth,
  tweaks,
  snapshots,
  appearanceApplied,
  onNavigate,
  onApplied,
  onSnapshotsChange,
}: HomePageProps) {
  const toast = useToast();
  const [planTweaks, setPlanTweaks] = useState<TweakView[] | null>(null);
  const [creatingPoint, setCreatingPoint] = useState(false);

  const isTauri = isTauriRuntime();

  const recommended = HOME_RECOMMENDED_IDS.map((id) => tweaks.find((tweak) => tweak.id === id)).filter(
    (tweak): tweak is TweakView => Boolean(tweak),
  );
  const remainingBasic = recommended.filter((tweak) => !tweak.applied);
  const hasBackup = snapshots.length > 0;

  const openBasicPlan = () => {
    if (remainingBasic.length === 0) {
      onNavigate('optimize');
      return;
    }
    setPlanTweaks(remainingBasic);
  };

  const handleCreateRestorePoint = async () => {
    if (creatingPoint) return;
    setCreatingPoint(true);
    try {
      const result = await createRestorePoint('首次开荒还原点');
      onSnapshotsChange(result.snapshots);
      toast.success('还原点已创建', '之后的所有优化都可以在安全中心逐项撤回或一键还原。');
    } catch (error) {
      toast.danger('还原点创建失败', errorMessage(error));
    } finally {
      setCreatingPoint(false);
    }
  };

  const steps: ChecklistStepView[] = [
    {
      id: 'restore-point',
      title: '创建还原点',
      description: hasBackup
        ? '已经有一份可用的备份。之后每一项改动，都可以在安全中心撤回。'
        : '动手前先留一条后路：创建一个还原点，之后每一项改动都能撤回。',
      done: hasBackup,
      actionLabel: hasBackup ? '查看还原点' : creatingPoint ? '创建中…' : '创建还原点',
      loading: creatingPoint,
      onAction: () => {
        if (hasBackup) onNavigate('safety');
        else void handleCreateRestorePoint();
      },
    },
    {
      id: 'basic-cleanup',
      title: '基础清爽优化',
      description:
        remainingBasic.length === 0
          ? '广告、推荐、小组件和菜单延迟都已处理完，基础清爽项全部生效。'
          : `关掉广告、推荐与小组件，顺手调快菜单——共 ${recommended.length} 项，可以先看清单再决定。`,
      done: remainingBasic.length === 0,
      actionLabel:
        remainingBasic.length === 0 ? '查看已优化项' : `立即优化（还剩 ${remainingBasic.length} 项）`,
      onAction: () => {
        if (remainingBasic.length === 0) onNavigate('optimize');
        else openBasicPlan();
      },
    },
    {
      id: 'desktop-style',
      title: '选一套桌面风格',
      description: appearanceApplied
        ? '桌面风格已经应用。想换换口味，或恢复 Windows 原生外观，随时都可以。'
        : '从 7 套预设里挑一套喜欢的，任务栏和强调色都能实时预览；不喜欢随时恢复原生。',
      done: appearanceApplied,
      actionLabel: appearanceApplied ? '继续微调风格' : '挑选风格',
      onAction: () => onNavigate('beautify'),
    },
  ];

  return (
    <div className="page home-page">
      <header className="home-hero">
        <div>
          <div className="page-eyebrow">
            <Sparkles size={13} aria-hidden="true" />
            {formatFullDate(new Date())} · 新机开荒
          </div>
          <h1 className="page-title">新电脑，先做对这三件事</h1>
          <p className="page-subtitle">
            不用懂注册表，也不用到处翻教程。WinKit 用大白话帮你体检新机、关掉广告和打扰，再把桌面调成喜欢的样子——每一步都能一键还原。
          </p>
        </div>
        <div className="home-hero__meta">
          <Badge tone="neutral" icon={<ShieldCheck size={12} aria-hidden="true" />}>
            零广告 · 零捆绑 · 零遥测
          </Badge>
          <Badge tone={isTauri ? 'success' : 'accent'} dot>
            {isTauri ? 'Tauri 桌面运行时' : '浏览器预览 · 模拟数据'}
          </Badge>
        </div>
      </header>

      <div className="home-grid">
        <QuickStartCard recommended={recommended} onOpenPlan={openBasicPlan} />

        <HealthCheckCard health={health} loading={healthLoading} onRefresh={onRefreshHealth} />

        <OnboardingChecklist steps={steps} />
      </div>

      <ApplyPlanModal
        open={planTweaks !== null}
        onClose={() => setPlanTweaks(null)}
        tweaks={planTweaks ?? []}
        title="预览「小白放心版」"
        kicker="先看清楚，再动手"
        subtitle={`下面是为你挑好的 ${planTweaks?.length ?? 0} 项基础清爽优化。不会关闭安全防护，也不会卸载任何系统组件。`}
        source="home"
        variant="recommended"
        onApplied={onApplied}
        onViewSnapshots={() => {
          setPlanTweaks(null);
          onNavigate('safety');
        }}
      />
    </div>
  );
}
