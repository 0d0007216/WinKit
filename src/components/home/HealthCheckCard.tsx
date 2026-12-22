import type { LucideIcon } from 'lucide-react';
import {
  BadgeCheck,
  BatteryCharging,
  Gauge,
  HardDrive,
  Lightbulb,
  LockKeyhole,
  MemoryStick,
  Monitor,
  RefreshCw,
} from 'lucide-react';
import { formatDateTime, formatGb, formatRelative } from '../../lib/utils';
import type { SystemHealth } from '../../types';
import { Badge } from '../ui/Badge';

type HealthTone = 'good' | 'warn' | 'info';

interface HealthEntry {
  id: string;
  label: string;
  value: string;
  detail: string;
  hint?: string;
  tone: HealthTone;
  icon: LucideIcon;
}

interface HealthCheckCardProps {
  health: SystemHealth;
  loading: boolean;
  onRefresh: () => void;
}

function buildEntries(health: SystemHealth): HealthEntry[] {
  const entries: HealthEntry[] = [];

  entries.push({
    id: 'os',
    label: '系统版本',
    value: `${health.osName} ${health.edition} ${health.displayVersion}`,
    detail: `Build ${health.osBuild} · 属于受支持的正式版分支，系统文件状态正常。`,
    tone: 'good',
    icon: Monitor,
  });

  const monitor = health.monitors[0];
  if (!monitor) {
    entries.push({
      id: 'refresh',
      label: '屏幕刷新率',
      value: '未检测到显示器信息',
      detail: '接上显示器后重新检测，就能看到当前刷新率。',
      tone: 'info',
      icon: Gauge,
    });
  } else if (monitor.currentHz < monitor.maxHz) {
    entries.push({
      id: 'refresh',
      label: '屏幕刷新率',
      value: `${monitor.currentHz} Hz（最高 ${monitor.maxHz} Hz）`,
      detail: `${monitor.name} · ${monitor.resolution}，高刷屏现在只跑在 ${monitor.currentHz} Hz。`,
      hint: `在 设置 → 系统 → 屏幕 → 高级显示器 中把刷新率改成 ${monitor.maxHz} Hz，滚动和拖动窗口会立刻更顺滑。`,
      tone: 'warn',
      icon: Gauge,
    });
  } else {
    entries.push({
      id: 'refresh',
      label: '屏幕刷新率',
      value: `${monitor.currentHz} Hz（已跑满）`,
      detail: `${monitor.name} · ${monitor.resolution}，已经运行在最高刷新率。`,
      tone: 'good',
      icon: Gauge,
    });
  }

  const hdd = health.disks.find((disk) => disk.kind === 'hdd');
  const diskValue = health.disks
    .map((disk) => `${disk.drive} ${disk.label} · ${formatGb(disk.totalGb)} ${disk.kind === 'ssd' ? 'SSD' : 'HDD'}`)
    .join('  |  ');
  const diskDetail = `${health.disks
    .map((disk) => `${disk.drive} 剩余 ${formatGb(disk.freeGb)}（${Math.round((disk.freeGb / disk.totalGb) * 100)}%）`)
    .join('，')}。`;
  entries.push({
    id: 'disks',
    label: '硬盘',
    value: diskValue,
    detail: diskDetail,
    hint: hdd
      ? `${hdd.drive} 是 ${hdd.interface} 机械硬盘：大型游戏和剪辑素材优先放在 SSD，读写体验差别很大。`
      : undefined,
    tone: hdd ? 'info' : 'good',
    icon: HardDrive,
  });

  if (health.deviceType === 'laptop') {
    const healthPercent = health.batteryHealthPercent ?? 100;
    entries.push({
      id: 'device',
      label: '设备与电池',
      value: `笔记本 · 电池健康 ${healthPercent}%`,
      detail:
        health.batteryCycleCount !== null
          ? `电池已循环 ${health.batteryCycleCount} 次，日常插电使用建议开启电池保护模式。`
          : '笔记本设备，检测到内置电池。',
      hint:
        healthPercent < 80
          ? '电池健康度已经偏低，长时间离电使用可以留意续航变化。'
          : undefined,
      tone: healthPercent >= 80 ? 'good' : 'warn',
      icon: BatteryCharging,
    });
  } else {
    entries.push({
      id: 'device',
      label: '设备与电池',
      value: '台式机 · 未检测到电池',
      detail: '固定电源供电，不需要电池保养，也没有省电策略限制性能。',
      tone: 'good',
      icon: BatteryCharging,
    });
  }

  const xmpSuggested = !health.ramXmpEnabled && health.ramSpeedMhz < health.ramRatedSpeedMhz;
  entries.push({
    id: 'ram',
    label: '内存',
    value: `${health.ramTotalGb} GB ${health.ramType} · ${health.ramSpeedMhz} MT/s`,
    detail: xmpSuggested
      ? `内存标称 ${health.ramRatedSpeedMhz} MT/s，当前只运行在 ${health.ramSpeedMhz} MT/s，可能还没开 XMP / EXPO。`
      : '运行在标称频率，XMP / EXPO 已生效。',
    hint: xmpSuggested
      ? `如果主板支持，重启进 BIOS 打开 XMP / EXPO 就能跑满 ${health.ramRatedSpeedMhz} MT/s；品牌机可能锁频，开不了也不影响使用。`
      : undefined,
    tone: xmpSuggested ? 'warn' : 'good',
    icon: MemoryStick,
  });

  if (health.bitLocker === 'on') {
    entries.push({
      id: 'bitlocker',
      label: '磁盘加密',
      value: 'BitLocker 已开启',
      detail: '系统盘已加密，设备丢失时数据更安全；恢复密钥请妥善保存。',
      tone: 'good',
      icon: LockKeyhole,
    });
  } else if (health.bitLocker === 'partial') {
    entries.push({
      id: 'bitlocker',
      label: '磁盘加密',
      value: 'BitLocker 部分开启',
      detail: '只有部分分区启用了加密，建议确认恢复密钥是否已备份。',
      tone: 'info',
      icon: LockKeyhole,
    });
  } else {
    entries.push({
      id: 'bitlocker',
      label: '磁盘加密',
      value: 'BitLocker 未开启',
      detail: '系统盘目前没有加密，开机和维修更自由；对多数家用台式机来说完全够用。',
      hint: '可选：如果经常带设备出门，可以在 设置 → 隐私和安全性 → 设备加密 中开启。',
      tone: 'info',
      icon: LockKeyhole,
    });
  }

  if (health.activation === 'activated') {
    entries.push({
      id: 'activation',
      label: '激活状态',
      value: '已激活 · 数字许可证',
      detail: '与当前硬件绑定的正版授权，以后重装同一版本会自动恢复。',
      tone: 'good',
      icon: BadgeCheck,
    });
  } else {
    entries.push({
      id: 'activation',
      label: '激活状态',
      value: health.activation === 'notification' ? '已激活，但有通知待处理' : '尚未激活',
      detail: '部分个性化设置需要激活后才能修改。',
      hint: '打开 设置 → 系统 → 激活 查看具体提示；WinKit 不会修改激活状态。',
      tone: 'warn',
      icon: BadgeCheck,
    });
  }

  return entries;
}

export function HealthCheckCard({ health, loading, onRefresh }: HealthCheckCardProps) {
  const entries = buildEntries(health);
  const warnings = entries.filter((entry) => entry.tone === 'warn').length;
  const calmCount = entries.length - warnings;

  return (
    <section className="card home-health" aria-labelledby="health-card-title">
      <div className="home-health__head">
        <div>
          <div className="home-health__title-row">
            <h2 id="health-card-title" className="card__title">
              人话新机体检
            </h2>
          </div>
          <p className="card__desc">只读检测 · 不需要管理员权限 · 不登录、不上传</p>
        </div>
        <button
          type="button"
          className="btn btn--ghost btn--icon btn--sm"
          aria-label="重新检测新机状态"
          title="重新检测"
          disabled={loading}
          onClick={onRefresh}
        >
          <RefreshCw size={15} className={loading ? 'spin-icon' : undefined} aria-hidden="true" />
        </button>
      </div>

      <div className="home-health__summary">
        <Badge tone={warnings > 0 ? 'accent' : 'success'} dot>
          {warnings > 0 ? `${warnings} 项建议调整` : '全部状态良好'}
        </Badge>
        <Badge tone="neutral">{calmCount} 项无需处理</Badge>
        <span className="health-updated tabular" title={formatDateTime(health.checkedAt)}>
          {loading ? '正在重新检测…' : `${formatRelative(health.checkedAt)}检测`}
        </span>
      </div>

      <ul className="health-list">
        {entries.map((entry) => {
          const Icon = entry.icon;
          return (
            <li className={`health-row health-row--${entry.tone}`} key={entry.id}>
              <span className="health-row__icon">
                <Icon size={15} strokeWidth={1.9} aria-hidden="true" />
              </span>
              <div className="health-row__body">
                <div className="health-row__line">
                  <span className="health-row__label">{entry.label}</span>
                  <span className="health-row__value tabular">{entry.value}</span>
                </div>
                <p className="health-row__detail">{entry.detail}</p>
                {entry.hint ? (
                  <p className="health-row__hint">
                    <Lightbulb size={12} aria-hidden="true" />
                    <span>{entry.hint}</span>
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
