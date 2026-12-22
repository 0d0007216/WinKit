import { useState, type CSSProperties } from 'react';
import {
  Check,
  CircleAlert,
  CircleCheck,
  Languages,
  Laptop,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Scale,
  Settings,
  Sun,
  TriangleAlert,
} from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { WinKitMark } from '../components/WinKitMark';
import { isTauriRuntime } from '../lib/winkitApi';
import type { AccentId, ResolvedTheme, ThemeMode } from '../types';

const THEME_OPTIONS: Array<{ value: ThemeMode; label: string; icon: typeof Monitor }> = [
  { value: 'system', label: '跟随系统', icon: Monitor },
  { value: 'light', label: '浅色', icon: Sun },
  { value: 'dark', label: '深色', icon: Moon },
];

const APP_ACCENTS: Array<{ id: AccentId; name: string; color: string }> = [
  { id: 'blue', name: 'Windows 蓝', color: '#0F6CBD' },
  { id: 'teal', name: '湖水青', color: '#0B716D' },
  { id: 'violet', name: '鸢尾紫', color: '#5B46B8' },
  { id: 'berry', name: '莓果红', color: '#A52D55' },
  { id: 'amber', name: '琥珀橙', color: '#9C5A12' },
];

interface SettingsPageProps {
  themeMode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  appAccent: AccentId;
  onSetThemeMode: (mode: ThemeMode) => void;
  onSetAppAccent: (accent: AccentId) => void;
  onResetDemoData: () => Promise<void>;
}

export function SettingsPage({
  themeMode,
  resolvedTheme,
  appAccent,
  onSetThemeMode,
  onSetAppAccent,
  onResetDemoData,
}: SettingsPageProps) {
  const [resetting, setResetting] = useState(false);
  const isTauri = isTauriRuntime();

  const handleReset = async () => {
    if (resetting) return;
    setResetting(true);
    try {
      await onResetDemoData();
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="page settings-page">
      <header className="page-header">
        <div>
          <div className="page-eyebrow">
            <Settings size={13} aria-hidden="true" />
            外观 · 语言 · 运行环境 · 许可
          </div>
          <h1 className="page-title">设置</h1>
          <p className="page-subtitle">
            调整 WinKit 窗口自己的外观，查看运行方式与许可信息。这里不会修改系统设置，也不会影响已经应用的优化。
          </p>
        </div>
        <div className="page-header__actions">
          <Badge tone="neutral">界面语言：简体中文</Badge>
          <Badge tone="neutral">WinKit v0.1.0</Badge>
        </div>
      </header>

      <div className="settings-stack">
        <section className="card settings-section" aria-labelledby="settings-appearance-title">
          <div className="card__header">
            <div>
              <h2 id="settings-appearance-title" className="card__title">
                外观与主题
              </h2>
              <p className="card__desc">
                调整 WinKit 窗口本身的明暗和强调色。它和“桌面美化”里应用到系统的桌面风格互不影响。
              </p>
            </div>
          </div>

          <div className="settings-list">
            <div className="settings-row">
              <div className="settings-row__main">
                <div className="settings-row__title">
                  主题模式
                  <Badge tone="neutral">当前：{resolvedTheme === 'dark' ? '深色' : '浅色'}</Badge>
                </div>
                <div className="settings-row__desc">
                  “跟随系统”会随 Windows 的深浅色设置自动切换；标题栏右侧的按钮可以快速在浅色和深色之间切换。
                </div>
              </div>
              <div className="settings-row__control">
                <div className="segmented" role="group" aria-label="WinKit 主题模式">
                  {THEME_OPTIONS.map((option) => {
                    const OptionIcon = option.icon;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        className="segmented__item"
                        aria-pressed={themeMode === option.value}
                        onClick={() => onSetThemeMode(option.value)}
                      >
                        <OptionIcon size={13} aria-hidden="true" />
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="settings-row">
              <div className="settings-row__main">
                <div className="settings-row__title">
                  <Palette size={14} aria-hidden="true" />
                  界面强调色
                </div>
                <div className="settings-row__desc">
                  用于按钮、开关、选中项和焦点环。桌面美化里的“强调色”只影响任务栏与迷你预览，两者互不干扰。
                </div>
              </div>
              <div className="settings-row__control">
                <div className="settings-swatches" role="group" aria-label="界面强调色">
                  {APP_ACCENTS.map((accent) => (
                    <button
                      key={accent.id}
                      type="button"
                      className="settings-swatch"
                      style={{ '--swatch': accent.color } as CSSProperties}
                      aria-label={`界面强调色：${accent.name}`}
                      aria-pressed={appAccent === accent.id}
                      title={accent.name}
                      onClick={() => onSetAppAccent(accent.id)}
                    >
                      {appAccent === accent.id ? (
                        <Check size={12} strokeWidth={2.8} aria-hidden="true" />
                      ) : null}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="card settings-section" aria-labelledby="settings-language-title">
          <div className="card__header">
            <div>
              <h2 id="settings-language-title" className="card__title">
                语言与文案
              </h2>
              <p className="card__desc">界面与说明全部使用简体中文，所有术语都配有大白话解释。</p>
            </div>
          </div>

          <div className="settings-list">
            <div className="settings-row">
              <div className="settings-row__main">
                <div className="settings-row__title">
                  <Languages size={14} aria-hidden="true" />
                  界面语言
                </div>
                <div className="settings-row__desc">
                  首发版本只提供简体中文，避免半翻译状态造成误解。English 与繁體中文已列入后续计划。
                </div>
              </div>
              <div className="settings-row__control">
                <span className="language-option">
                  <Check size={13} aria-hidden="true" />
                  简体中文（当前）
                </span>
                <span className="language-option language-option--disabled">English · 规划中</span>
              </div>
            </div>

            <div className="settings-row">
              <div className="settings-row__main">
                <div className="settings-row__title">文案风格</div>
                <div className="settings-row__desc">
                  先讲人话、再放技术细节：每项优化都有一句话收益说明，注册表和策略键收在可展开的“技术细节”里；不写恐吓式文案，也不编造电脑评分。
                </div>
              </div>
              <div className="settings-row__control">
                <Badge tone="accent">人话优先</Badge>
              </div>
            </div>
          </div>
        </section>

        <section className="card settings-section" aria-labelledby="settings-runtime-title">
          <div className="card__header">
            <div>
              <h2 id="settings-runtime-title" className="card__title">
                运行环境与本地数据
              </h2>
              <p className="card__desc">
                WinKit 不收集遥测、不上传系统信息；系统体检只读，所有写入都由你明确确认后才发生。
              </p>
            </div>
          </div>

          <div className="settings-list">
            <div className="settings-row">
              <div className="settings-row__main">
                <div className="settings-row__title">
                  <Laptop size={14} aria-hidden="true" />
                  当前运行环境
                </div>
                <div className="settings-row__desc">
                  {isTauri
                    ? '正在 Tauri 2 桌面 WebView 中运行。需要管理员权限的项目会由独立 winkit-helper 一次性请求 UAC 授权。'
                    : '正在普通浏览器中预览。页面使用内置模拟数据，所有操作都不会真正修改这台电脑的系统设置。'}
                </div>
              </div>
              <div className="settings-row__control">
                <Badge tone={isTauri ? 'success' : 'accent'} dot>
                  {isTauri ? 'Tauri 2 桌面运行时' : '浏览器预览 · 模拟数据'}
                </Badge>
              </div>
            </div>

            <div className="settings-row">
              <div className="settings-row__main">
                <div className="settings-row__title">本地数据与演示状态</div>
                <div className="settings-row__desc">
                  主题、侧边栏折叠状态、模拟优化记录和演示还原点只保存在这台设备的本地存储中。重置不会撤销系统里已经生效的改动，只清空当前界面里的演示与偏好。
                </div>
              </div>
              <div className="settings-row__control">
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  disabled={resetting}
                  onClick={() => void handleReset()}
                >
                  <RotateCcw size={13} className={resetting ? 'spin-icon' : undefined} aria-hidden="true" />
                  {resetting ? '正在重置…' : '重置演示数据'}
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="card settings-section" aria-labelledby="settings-about-title">
          <div className="card__header">
            <div>
              <h2 id="settings-about-title" className="card__title">
                关于 WinKit
              </h2>
              <p className="card__desc">新电脑开荒助手：体检、优化、装机与桌面美化，一套就够。</p>
            </div>
          </div>

          <div className="about-card">
            <div className="about-card__top">
              <span className="about-card__mark">
                <WinKitMark size={48} />
              </span>
              <div>
                <div className="about-card__name">
                  WinKit
                  <span className="about-card__version">v0.1.0</span>
                </div>
                <div className="about-card__tagline">
                  面向 Windows 11（21H2 – 25H2）新机小白的一站式开荒工具
                </div>
              </div>
            </div>

            <p className="about-card__desc">
              WinKit 把“新电脑该做什么”拆成三件不费脑的事：用大白话体检新机、关掉广告和打扰、挑一套顺眼的桌面风格，再从 Winget 三层清单里装上真正需要的软件。主程序始终以普通权限运行，只在写入系统设置时通过独立 helper 请求一次 UAC 授权；每一处改动都会先保存快照。
            </p>

            <div className="about-features">
              <span className="tag tag--accent">零广告</span>
              <span className="tag tag--accent">零捆绑</span>
              <span className="tag tag--accent">零遥测</span>
              <span className="tag">数据驱动优化</span>
              <span className="tag">全可逆快照</span>
              <span className="tag">免管理员体检</span>
              <span className="tag">Tauri 2 + Rust</span>
            </div>

            <div className="license-box">
              <div className="license-box__head">
                <Scale size={15} aria-hidden="true" />
                <span className="license-box__title">MITNC-1.0 · MIT + NO CLAUSE License</span>
                <span className="license-box__spdx">LicenseRef-MITNC-1.0</span>
              </div>
              <p className="license-box__text">
                项目本体采用 MIT + NO CLAUSE License（即 README 中说明的 MITNC-1.0），完整条款见项目根目录的 LICENSE 文件。
              </p>
              <ul className="license-points">
                <li className="license-point">
                  <CircleCheck size={13} aria-hidden="true" />
                  <span>个人、团队、学术机构与商业公司均可自由使用、修改和分发，整体接近 MIT 的宽松授权。</span>
                </li>
                <li className="license-point license-point--exclude">
                  <CircleAlert size={13} aria-hidden="true" />
                  <span>明确排除 Anthropic, PBC 及其关联方、爬虫、模型和评估管线（详见 LICENSE 第 2 节）。</span>
                </li>
                <li className="license-point license-point--exclude">
                  <TriangleAlert size={13} aria-hidden="true" />
                  <span>属于源码可用（Source-Available）协议，并不是 OSI 认证的传统开源协议。</span>
                </li>
                <li className="license-point">
                  <CircleCheck size={13} aria-hidden="true" />
                  <span>通过 Winget 安装的第三方软件仍遵循各自原始许可，WinKit 不重新打包，也不会改变它们的授权。</span>
                </li>
              </ul>
            </div>
          </div>
        </section>
      </div>

      <div className="settings-footnote">
        <span>WinKit v0.1.0</span>
        <span aria-hidden="true">·</span>
        <span>LicenseRef-MITNC-1.0</span>
        <span aria-hidden="true">·</span>
        <span>零广告 · 零捆绑 · 零遥测</span>
        <span aria-hidden="true">·</span>
        <span>本地运行，数据不出设备</span>
      </div>
    </div>
  );
}
