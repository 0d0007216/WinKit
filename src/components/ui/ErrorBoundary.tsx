import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw, TriangleAlert } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || '界面渲染时发生未知错误。',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('WinKit UI ErrorBoundary caught:', error, info);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
          background: 'var(--bg-canvas, #f3f5f8)',
          color: 'var(--text-primary, #1f2328)',
          fontFamily: 'var(--font-ui, "Segoe UI Variable", "Microsoft YaHei UI", sans-serif)',
        }}
      >
        <div
          style={{
            maxWidth: 460,
            width: '100%',
            padding: 24,
            borderRadius: 12,
            background: 'var(--bg-card, #ffffff)',
            border: '1px solid var(--border-subtle, rgba(0,0,0,0.08))',
            boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <TriangleAlert size={20} color="#d97706" />
            <h2 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>界面遇到了一个小问题</h2>
          </div>
          <p style={{ fontSize: 13, lineHeight: 1.6, opacity: 0.85, marginBottom: 12 }}>
            WinKit 已拦住这次渲染异常，没有对你的系统做任何修改。你可以重新加载界面，或把下面的提示反馈给我们。
          </p>
          <pre
            style={{
              fontSize: 12,
              padding: 10,
              borderRadius: 8,
              background: 'rgba(128,128,128,0.1)',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              marginBottom: 16,
            }}
          >
            {this.state.message}
          </pre>
          <button
            type="button"
            onClick={this.handleReload}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 14px',
              borderRadius: 8,
              border: 'none',
              background: '#2563eb',
              color: '#ffffff',
              fontSize: 13,
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            <RefreshCw size={14} />
            重新加载 WinKit
          </button>
        </div>
      </div>
    );
  }
}
