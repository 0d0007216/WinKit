import type { LucideIcon } from 'lucide-react';
import {
  FlaskConical,
  House,
  Package,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { PageId } from '../../types';

interface NavEntry {
  id: PageId;
  label: string;
  icon: LucideIcon;
  tag?: string;
  variant?: 'advanced';
}

const PRIMARY_NAV: NavEntry[] = [
  { id: 'home', label: '首页', icon: House },
  { id: 'optimize', label: '一键优化', icon: Sparkles },
  { id: 'beautify', label: '桌面美化', icon: Palette },
  { id: 'apps', label: '装机必备', icon: Package },
  { id: 'safety', label: '安全中心', icon: ShieldCheck },
];

const FOOTER_NAV: NavEntry[] = [
  { id: 'advanced', label: '高级实验室', icon: FlaskConical, tag: '实验', variant: 'advanced' },
  { id: 'settings', label: '设置', icon: Settings },
];

interface SidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activePage,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const renderItem = (entry: NavEntry) => {
    const active = activePage === entry.id;
    const Icon = entry.icon;
    const showTitle = collapsed && !mobileOpen ? entry.label : undefined;

    return (
      <button
        key={entry.id}
        type="button"
        className={`nav-item${entry.variant === 'advanced' ? ' nav-item--advanced' : ''}`}
        aria-current={active ? 'page' : undefined}
        title={showTitle}
        onClick={() => onNavigate(entry.id)}
      >
        <span className="nav-item__icon">
          <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
        </span>
        <span className="nav-item__label">{entry.label}</span>
        {entry.tag ? <span className="nav-item__tag">{entry.tag}</span> : null}
      </button>
    );
  };

  return (
    <>
      <aside
        className="sidebar"
        aria-label="主导航"
        data-collapsed={collapsed ? 'true' : 'false'}
        data-mobile-open={mobileOpen ? 'true' : 'false'}
      >
        <div className="sidebar__top">
          <span className="sidebar__caption">导航</span>
          <button
            type="button"
            className="sidebar__collapse"
            aria-label={collapsed ? '展开侧边栏' : '收起侧边栏'}
            title={collapsed ? '展开侧边栏' : '收起侧边栏'}
            onClick={onToggleCollapse}
          >
            {collapsed ? (
              <PanelLeftOpen size={17} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={17} aria-hidden="true" />
            )}
          </button>
        </div>

        <nav className="sidebar__nav" aria-label="功能导航">
          {PRIMARY_NAV.map(renderItem)}
        </nav>

        <div className="sidebar__spacer" />
        <div className="sidebar__divider" role="presentation" />

        <nav className="sidebar__nav" aria-label="辅助导航">
          {FOOTER_NAV.map(renderItem)}
        </nav>

        <div className="sidebar__footnote" title="所有改动均在本机完成，不收集遥测">
          <ShieldCheck size={13} aria-hidden="true" />
          <span>本机运行 · 零遥测</span>
        </div>
      </aside>

      {mobileOpen ? (
        <button
          type="button"
          className="mobile-scrim"
          aria-label="关闭导航菜单"
          onClick={onCloseMobile}
        />
      ) : null}
    </>
  );
}
