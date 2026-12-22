import { useCallback, useEffect, useState } from 'react';
import { LoaderCircle, RefreshCw, TriangleAlert } from 'lucide-react';
import { Sidebar } from './components/layout/Sidebar';
import { TitleBar } from './components/layout/TitleBar';
import { useToast } from './components/ui/Toast';
import { WinKitMark } from './components/WinKitMark';
import { useTheme } from './hooks/useTheme';
import {
  applyTweakPlan,
  bootstrap,
  getSystemHealth,
  isTauriRuntime,
  mergeTweaks,
  resetDemoData,
  revertTweak,
} from './lib/winkitApi';
import { errorMessage } from './lib/utils';
import { AdvancedPage } from './pages/AdvancedPage';
import { AppsPage } from './pages/AppsPage';
import { BeautifyPage } from './pages/BeautifyPage';
import { HomePage } from './pages/HomePage';
import { OptimizePage } from './pages/OptimizePage';
import { SafetyPage } from './pages/SafetyPage';
import { SettingsPage } from './pages/SettingsPage';
import type {
  AppearanceApplyResult,
  AppearanceConfig,
  AppItem,
  ApplyPlanResult,
  PageId,
  RestoreAppearanceResult,
  RevertResult,
  Snapshot,
  SystemHealth,
  TweakView,
} from './types';

const PAGE_TITLES: Record<PageId, string> = {
  home: '首页 · 新机开荒',
  optimize: '一键优化',
  beautify: '桌面美化',
  apps: '装机必备',
  safety: '安全中心',
  advanced: '高级实验室',
  settings: '设置',
};

type BootState = 'loading' | 'ready' | 'error';

function readSidebarCollapsed(): boolean {
  try {
    return window.localStorage.getItem('winkit.sidebarCollapsed') === 'true';
  } catch {
    return false;
  }
}

export default function App() {
  const toast = useToast();
  const theme = useTheme();
  const isTauri = isTauriRuntime();

  const [bootState, setBootState] = useState<BootState>('loading');
  const [bootError, setBootError] = useState('');
  const [bootAttempt, setBootAttempt] = useState(0);

  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [tweaks, setTweaks] = useState<TweakView[]>([]);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [appliedAppearance, setAppliedAppearance] = useState<AppearanceConfig | null>(null);
  const [appliedPresetId, setAppliedPresetId] = useState<string | null>(null);
  const [apps, setApps] = useState<AppItem[]>([]);
  const [installedAppIds, setInstalledAppIds] = useState<string[]>([]);

  const [activePage, setActivePage] = useState<PageId>('home');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(readSidebarCollapsed);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [busyTweakId, setBusyTweakId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setBootState('loading');
    setBootError('');

    void (async () => {
      try {
        const data = await bootstrap();
        if (cancelled) return;
        setHealth(data.health);
        setTweaks(data.tweaks);
        setSnapshots(data.snapshots);
        setAppliedAppearance(data.appearance);
        setAppliedPresetId(data.appliedPresetId);
        setApps(data.apps);
        setInstalledAppIds(data.installedAppIds);
        setBootState('ready');
      } catch (error) {
        if (cancelled) return;
        setBootError(errorMessage(error));
        setBootState('error');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [bootAttempt]);

  useEffect(() => {
    try {
      window.localStorage.setItem('winkit.sidebarCollapsed', String(sidebarCollapsed));
    } catch {
      // ignore persistence errors
    }
  }, [sidebarCollapsed]);

  const navigate = useCallback((page: PageId) => {
    setActivePage(page);
    setMobileNavOpen(false);
  }, []);

  const refreshHealth = useCallback(async () => {
    if (healthLoading) return;
    setHealthLoading(true);
    try {
      const next = await getSystemHealth();
      setHealth(next);
      toast.info('新机体检已更新', '刷新率、磁盘与内存状态已重新读取，全部为只读检测。');
    } catch (error) {
      toast.danger('重新检测失败', errorMessage(error));
    } finally {
      setHealthLoading(false);
    }
  }, [healthLoading, toast]);

  const handleApplied = useCallback((result: ApplyPlanResult) => {
    setTweaks(mergeTweaks(result.detections));
    setSnapshots(result.snapshots);
  }, []);

  const handleSnapshotsChange = useCallback((next: Snapshot[]) => {
    setSnapshots(next);
  }, []);

  const handleApplyTweak = useCallback(
    async (tweak: TweakView) => {
      if (busyTweakId) return;
      setBusyTweakId(tweak.id);
      try {
        const result = await applyTweakPlan([tweak.id], {
          source: 'single',
          title: `单项优化 · ${tweak.title}`,
        });
        setTweaks(mergeTweaks(result.detections));
        setSnapshots(result.snapshots);
        toast.success(
          `已优化：${tweak.title}`,
          tweak.needsReboot
            ? '已保存还原点。这项改动需要重启电脑后完全生效。'
            : tweak.needsExplorerRestart
              ? '已保存还原点。桌面会闪一下完成刷新。'
              : '已保存还原点，可在安全中心随时恢复。',
        );
      } catch (error) {
        toast.danger('优化没有应用成功', errorMessage(error));
      } finally {
        setBusyTweakId(null);
      }
    },
    [busyTweakId, toast],
  );

  const handleRevertTweak = useCallback(
    async (tweak: TweakView) => {
      if (busyTweakId) return;
      setBusyTweakId(tweak.id);
      try {
        const result = await revertTweak(tweak.id);
        setTweaks(mergeTweaks(result.detections));
        setSnapshots(result.snapshots);
        toast.success(`已恢复默认：${tweak.title}`, '这项改动已回到 Windows 默认状态。');
      } catch (error) {
        toast.danger('恢复默认失败', errorMessage(error));
      } finally {
        setBusyTweakId(null);
      }
    },
    [busyTweakId, toast],
  );

  const handleSnapshotReverted = useCallback(
    (result: RevertResult, appearanceChanged: boolean) => {
      setTweaks(mergeTweaks(result.detections));
      setSnapshots(result.snapshots);
      if (appearanceChanged) {
        setAppliedAppearance(result.appearance);
        setAppliedPresetId(result.appliedPresetId);
      }
    },
    [],
  );

  const handleAppearanceApplied = useCallback((result: AppearanceApplyResult) => {
    setAppliedAppearance(result.appearance);
    setAppliedPresetId(result.appliedPresetId);
    setSnapshots(result.snapshots);
  }, []);

  const handleAppearanceRestored = useCallback((result: RestoreAppearanceResult) => {
    setAppliedAppearance(result.appearance);
    setAppliedPresetId(result.appliedPresetId);
    setSnapshots(result.snapshots);
  }, []);

  const handleInstalled = useCallback((appId: string) => {
    setInstalledAppIds((previous) => (previous.includes(appId) ? previous : [...previous, appId]));
  }, []);

  const handleResetDemoData = useCallback(async () => {
    try {
      resetDemoData();
      const data = await bootstrap();
      setHealth(data.health);
      setTweaks(data.tweaks);
      setSnapshots(data.snapshots);
      setAppliedAppearance(data.appearance);
      setAppliedPresetId(data.appliedPresetId);
      setApps(data.apps);
      setInstalledAppIds(data.installedAppIds);
      toast.success('演示数据已重置', '界面回到初始的新机开荒状态；系统设置和其他真实改动不会被影响。');
    } catch (error) {
      toast.danger('重置失败', errorMessage(error));
    }
  }, [toast]);

  /* ------------------------------ Boot ---------------------------- */

  if (bootState !== 'ready' || !health) {
    const failed = bootState === 'error';
    return (
      <>
        {!isTauri ? <div className="mica-backdrop" aria-hidden="true" /> : null}
        <div className="app-shell">
          <TitleBar
            pageTitle={failed ? '启动遇到问题' : '正在启动…'}
            resolvedTheme={theme.resolved}
            onToggleTheme={theme.toggleResolved}
            onOpenMobileNav={() => setMobileNavOpen(true)}
          />
          <div className="app-body">
            <main className="main">
              <div className="boot-screen" role="status" aria-live="polite">
                {failed ? (
                  <>
                    <span className="boot-screen__mark boot-screen__mark--error">
                      <TriangleAlert size={26} strokeWidth={1.9} aria-hidden="true" />
                    </span>
                    <div className="boot-screen__title">启动时遇到了一点问题</div>
                    <p className="boot-screen__desc">
                      {bootError || '没有读取到系统状态。'} 你的系统设置没有被修改，可以重新加载再试一次。
                    </p>
                    <div className="boot-screen__actions">
                      <button
                        type="button"
                        className="btn btn--primary"
                        onClick={() => setBootAttempt((attempt) => attempt + 1)}
                      >
                        <RefreshCw size={15} aria-hidden="true" />
                        重新加载
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="boot-screen__mark">
                      <WinKitMark size={56} />
                    </span>
                    <div className="boot-screen__title">正在读取这台电脑的状态…</div>
                    <p className="boot-screen__desc">
                      {isTauri
                        ? '正在通过只读接口检查系统版本、刷新率、磁盘与内存，不会修改任何设置。'
                        : '正在载入内置模拟数据，你可以在浏览器里完整体验 WinKit 的界面与流程。'}
                    </p>
                    <div className="boot-screen__loader">
                      <LoaderCircle size={15} className="spin-icon" aria-hidden="true" />
                      正在准备新机体检与还原点…
                    </div>
                  </>
                )}
              </div>
            </main>
          </div>
        </div>
      </>
    );
  }

  const currentHealth: SystemHealth = health;

  const renderPage = () => {
    switch (activePage) {
      case 'home':
        return (
          <HomePage
            health={currentHealth}
            healthLoading={healthLoading}
            onRefreshHealth={() => {
              void refreshHealth();
            }}
            tweaks={tweaks}
            snapshots={snapshots}
            appearanceApplied={appliedAppearance !== null}
            onNavigate={navigate}
            onApplied={handleApplied}
            onSnapshotsChange={handleSnapshotsChange}
          />
        );
      case 'optimize':
        return (
          <OptimizePage
            tweaks={tweaks}
            busyTweakId={busyTweakId}
            onApplyTweak={handleApplyTweak}
            onRevertTweak={handleRevertTweak}
            onApplied={handleApplied}
            onNavigate={navigate}
          />
        );
      case 'beautify':
        return (
          <BeautifyPage
            appliedAppearance={appliedAppearance}
            appliedPresetId={appliedPresetId}
            onAppearanceApplied={handleAppearanceApplied}
            onAppearanceRestored={handleAppearanceRestored}
          />
        );
      case 'apps':
        return <AppsPage apps={apps} installedAppIds={installedAppIds} onInstalled={handleInstalled} />;
      case 'safety':
        return (
          <SafetyPage
            tweaks={tweaks}
            snapshots={snapshots}
            appliedAppearance={appliedAppearance}
            appliedPresetId={appliedPresetId}
            busyTweakId={busyTweakId}
            onRevertTweak={handleRevertTweak}
            onSnapshotReverted={handleSnapshotReverted}
            onAppearanceRestored={handleAppearanceRestored}
          />
        );
      case 'advanced':
        return (
          <AdvancedPage
            tweaks={tweaks}
            busyTweakId={busyTweakId}
            onApplyTweak={handleApplyTweak}
            onRevertTweak={handleRevertTweak}
          />
        );
      case 'settings':
        return (
          <SettingsPage
            themeMode={theme.mode}
            resolvedTheme={theme.resolved}
            appAccent={theme.accent}
            onSetThemeMode={theme.setMode}
            onSetAppAccent={theme.setAccent}
            onResetDemoData={handleResetDemoData}
          />
        );
      default:
        return null;
    }
  };

  return (
    <>
      {!isTauri ? <div className="mica-backdrop" aria-hidden="true" /> : null}
      <div className="app-shell">
        <TitleBar
          pageTitle={PAGE_TITLES[activePage]}
          resolvedTheme={theme.resolved}
          onToggleTheme={theme.toggleResolved}
          onOpenMobileNav={() => setMobileNavOpen(true)}
        />

        <div className="app-body">
          <Sidebar
            activePage={activePage}
            onNavigate={navigate}
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((collapsed) => !collapsed)}
            mobileOpen={mobileNavOpen}
            onCloseMobile={() => setMobileNavOpen(false)}
          />

          <main className="main" id="main-content" key={activePage}>
            {renderPage()}
          </main>
        </div>
      </div>
    </>
  );
}
