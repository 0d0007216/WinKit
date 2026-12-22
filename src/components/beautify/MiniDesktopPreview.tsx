import { useMemo, type CSSProperties } from 'react';
import {
  CalendarDays,
  Check,
  Compass,
  Folder,
  FolderDown,
  Monitor,
  Music2,
  PanelsTopLeft,
  Play,
  Search,
  Settings,
  ShoppingBag,
  SkipBack,
  SkipForward,
  Sun,
  Timer,
  Trash2,
  Volume2,
  Wifi,
} from 'lucide-react';
import {
  DEFAULT_LUME_WIDGETS,
  WALLPAPER_LABELS,
  getDesktopAccent,
} from '../../data/mockData';
import { formatTime } from '../../lib/utils';
import type { AppearanceConfig, LumeWidgetConfig } from '../../types';

const TASKBAR_STYLE_LABELS: Record<AppearanceConfig['taskbarStyle'], string> = {
  transparent: '透明',
  acrylic: '亚克力',
  blur: '柔和模糊',
  solid: '纯色',
};

const SEARCH_LABELS: Record<AppearanceConfig['searchBox'], string> = {
  hidden: '无搜索框',
  icon: '仅搜索图标',
  box: '完整搜索框',
};

const WEEKDAY_SHORT = ['一', '二', '三', '四', '五', '六', '日'];

interface MiniDesktopPreviewProps {
  appearance: AppearanceConfig;
  variant?: 'live' | 'thumb';
  /** Lume-inspired glass widgets. Purely visual preview state. */
  lumeWidgets?: LumeWidgetConfig;
}

/**
 * A live, dependency-free miniature Windows 11 desktop. Every size is
 * expressed in container query units (cqw), so the same component renders
 * crisply as a full live preview or as a tiny preset thumbnail.
 */
export function MiniDesktopPreview({
  appearance,
  variant = 'live',
  lumeWidgets,
}: MiniDesktopPreviewProps) {
  const accent = getDesktopAccent(appearance.accent);
  const lume = lumeWidgets ?? DEFAULT_LUME_WIDGETS;
  const now = useMemo(() => new Date(), []);
  const timeText = formatTime(now);
  const dateText = useMemo(
    () =>
      new Intl.DateTimeFormat('zh-CN', {
        month: 'numeric',
        day: 'numeric',
        weekday: 'short',
      }).format(now),
    [now],
  );

  const lumeDateText = `${now.getMonth() + 1}月${now.getDate()}日 · 周${
    WEEKDAY_SHORT[(now.getDay() + 6) % 7]
  }`;

  const weekDays = useMemo(() => {
    const offset = now.getDay() === 0 ? -6 : 1 - now.getDay();
    const monday = new Date(now);
    monday.setDate(now.getDate() + offset);
    return WEEKDAY_SHORT.map((dow, index) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + index);
      return {
        key: `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`,
        dow,
        day: date.getDate(),
        isToday:
          date.getDate() === now.getDate() &&
          date.getMonth() === now.getMonth() &&
          date.getFullYear() === now.getFullYear(),
      };
    });
  }, [now]);

  const style = { '--mini-accent': accent.color } as CSSProperties;
  const styleLabel = TASKBAR_STYLE_LABELS[appearance.taskbarStyle];
  const hasLume =
    lume.dynamicIsland || lume.glassClock || lume.pomodoro || lume.musicStrip;
  const hasLumeRow = lume.glassClock || lume.pomodoro || lume.musicStrip;

  const lumeSummary = [
    lume.dynamicIsland ? '顶部灵动岛' : null,
    lume.glassClock ? '玻璃时钟日历' : null,
    lume.pomodoro ? '番茄钟待办' : null,
    lume.musicStrip ? 'SMTC 音乐条' : null,
  ]
    .filter((item): item is string => Boolean(item))
    .join('、');

  const ariaLabel =
    variant === 'live'
      ? `桌面效果预览：${appearance.theme === 'dark' ? '深色' : '浅色'}主题，${WALLPAPER_LABELS[appearance.wallpaper]}壁纸，任务栏${appearance.taskbarAlignment === 'center' ? '居中' : '靠左'}且为${styleLabel}材质，强调色${accent.name}，${SEARCH_LABELS[appearance.searchBox]}，小组件${appearance.widgets ? '开启' : '关闭'}${lumeSummary ? `，Lume 灵动组件开启（${lumeSummary}）` : '，Lume 灵动组件关闭'}。`
      : undefined;

  const mainTaskbarItems = (
    <>
      <span className="mini-start" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </span>

      {appearance.searchBox === 'box' ? (
        <span className="mini-search-pill">
          <span className="mini-glyph">
            <Search />
          </span>
          <span className="mini-search-pill__label">搜索</span>
        </span>
      ) : null}

      {appearance.searchBox === 'icon' ? (
        <span className="mini-search-icon">
          <span className="mini-glyph">
            <Search />
          </span>
        </span>
      ) : null}

      <span className="mini-task-glyph">
        <span className="mini-glyph">
          <PanelsTopLeft />
        </span>
      </span>

      <span className="mini-app-btn mini-app-btn--accent mini-app-btn--active">
        <span className="mini-glyph">
          <Compass />
        </span>
      </span>
      <span className="mini-app-btn mini-app-btn--folder">
        <span className="mini-glyph">
          <Folder />
        </span>
      </span>
      <span className="mini-app-btn mini-app-btn--shop">
        <span className="mini-glyph">
          <ShoppingBag />
        </span>
      </span>
      <span className="mini-app-btn">
        <span className="mini-glyph">
          <Settings />
        </span>
      </span>
    </>
  );

  return (
    <div
      className={`mini-desk mini-desk--${variant}`}
      data-theme={appearance.theme}
      data-wallpaper={appearance.wallpaper}
      data-taskbar-style={appearance.taskbarStyle}
      data-align={appearance.taskbarAlignment}
      data-lume={hasLume ? 'true' : undefined}
      style={style}
      role={variant === 'live' ? 'img' : undefined}
      aria-label={ariaLabel}
      aria-hidden={variant === 'thumb' ? true : undefined}
    >
      <div className="mini-desk__wallpaper">
        <span className="mini-desk__shape mini-desk__shape--1" />
        <span className="mini-desk__shape mini-desk__shape--2" />
        <span className="mini-desk__shape mini-desk__shape--3" />
      </div>

      <div className="mini-icons">
        <div className="mini-desktop-icon">
          <span className="mini-desktop-icon__tile">
            <span className="mini-glyph">
              <Monitor />
            </span>
          </span>
          <span>此电脑</span>
        </div>
        <div className="mini-desktop-icon">
          <span className="mini-desktop-icon__tile">
            <span className="mini-glyph">
              <Trash2 />
            </span>
          </span>
          <span>回收站</span>
        </div>
        <div className="mini-desktop-icon">
          <span className="mini-desktop-icon__tile">
            <span className="mini-glyph">
              <Compass />
            </span>
          </span>
          <span>浏览器</span>
        </div>
      </div>

      <div className="mini-window">
        <div className="mini-window__bar">
          <span className="mini-window__dot" />
          <span className="mini-window__dot" />
          <span className="mini-window__dot" />
          <span className="mini-window__title">WinKit</span>
        </div>
        <div className="mini-window__body">
          <div className="mini-window__nav">
            <span className="mini-window__nav-item mini-window__nav-item--active" />
            <span className="mini-window__nav-item" />
            <span className="mini-window__nav-item" />
            <span className="mini-window__nav-item" />
          </div>
          <div className="mini-window__main">
            <span className="mini-window__heading" />
            <span className="mini-window__line mini-window__line--w1" />
            <span className="mini-window__line mini-window__line--w2" />
            <span className="mini-window__line mini-window__line--w3" />
            <div className="mini-window__row">
              <span className="mini-window__pill">应用</span>
              <span className="mini-window__pill mini-window__pill--soft">取消</span>
            </div>
          </div>
        </div>
      </div>

      {appearance.widgets ? (
        <div className="mini-widgets">
          <div className="mini-widget">
            <span className="mini-widget__icon">
              <span className="mini-glyph">
                <Sun />
              </span>
            </span>
            <div className="mini-widget__body">
              <span className="mini-widget__value">22°</span>
              <span className="mini-widget__caption">晴 · 空气优</span>
            </div>
          </div>
          <div className="mini-widget">
            <span className="mini-widget__icon">
              <span className="mini-glyph">
                <CalendarDays />
              </span>
            </span>
            <div className="mini-widget__body">
              <span className="mini-widget__value">{timeText}</span>
              <span className="mini-widget__caption">{dateText}</span>
            </div>
          </div>
        </div>
      ) : null}

      {lume.dynamicIsland ? (
        <div className="mini-island" aria-hidden="true">
          <span className="mini-island__album">
            <span className="mini-glyph">
              <Music2 />
            </span>
          </span>
          <span className="mini-island__title">Lume Radio</span>
          <span className="mini-island__wave">
            <i />
            <i />
            <i />
            <i />
          </span>
          <span className="mini-island__shelf">
            <span className="mini-glyph">
              <FolderDown />
            </span>
            <span>拖入暂存</span>
          </span>
        </div>
      ) : null}

      {hasLumeRow ? (
        <div className="mini-lume-row" aria-hidden="true">
          {lume.glassClock ? (
            <div className="mini-lume-card mini-glass-clock">
              <div className="mini-glass-clock__top">
                <span className="mini-glass-clock__time">{timeText}</span>
                <span className="mini-glass-clock__date">{lumeDateText}</span>
              </div>
              <div className="mini-glass-clock__week">
                {weekDays.map((day) => (
                  <span
                    key={day.key}
                    className={`mini-glass-clock__day${day.isToday ? ' is-today' : ''}`}
                  >
                    <span className="mini-glass-clock__dow">{day.dow}</span>
                    <span className="mini-glass-clock__num">{day.day}</span>
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {lume.pomodoro ? (
            <div className="mini-lume-card mini-focus">
              <div className="mini-focus__ring">
                <span className="mini-focus__time">25:00</span>
              </div>
              <div className="mini-focus__body">
                <span className="mini-focus__heading">
                  <span className="mini-glyph">
                    <Timer />
                  </span>
                  番茄钟 · 待办
                </span>
                <span className="mini-focus__task mini-focus__task--done">
                  <span className="mini-focus__check">
                    <Check />
                  </span>
                  整理桌面
                </span>
                <span className="mini-focus__task">
                  <span className="mini-focus__check" />
                  备份驱动
                </span>
              </div>
            </div>
          ) : null}

          {lume.musicStrip ? (
            <div className="mini-lume-card mini-smtc">
              <span className="mini-smtc__art">
                <span className="mini-glyph">
                  <Music2 />
                </span>
              </span>
              <div className="mini-smtc__meta">
                <span className="mini-smtc__title">Lume Radio</span>
                <span className="mini-smtc__artist">SMTC · 正在播放</span>
                <span className="mini-smtc__progress">
                  <span />
                </span>
              </div>
              <div className="mini-smtc__controls">
                <span className="mini-smtc__btn">
                  <span className="mini-glyph">
                    <SkipBack />
                  </span>
                </span>
                <span className="mini-smtc__btn mini-smtc__btn--play">
                  <span className="mini-glyph">
                    <Play />
                  </span>
                </span>
                <span className="mini-smtc__btn">
                  <span className="mini-glyph">
                    <SkipForward />
                  </span>
                </span>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="mini-taskbar">
        {appearance.taskbarAlignment === 'center' ? <div className="mini-taskbar__spacer" /> : null}

        <div className="mini-taskbar__group">{mainTaskbarItems}</div>

        <div className="mini-taskbar__spacer" />

        <div className="mini-taskbar__tray">
          <span className="mini-tray__icons">
            <span className="mini-glyph">
              <Wifi />
            </span>
            <span className="mini-glyph">
              <Volume2 />
            </span>
          </span>
          <span className="mini-tray__time">
            <span>{timeText}</span>
            <span className="mini-tray__date">{dateText}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
