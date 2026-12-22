import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ClipboardCopy,
  Download,
  FileCode2,
  Globe2,
  Info,
  ShieldCheck,
  TriangleAlert,
  UserRound,
} from 'lucide-react';
import { Badge, type BadgeTone } from '../ui/Badge';
import { useToast } from '../ui/Toast';
import { errorMessage } from '../../lib/utils';
import {
  DEFAULT_UNATTEND_OPTIONS,
  UNATTEND_FILENAME,
  UNATTEND_LOCALE,
  buildAutounattendXml,
  sanitizeLocalUsername,
  type UnattendOptions,
} from '../../lib/unattend';

type BooleanOptionKey = Exclude<keyof UnattendOptions, 'username'>;

interface OptionMeta {
  key: BooleanOptionKey;
  title: string;
  hint: string;
  badge?: { label: string; tone: BadgeTone };
}

const OPTION_META: OptionMeta[] = [
  {
    key: 'bypassNro',
    title: '跳过强制微软账户（BypassNRO）',
    hint: '写入 BypassNRO 并在 OOBE 隐藏微软账户登录页，直接用本地账户进入桌面。',
    badge: { label: '推荐', tone: 'success' },
  },
  {
    key: 'bypassHardware',
    title: '跳过 Windows 11 硬件限制检测（TPM / Secure Boot / RAM）',
    hint: '绕过 TPM 2.0 / Secure Boot / 内存容量检测，老电脑或虚拟机再勾，正常新机不需要。',
    badge: { label: '进阶', tone: 'warning' },
  },
  {
    key: 'disablePrivacy',
    title: '禁用安装过程 OOBE 隐私收集页',
    hint: '跳过“为设备选择隐私设置”页面，并默认关闭所有追踪与推荐选项。',
  },
  {
    key: 'blockBitLocker',
    title: '阻止安装期自动开启 BitLocker 设备加密',
    hint: '强烈推荐装机 / 双系统用户保留：避免重装时硬盘被自动加密；装完系统后仍可手动开启 BitLocker。',
    badge: { label: '强烈推荐', tone: 'warning' },
  },
];

async function copyTextToClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fall back to the legacy path below (Tauri webview / non-secure contexts).
    }
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '0';
  textarea.style.left = '-9999px';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  const succeeded = document.execCommand('copy');
  document.body.removeChild(textarea);
  if (!succeeded) {
    throw new Error('浏览器拒绝了剪贴板访问，请手动选中预览框里的 XML 复制。');
  }
}

export function AutounattendGenerator() {
  const toast = useToast();
  const [options, setOptions] = useState<UnattendOptions>({ ...DEFAULT_UNATTEND_OPTIONS });
  const [previewOpen, setPreviewOpen] = useState(true);

  const safeUsername = useMemo(() => sanitizeLocalUsername(options.username), [options.username]);
  const sanitizedAdjusted = safeUsername !== options.username.trim();
  const xml = useMemo(() => buildAutounattendXml(options), [options]);
  const lineCount = useMemo(() => xml.split('\n').length - 1, [xml]);
  const byteCount = useMemo(() => new TextEncoder().encode(xml).length, [xml]);

  const setOption = <K extends keyof UnattendOptions>(key: K, value: UnattendOptions[K]) => {
    setOptions((previous) => ({ ...previous, [key]: value }));
  };

  const handleCopy = async () => {
    try {
      await copyTextToClipboard(xml);
      toast.success('已复制 XML', `粘贴到记事本后另存为 ${UNATTEND_FILENAME}（UTF-8 编码）即可。`);
    } catch (error) {
      toast.danger('复制失败', errorMessage(error));
    }
  };

  const handleDownload = () => {
    try {
      const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = UNATTEND_FILENAME;
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(`已开始下载 ${UNATTEND_FILENAME}`, '把它放到 Windows 11 安装 U 盘根目录，重装时就会自动读取。');
    } catch (error) {
      toast.danger('下载失败', errorMessage(error));
    }
  };

  return (
    <section className="unattend-section" aria-labelledby="unattend-title">
      <div className="section-heading">
        <div>
          <div className="unattend-kicker">
            <FileCode2 size={13} aria-hidden="true" />
            Winhance 灵感 · 纯本地生成
          </div>
          <h2 id="unattend-title" className="section-heading__title">
            无人值守装机应答文件（autounattend.xml）生成器
          </h2>
          <p className="section-heading__desc">
            下次重装 Windows 11 前，先勾好想要的选项。右侧会实时生成 <code>autounattend.xml</code>
            ，全程只在你电脑上完成，不会改动当前系统。
          </p>
        </div>
        <Badge tone="accent" icon={<ShieldCheck size={12} aria-hidden="true" />}>
          仅生成文件 · 不改当前系统
        </Badge>
      </div>

      <div className="card unattend-card">
        <div className="unattend-card__options">
          <div className="unattend-options" role="group" aria-label="无人值守安装选项">
            {OPTION_META.map((option) => {
              const checked = options[option.key];
              return (
                <label
                  className="unattend-option"
                  data-active={checked ? 'true' : undefined}
                  key={option.key}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(event) => setOption(option.key, event.target.checked)}
                  />
                  <span className="unattend-option__check" aria-hidden="true">
                    <Check size={12} strokeWidth={3} />
                  </span>
                  <span className="unattend-option__body">
                    <span className="unattend-option__title-row">
                      <span className="unattend-option__title">{option.title}</span>
                      {option.badge ? (
                        <Badge tone={option.badge.tone}>{option.badge.label}</Badge>
                      ) : null}
                    </span>
                    <span className="unattend-option__hint">{option.hint}</span>
                  </span>
                </label>
              );
            })}
          </div>

          {!options.blockBitLocker ? (
            <div className="unattend-inline-warn" role="note">
              <TriangleAlert size={14} aria-hidden="true" />
              <span>
                未阻止自动加密：Windows 11 24H2 起常在装机时自动开启设备加密，装机或双系统用户建议勾选上一项。
              </span>
            </div>
          ) : null}

          <div className="unattend-field">
            <label className="unattend-field__label" htmlFor="unattend-username">
              <UserRound size={14} aria-hidden="true" />
              创建本地管理员用户名
            </label>
            <div className="unattend-field__row">
              <div className="input-shell unattend-field__input">
                <UserRound className="input-shell__icon" size={15} aria-hidden="true" />
                <input
                  id="unattend-username"
                  className="input input--with-icon"
                  type="text"
                  value={options.username}
                  maxLength={32}
                  spellCheck={false}
                  autoComplete="off"
                  placeholder="User"
                  onChange={(event) => setOption('username', event.target.value)}
                />
              </div>
              <span className="unattend-field__result">
                将写入 <code>{safeUsername}</code>
              </span>
            </div>
            <p className="unattend-field__hint">
              自动过滤 Windows 账户名不允许的字符、进行 XML 转义，最长 20 个字符，留空回退为{' '}
              <code>User</code>。
              {sanitizedAdjusted ? ' 当前输入已自动规范化。' : ''}
            </p>
          </div>

          <div className="unattend-field">
            <span className="unattend-field__label">
              <Globe2 size={14} aria-hidden="true" />
              默认区域 / 语言
            </span>
            <div className="unattend-locale">
              <span className="unattend-locale__code">{UNATTEND_LOCALE}</span>
              <span className="unattend-locale__label">简体中文 · 安装界面与系统区域</span>
            </div>
            <p className="unattend-field__hint">
              固定写入 <code>{UNATTEND_LOCALE}</code>，同时设置 SetupUILanguage、SystemLocale、UserLocale 与
              InputLocale。
            </p>
          </div>
        </div>

        <div className="unattend-card__preview">
          <div className="unattend-preview">
            <div className="unattend-preview__bar">
              <div className="unattend-preview__file">
                <span className="unattend-preview__file-icon" aria-hidden="true">
                  <FileCode2 size={16} />
                </span>
                <div>
                  <div className="unattend-preview__filename">{UNATTEND_FILENAME}</div>
                  <div className="unattend-preview__meta tabular">
                    {lineCount} 行 · {byteCount} 字节 · UTF-8
                  </div>
                </div>
              </div>
              <div className="unattend-preview__actions">
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => void handleCopy()}
                >
                  <ClipboardCopy size={13} aria-hidden="true" />
                  一键复制 XML
                </button>
                <button type="button" className="btn btn--primary btn--sm" onClick={handleDownload}>
                  <Download size={13} aria-hidden="true" />
                  下载 {UNATTEND_FILENAME}
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--icon btn--sm unattend-preview__toggle"
                  aria-expanded={previewOpen}
                  aria-controls="unattend-xml-preview"
                  title={previewOpen ? '收起 XML 预览' : '展开 XML 预览'}
                  aria-label={previewOpen ? '收起 XML 预览' : '展开 XML 预览'}
                  onClick={() => setPreviewOpen((open) => !open)}
                >
                  <ChevronDown size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
            {previewOpen ? (
              <pre
                id="unattend-xml-preview"
                className="unattend-preview__code"
                tabIndex={0}
                aria-label="autounattend.xml 实时预览"
              >
                {xml}
              </pre>
            ) : (
              <div className="unattend-preview__collapsed">
                XML 预览已收起，仍可直接复制或下载完整文件。
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="unattend-guide">
        <span className="unattend-guide__icon" aria-hidden="true">
          <Info size={16} />
        </span>
        <div className="unattend-guide__body">
          <div className="unattend-guide__title">怎么用？记住一句话就够了</div>
          <p className="unattend-guide__text">
            将下载的文件放到 Windows 11 安装 U 盘根目录即可在重装时自动生效。
          </p>
          <div className="unattend-guide__steps">
            <span className="tag">1 · 点「下载 autounattend.xml」</span>
            <span className="tag">2 · 放到安装 U 盘根目录</span>
            <span className="tag">3 · 从 U 盘正常启动安装</span>
          </div>
          <p className="unattend-guide__note">
            生成的本地管理员默认没有密码，装完系统后请第一时间到「设置 → 账户」补上密码；重装前请先备份重要数据。
            WinKit 不会上传任何内容，也不会修改当前系统。
          </p>
        </div>
      </div>
    </section>
  );
}
