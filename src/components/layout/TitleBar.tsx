import { useEffect, useState } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { Copy, Menu, Minus, Moon, Sun, X } from 'lucide-react';
import { isTauriRuntime } from '../../lib/winkitApi';
import type { ResolvedTheme } from '../../types';
import { WinKitMark } from '../WinKitMark';
import { useToast } from '../ui/Toast';

interface TitleBarProps {
  pageTitle: string;
  resolvedTheme: ResolvedTheme;
  onToggleTheme: () => void;
  onOpenMobileNav: () => void;
}

export function TitleBar({ pageTitle, resolvedTheme, onToggleTheme, onOpenMobileNav }: TitleBarProps) {
  const toast = useToast();
  const [isMaximized, setIsMaximized] = useState(false);
  const isTauri = isTauriRuntime();

  useEffect(() => {
    if (!isTauri) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;

    const appWindow = getCurrentWindow();

    const syncMaximized = async () => {
      try {
        const maximized = await appWindow.isMaximized();
        if (!disposed) setIsMaximized(maximized);
      } catch {
        // Window API is best-effort here; controls still work directly.
      }
    };

    void (async () => {
      await syncMaximized();
      try {
        const off = await appWindow.onResized(() => {
          void syncMaximized();
        });
        if (disposed) off();
        else unlisten = off;
      } catch {
        // ignore
      }
    })();

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [isTauri]);

  const notifyBrowserPreview = () => {
    toast.info('这是浏览器预览', '最小化、最大化和关闭窗口需要在 Tauri 桌面应用中使用。');
  };

  const handleMinimize = () => {
    if (!isTauri) {
      notifyBrowserPreview();
      return;
    }
    void getCurrentWindow().minimize();
  };

  const handleToggleMaximize = () => {
    if (!isTauri) {
      notifyBrowserPreview();
      return;
    }
    void (async () => {
      try {
        const appWindow = getCurrentWindow();
        await appWindow.toggleMaximize();
        setIsMaximized(await appWindow.isMaximized());
      } catch {
        // ignore
      }
    })();
  };

  const handleClose = () => {
    if (!isTauri) {
      notifyBrowserPreview();
      return;
    }
    void getCurrentWindow().close();
  };

  const themeLabel = resolvedTheme === 'dark' ? '切换到浅色模式' : '切换到深色模式';

  return (
    <header className="titlebar" data-tauri-drag-region>
      <button
        type="button"
        className="mobile-menu-btn"
        aria-label="打开导航菜单"
        onClick={onOpenMobileNav}
      >
        <Menu size={18} aria-hidden="true" />
      </button>

      <div className="titlebar__brand" data-tauri-drag-region>
        <WinKitMark size={22} />
        <span className="titlebar__brand-name" data-tauri-drag-region>
          WinKit
          <span className="titlebar__version" data-tauri-drag-region>
            v0.1.0
          </span>
        </span>
      </div>

      <div className="titlebar__drag" data-tauri-drag-region>
        <span className="titlebar__page" data-tauri-drag-region>
          {pageTitle}
        </span>
      </div>

      <div className="titlebar__actions">
        <button
          type="button"
          className="titlebar__tool"
          aria-label={themeLabel}
          title={themeLabel}
          onClick={onToggleTheme}
        >
          {resolvedTheme === 'dark' ? (
            <Sun size={16} aria-hidden="true" />
          ) : (
            <Moon size={16} aria-hidden="true" />
          )}
        </button>

        <div className="window-controls">
          <button
            type="button"
            className="window-btn"
            aria-label="最小化窗口"
            title="最小化"
            onClick={handleMinimize}
          >
            <Minus size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="window-btn"
            aria-label={isMaximized ? '还原窗口' : '最大化窗口'}
            title={isMaximized ? '还原' : '最大化'}
            onClick={handleToggleMaximize}
          >
            {isMaximized ? (
              <Copy size={13} aria-hidden="true" />
            ) : (
              <span
                aria-hidden="true"
                style={{
                  display: 'block',
                  width: 11,
                  height: 11,
                  border: '1.4px solid currentColor',
                  borderRadius: 1.5,
                }}
              />
            )}
          </button>
          <button
            type="button"
            className="window-btn window-btn--close"
            aria-label="关闭窗口"
            title="关闭"
            onClick={handleClose}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
