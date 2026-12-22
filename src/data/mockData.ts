import type {
  AppearanceConfig,
  AppItem,
  DesktopAccent,
  DiskInfo,
  LumeWidgetConfig,
  MonitorInfo,
  MythItem,
  OptimizePreset,
  RegistryChange,
  Snapshot,
  SnapshotItem,
  StylePreset,
  SystemHealth,
  TweakCategory,
  TweakDefinition,
} from '../types';

/* ------------------------------------------------------------------ */
/*  Labels                                                             */
/* ------------------------------------------------------------------ */

export const TWEAK_CATEGORY_LABELS: Record<TweakCategory, string> = {
  clean: '清爽无广告',
  interface: '界面顺手',
  performance: '性能响应',
};

export const TWEAK_CATEGORY_TABS: Array<{ id: 'all' | TweakCategory; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'clean', label: TWEAK_CATEGORY_LABELS.clean },
  { id: 'interface', label: TWEAK_CATEGORY_LABELS.interface },
  { id: 'performance', label: TWEAK_CATEGORY_LABELS.performance },
];

export const APP_TIER_META: Record<
  AppItem['tier'],
  { name: string; eyebrow: string; description: string; tone: string }
> = {
  essential: {
    name: '小白必装',
    eyebrow: '第一层 · 装上就顺手',
    description: '解决日常小痛点：预览、解压、搜索、传文件。每一款都安静、无广告、卸载干净。',
    tone: 'blue',
  },
  aesthetic: {
    name: '颜值进阶',
    eyebrow: '第二层 · 干净又好看',
    description: '让音量、亮度、启动器和任务栏更顺手更好看，和 WinKit 的桌面风格很搭。',
    tone: 'violet',
  },
  enthusiast: {
    name: '发烧友',
    eyebrow: '第三层 · 按需再展开',
    description: '给愿意折腾的人：磁盘分析、硬件监控、启动盘与深度排查。普通用户不必全装。',
    tone: 'amber',
  },
};

/* ------------------------------------------------------------------ */
/*  System health mock                                                 */
/* ------------------------------------------------------------------ */

const MOCK_DISKS: DiskInfo[] = [
  { drive: 'C:', label: '系统', totalGb: 512, freeGb: 186, kind: 'ssd', interface: 'NVMe' },
  { drive: 'D:', label: '资料', totalGb: 1024, freeGb: 642, kind: 'hdd', interface: 'SATA' },
];

const MOCK_MONITORS: MonitorInfo[] = [
  { name: 'BOE 2.8K 高刷屏', currentHz: 60, maxHz: 144, resolution: '2880 × 1800' },
];

export function createMockHealth(checkedAt: Date = new Date()): SystemHealth {
  return {
    osName: 'Windows 11',
    edition: '专业版',
    displayVersion: '24H2',
    osBuild: '26100.2894',
    buildNumber: 26100,
    cpu: 'Intel Core Ultra 5 125H',
    gpu: 'Intel Arc Graphics',
    monitors: MOCK_MONITORS,
    disks: MOCK_DISKS,
    deviceType: 'desktop',
    batteryHealthPercent: null,
    batteryCycleCount: null,
    ramTotalGb: 16,
    ramType: 'DDR5',
    ramSpeedMhz: 4800,
    ramRatedSpeedMhz: 6000,
    ramXmpEnabled: false,
    bitLocker: 'off',
    activation: 'activated',
    checkedAt: checkedAt.toISOString(),
    adminRequired: false,
  };
}

/* ------------------------------------------------------------------ */
/*  Appearance presets                                                 */
/* ------------------------------------------------------------------ */

export const DEFAULT_APPEARANCE: AppearanceConfig = {
  taskbarAlignment: 'center',
  taskbarStyle: 'blur',
  theme: 'light',
  accent: 'blue',
  searchBox: 'box',
  widgets: true,
  wallpaper: 'native',
};

export const DESKTOP_ACCENTS: DesktopAccent[] = [
  { id: 'blue', name: '海湾蓝', color: '#3D8BFD' },
  { id: 'teal', name: '薄荷青', color: '#22B09C' },
  { id: 'violet', name: '鸢尾紫', color: '#8B6FE8' },
  { id: 'rose', name: '晚霞粉', color: '#DE6A98' },
  { id: 'orange', name: '琥珀橙', color: '#E28B3C' },
  { id: 'slate', name: '石墨灰', color: '#7C8BA1' },
];

export const WALLPAPER_LABELS: Record<AppearanceConfig['wallpaper'], string> = {
  native: 'Windows 11 绽放',
  sky: '晴空薄云',
  aurora: '极光夜',
  sand: '暖沙',
  midnight: '午夜蓝',
  ocean: '清透海',
  blossom: '樱花粉',
  liquid: '液态极光玻璃',
};

export const DEFAULT_LUME_WIDGETS: LumeWidgetConfig = {
  dynamicIsland: false,
  glassClock: false,
  pomodoro: false,
  musicStrip: false,
};

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: 'minimal',
    name: '极简纯净',
    tagline: '只留下真正有用的',
    description: '居中透明任务栏配冷蓝点缀，去掉小组件，桌面干净利落，适合学习与办公。',
    vibe: '克制 · 专注',
    tags: ['透明任务栏', '无小组件', '冷蓝'],
    featured: true,
    appearance: {
      taskbarAlignment: 'center',
      taskbarStyle: 'transparent',
      theme: 'light',
      accent: 'blue',
      searchBox: 'icon',
      widgets: false,
      wallpaper: 'sky',
    },
  },
  {
    id: 'glass',
    name: '毛玻璃透明',
    tagline: '让壁纸的光透进来',
    description: '亚克力任务栏叠在深色极光壁纸上，图标像浮在玻璃后面，安静又有层次。',
    vibe: '通透 · 安静',
    tags: ['亚克力', '深色', '鸢尾紫'],
    featured: true,
    appearance: {
      taskbarAlignment: 'center',
      taskbarStyle: 'acrylic',
      theme: 'dark',
      accent: 'violet',
      searchBox: 'icon',
      widgets: true,
      wallpaper: 'aurora',
    },
  },
  {
    id: 'eyecare',
    name: '护眼办公',
    tagline: '低饱和暖调，久看不累',
    description: '暖沙色壁纸配不透明任务栏，文字对比更稳；任务栏靠左，找回熟悉的效率感。',
    vibe: '柔和 · 耐看',
    tags: ['暖色壁纸', '高可读', '左侧任务栏'],
    appearance: {
      taskbarAlignment: 'left',
      taskbarStyle: 'solid',
      theme: 'light',
      accent: 'orange',
      searchBox: 'box',
      widgets: false,
      wallpaper: 'sand',
    },
  },
  {
    id: 'neon',
    name: '赛博霓虹',
    tagline: '夜色里的冷调高光',
    description: '深色底加透明任务栏，用一点玫红作高光。不刺眼，但氛围感足够。',
    vibe: '冷调 · 未来感',
    tags: ['深色', '透明', '玫红'],
    appearance: {
      taskbarAlignment: 'center',
      taskbarStyle: 'transparent',
      theme: 'dark',
      accent: 'rose',
      searchBox: 'icon',
      widgets: false,
      wallpaper: 'midnight',
    },
  },
  {
    id: 'macos',
    name: '类 macOS',
    tagline: '熟悉的居中 Dock 感',
    description: '毛玻璃居中任务栏、清透海蓝与极简搜索图标，接近 Mac 的安静桌面。',
    vibe: '简洁 · 顺滑',
    tags: ['毛玻璃', '海蓝', '无小组件'],
    appearance: {
      taskbarAlignment: 'center',
      taskbarStyle: 'blur',
      theme: 'light',
      accent: 'teal',
      searchBox: 'icon',
      widgets: false,
      wallpaper: 'ocean',
    },
  },
  {
    id: 'anime',
    name: '二次元氛围',
    tagline: '粉蓝柔和，轻松一点',
    description: '樱花色壁纸配半透明任务栏，保留搜索框与小组件，热闹但不杂乱。',
    vibe: '轻盈 · 治愈',
    tags: ['樱色', '亚克力', '保留小组件'],
    appearance: {
      taskbarAlignment: 'center',
      taskbarStyle: 'acrylic',
      theme: 'light',
      accent: 'rose',
      searchBox: 'box',
      widgets: true,
      wallpaper: 'blossom',
    },
  },
  {
    id: 'liquid-glass',
    name: '液态玻璃 · 灵动桌面',
    tagline: '通透玻璃浮在液态极光上，桌面像会呼吸',
    description:
      '深色液态极光壁纸配亚克力任务栏，再叠上灵动岛、玻璃时钟、番茄待办与 SMTC 音乐条；灵感来自 Lume Desktop，纯 CSS 预览就能先看效果。',
    vibe: '玻璃 · 灵动',
    tags: ['液态极光', '灵动岛', 'SMTC 音乐条'],
    featured: true,
    highlight: 'Lume 灵感',
    lumeWidgets: {
      dynamicIsland: true,
      glassClock: true,
      pomodoro: true,
      musicStrip: true,
    },
    appearance: {
      taskbarAlignment: 'center',
      taskbarStyle: 'acrylic',
      theme: 'dark',
      accent: 'teal',
      searchBox: 'icon',
      widgets: false,
      wallpaper: 'liquid',
    },
  },
];

export const STYLE_PRESET_MAP: Record<string, StylePreset> = Object.fromEntries(
  STYLE_PRESETS.map((preset) => [preset.id, preset]),
);

export function getDesktopAccent(id: AppearanceConfig['accent']): DesktopAccent {
  return DESKTOP_ACCENTS.find((accent) => accent.id === id) ?? DESKTOP_ACCENTS[0];
}

export function describeAppearance(appearance: AppearanceConfig): SnapshotItem[] {
  const styleLabel: Record<AppearanceConfig['taskbarStyle'], string> = {
    transparent: '透明',
    acrylic: '亚克力毛玻璃',
    blur: '柔和模糊',
    solid: '不透明纯色',
  };
  const searchLabel: Record<AppearanceConfig['searchBox'], string> = {
    hidden: '隐藏搜索框',
    icon: '仅显示搜索图标',
    box: '完整搜索框',
  };

  return [
    {
      id: 'taskbar-alignment',
      label: '任务栏位置',
      detail: appearance.taskbarAlignment === 'center' ? '图标居中' : '图标靠左',
    },
    {
      id: 'taskbar-style',
      label: '任务栏材质',
      detail: styleLabel[appearance.taskbarStyle],
    },
    {
      id: 'theme',
      label: '系统主题',
      detail: appearance.theme === 'dark' ? '深色模式' : '浅色模式',
    },
    {
      id: 'accent',
      label: '强调色',
      detail: getDesktopAccent(appearance.accent).name,
    },
    {
      id: 'search-box',
      label: '搜索框',
      detail: searchLabel[appearance.searchBox],
    },
    {
      id: 'widgets',
      label: '桌面小组件',
      detail: appearance.widgets ? '开启' : '关闭',
    },
  ];
}

/* ------------------------------------------------------------------ */
/*  Tweak definitions                                                  */
/* ------------------------------------------------------------------ */

function reg(
  hive: RegistryChange['hive'],
  path: string,
  name: string,
  type: RegistryChange['type'],
  from: string,
  to: string,
): RegistryChange {
  return { hive, path, name, type, from, to };
}

const CDM = 'Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager';
const EXPLORER_ADV = 'Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced';

export const TWEAK_DEFINITIONS: TweakDefinition[] = [
  /* ----------------------------- safe ----------------------------- */
  {
    id: 'disable-ads-recommendations',
    title: '关闭开始菜单里的广告推荐',
    benefit: '开始菜单和通知不再给你塞“猜你喜欢”和应用推广。',
    description:
      '把开始菜单、通知和设置里的微软推广开关一次性关掉，并用 CloudContent 组策略压住更新后自动回装的推广内容。系统自带的设置、已安装应用和搜索本机文件都不受影响。',
    safetyNote: '只修改内容推荐开关与系统推广组策略，不改系统组件、不卸载应用，随时可以恢复。',
    category: 'clean',
    risk: 'safe',
    icon: 'megaphone',
    technical: {
      registry: [
        reg('HKLM', 'SOFTWARE\\Policies\\Microsoft\\Windows\\CloudContent', 'DisableWindowsConsumerFeatures', 'REG_DWORD', '0', '1'),
        reg('HKLM', 'SOFTWARE\\Policies\\Microsoft\\Windows\\CloudContent', 'DisableCloudOptimizedContent', 'REG_DWORD', '0', '1'),
        reg('HKCU', CDM, 'SubscribedContent-338388Enabled', 'REG_DWORD', '1', '0'),
        reg('HKCU', CDM, 'SystemPaneSuggestionsEnabled', 'REG_DWORD', '1', '0'),
        reg('HKCU', CDM, 'SilentInstalledAppsEnabled', 'REG_DWORD', '1', '0'),
        reg(
          'HKCU',
          'Software\\Microsoft\\Windows\\CurrentVersion\\UserProfileEngagement',
          'ScoobeSystemSettingEnabled',
          'REG_DWORD',
          '1',
          '0',
        ),
      ],
      builds: 'Windows 11 21H2 (22000) 及以上',
      note: 'CloudContent 组策略负责阻止更新后重新推送推广内容，ContentDeliveryManager 负责关掉静默安装推荐应用；不涉及 AppX 卸载。',
    },
  },
  {
    id: 'disable-widgets',
    title: '关闭任务栏小组件',
    benefit: '任务栏不再出现资讯卡片，少一个后台常驻进程。',
    description:
      '隐藏任务栏左下角的小组件入口，并关闭“资讯和兴趣”推送。不会卸载任何应用，之后想用随时可以打开。',
    safetyNote:
      '只关闭小组件展示，不改动系统文件；在 24H2 / 25H2 上通过策略键绕过 UCPD.sys 保护，避免硬碰硬。',
    category: 'clean',
    risk: 'safe',
    icon: 'layout-grid',
    needsExplorerRestart: true,
    technical: {
      registry: [
        reg('HKCU', EXPLORER_ADV, 'TaskbarDa', 'REG_DWORD', '1', '0'),
        reg('HKLM', 'SOFTWARE\\Policies\\Microsoft\\Dsh', 'AllowNewsAndInterests', 'REG_DWORD', '1', '0'),
      ],
      builds: 'Windows 11 21H2 (22000) – 25H2 (26200+)',
      note: '24H2 / 25H2 上 TaskbarDa 受 UCPD.sys 保护，直接写会被拦截；WinKit 先写入 Dsh 策略，再处理任务栏值。',
    },
  },
  {
    id: 'disable-start-bing',
    title: '关掉开始菜单的必应搜索',
    benefit: '搜索框只找本机应用和文件，不再弹出网页热点。',
    description:
      '阻止开始菜单把搜索词发给必应，也关闭搜索框里的动态热点。本机应用、设置和文件搜索仍然正常工作。',
    safetyNote: '只关闭网页联想，不破坏本地搜索索引，也不影响文件类型关联。',
    category: 'clean',
    risk: 'safe',
    icon: 'search',
    technical: {
      registry: [
        reg('HKCU', 'Software\\Microsoft\\Windows\\CurrentVersion\\Search', 'BingSearchEnabled', 'REG_DWORD', '1', '0'),
        reg(
          'HKCU',
          'Software\\Microsoft\\Windows\\CurrentVersion\\Search',
          'DisableSearchBoxSuggestions',
          'REG_DWORD',
          '0',
          '1',
        ),
      ],
      builds: 'Windows 11 21H2 (22000) 及以上',
      note: '搜索进程会在下次启动时读取新值，无需重启。',
    },
  },
  {
    id: 'disable-tips',
    title: '关闭系统提示与软文推荐',
    benefit: '锁屏、设置和通知里不再出现“了解此图片”等小广告。',
    description:
      '关闭 Windows 的提示、建议与锁屏教育内容。安全通知、Windows 更新提醒和系统关键警告不受影响。',
    safetyNote: '只关闭面向当前用户的内容推荐，不影响系统安全提示。',
    category: 'clean',
    risk: 'safe',
    icon: 'lightbulb',
    technical: {
      registry: [
        reg('HKCU', CDM, 'SubscribedContent-338389Enabled', 'REG_DWORD', '1', '0'),
        reg('HKCU', CDM, 'SoftLandingEnabled', 'REG_DWORD', '1', '0'),
        reg('HKCU', CDM, 'RotatingLockScreenOverlayEnabled', 'REG_DWORD', '1', '0'),
      ],
      builds: 'Windows 11 21H2 (22000) 及以上',
      note: '锁屏壁纸本身不会被关闭，只移除“了解此图片”等浮层。',
    },
  },
  {
    id: 'disable-search-highlights',
    title: '关闭搜索框里的热点图案',
    benefit: '搜索框恢复干净，不再每天换“今日热点”小插画。',
    description: '关闭 Windows 搜索框的动态内容与搜索亮点，搜索历史和本机搜索都照常可用。',
    safetyNote: '只是关闭一个展示开关，不改搜索索引和网络设置。',
    category: 'clean',
    risk: 'safe',
    icon: 'sparkles',
    technical: {
      registry: [
        reg(
          'HKCU',
          'Software\\Microsoft\\Windows\\CurrentVersion\\SearchSettings',
          'IsDynamicSearchBoxEnabled',
          'REG_DWORD',
          '1',
          '0',
        ),
      ],
      builds: 'Windows 11 22H2 (22621) 及以上',
      note: '21H2 没有该展示开关，检测时会自动标记为不支持。',
    },
  },
  {
    id: 'show-known-extensions',
    title: '显示文件扩展名',
    benefit: '直接看出 .exe、.pdf、.zip，不怕认错或改错后缀。',
    description:
      '在文件资源管理器中显示完整扩展名。对经常接收别人文件的新手来说，这是最实用的一眼辨安全。',
    safetyNote: '只改资源管理器的一个显示选项，没有任何副作用。',
    category: 'interface',
    risk: 'safe',
    icon: 'file-text',
    technical: {
      registry: [reg('HKCU', EXPLORER_ADV, 'HideFileExt', 'REG_DWORD', '1', '0')],
      builds: 'Windows 11 全版本',
      note: '已打开的资源管理器窗口刷新后即可看到变化。',
    },
  },
  {
    id: 'open-explorer-this-pc',
    title: '资源管理器默认打开“此电脑”',
    benefit: '打开文件管理器直接看到磁盘和文件夹，不再先跳主页。',
    description: '把文件资源管理器的默认起始页从“主页”改为“此电脑”，省掉每次打开后的一次点击。',
    safetyNote: '只是修改起始页偏好，不影响任何文件或文件夹。',
    category: 'interface',
    risk: 'safe',
    icon: 'folder-open',
    technical: {
      registry: [reg('HKCU', EXPLORER_ADV, 'LaunchTo', 'REG_DWORD', '3', '1')],
      builds: 'Windows 11 全版本',
      note: '3 = 主页，1 = 此电脑。',
    },
  },
  {
    id: 'hide-copilot',
    title: '隐藏任务栏 Copilot 按钮',
    benefit: '任务栏少一个用不上的按钮，视觉更干净。',
    description:
      '只隐藏任务栏上的 Copilot 入口，不删除系统组件。如果你平时会用 Copilot，随时可以在安全中心恢复。',
    safetyNote: '仅改变按钮显示状态，不会卸载 Copilot 或改动系统文件。',
    category: 'interface',
    risk: 'safe',
    icon: 'bot',
    needsExplorerRestart: true,
    technical: {
      registry: [reg('HKCU', EXPLORER_ADV, 'ShowCopilotButton', 'REG_DWORD', '1', '0')],
      builds: 'Windows 11 23H2 (22631) 及以上',
      note: '24H2 / 25H2 的独立 AppX 版 Microsoft.Copilot 仅隐藏入口，不强制卸载。',
    },
  },
  {
    id: 'menu-show-delay',
    title: '让菜单弹出更跟手',
    benefit: '右键菜单和开始菜单少一点延迟，点击后更快出现。',
    description: '把系统菜单的默认等待时间从 400 毫秒缩短到 100 毫秒，手感更利落。',
    safetyNote: '只是缩短显示延迟，不是破解系统限制，随时可以恢复默认的 400 毫秒。',
    category: 'performance',
    risk: 'safe',
    icon: 'timer',
    technical: {
      registry: [reg('HKCU', 'Control Panel\\Desktop', 'MenuShowDelay', 'REG_SZ', '400', '100')],
      builds: 'Windows 11 全版本',
      note: '注销后由 Winlogon 重新读取；资源管理器菜单即时生效。',
    },
  },
  {
    id: 'disable-background-apps',
    title: '限制后台常驻应用',
    benefit: '减少商店应用在后台偷偷唤醒，待机更安静、内存更宽裕。',
    description:
      '禁止 UWP / 商店应用在后台常驻运行。开始菜单里的应用仍然可以正常打开，只是不再常驻后台。',
    safetyNote: '只限制后台唤醒，不卸载应用；部分即时通知（如邮件）可能延迟，登录后生效。',
    category: 'performance',
    risk: 'safe',
    icon: 'app-window',
    needsReboot: true,
    technical: {
      registry: [
        reg(
          'HKCU',
          'Software\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications',
          'GlobalUserDisabled',
          'REG_DWORD',
          '0',
          '1',
        ),
      ],
      builds: 'Windows 11 全版本',
      note: '需注销或重启后生效，当前用户的“后台应用权限”总开关会随之关闭。',
    },
  },
  {
    id: 'disable-xbox-game-bar',
    title: '关闭 Xbox Game Bar 后台录制',
    benefit: '不玩游戏时不再常驻录屏，少占一点 CPU 和显卡资源。',
    description: '关闭 Game Bar 的后台捕获和快捷键弹窗。你仍然可以手动启动游戏，不影响游戏运行。',
    safetyNote: '所有改动只涉及当前用户的游戏捕获开关，随时可恢复。',
    category: 'performance',
    risk: 'safe',
    icon: 'gamepad-2',
    technical: {
      registry: [
        reg('HKCU', 'Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR', 'AppCaptureEnabled', 'REG_DWORD', '1', '0'),
        reg('HKCU', 'System\\GameConfigStore', 'GameDVR_Enabled', 'REG_DWORD', '1', '0'),
      ],
      builds: 'Windows 11 全版本',
      note: '不卸载 Xbox Game Bar 应用，只关闭后台捕获。',
    },
  },

  /* --------------------------- advanced --------------------------- */
  {
    id: 'classic-context-menu',
    title: '恢复经典右键菜单',
    benefit: '右键直接看到全部选项，不用先点“显示更多选项”。',
    description:
      '把 Windows 11 的折叠右键菜单换回 Win10 经典样式。适合经常用“以管理员身份运行”“发送到”等入口的人。',
    safetyNote:
      '只改当前用户的右键菜单注册项，重启资源管理器后生效。25H2 若检测到微软已修补，会明确提示失败而不是强写。',
    category: 'interface',
    risk: 'advanced',
    icon: 'mouse-pointer',
    needsExplorerRestart: true,
    technical: {
      registry: [
        reg(
          'HKCU',
          'Software\\Classes\\CLSID\\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\\InprocServer32',
          '(默认)',
          'REG_SZ',
          '(不存在)',
          '',
        ),
      ],
      builds: 'Windows 11 21H2 – 24H2；25H2 视累积更新而定',
      note: 'WinKit 会先检测 InprocServer32 是否还能生效；25H2 部分版本已封堵该方式。',
    },
  },
  {
    id: 'disable-recall',
    title: '关闭 Windows Recall 召回',
    benefit: '不让系统持续保存屏幕截图历史，保护隐私也省磁盘。',
    description:
      '关闭 Windows AI 数据分析和 Recall 启用开关，避免后台定期截屏并建立可搜索的历史记录。',
    safetyNote: '只关闭 AI 截屏回忆相关键，不影响截图工具、剪贴板历史和 Windows 搜索。',
    category: 'clean',
    risk: 'advanced',
    icon: 'history',
    needsReboot: true,
    technical: {
      registry: [
        reg('HKLM', 'SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsAI', 'DisableAIDataAnalysis', 'REG_DWORD', '0', '1'),
        reg('HKLM', 'SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsAI', 'AllowRecallEnablement', 'REG_DWORD', '1', '0'),
      ],
      builds: 'Windows 11 24H2 (26100) 及以上；完整功能仅 Copilot+ PC',
      note: '使用正确的 AllowRecallEnablement 键名，而不是网传的拼错键名。',
    },
  },
  {
    id: 'disable-copilot-policy',
    title: '彻底关闭 Copilot 集成',
    benefit: '不只隐藏按钮，还让系统级 Copilot 入口保持关闭。',
    description: '通过组策略键关闭 Windows Copilot，适合完全不用 AI 助手、希望系统更纯粹的用户。',
    safetyNote: '策略只影响 Copilot 集成，不删除组件，可以在安全中心一键撤回。',
    category: 'interface',
    risk: 'advanced',
    icon: 'ban',
    needsExplorerRestart: true,
    technical: {
      registry: [
        reg(
          'HKCU',
          'Software\\Policies\\Microsoft\\Windows\\WindowsCopilot',
          'TurnOffWindowsCopilot',
          'REG_DWORD',
          '(未设置)',
          '1',
        ),
        reg(
          'HKLM',
          'SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsCopilot',
          'TurnOffWindowsCopilot',
          'REG_DWORD',
          '(未设置)',
          '1',
        ),
      ],
      builds: 'Windows 11 23H2 (22631) 及以上',
      note: '与“隐藏任务栏按钮”可同时使用，也可只选其一。',
    },
  },
  {
    id: 'disable-fast-startup',
    title: '关闭快速启动',
    benefit: '关机更彻底，双系统时间错乱和外设失灵会少很多。',
    description:
      '关闭混合关机的快速启动功能，让“关机”真正重置内核会话。代价是冷启动可能慢 1–3 秒。',
    safetyNote:
      '可逆的电源设置，笔记本续航不受影响。若你使用双系统、外设频繁失灵或需要彻底释放硬件，建议关闭。',
    category: 'performance',
    risk: 'advanced',
    icon: 'zap',
    needsReboot: true,
    technical: {
      registry: [
        reg(
          'HKLM',
          'SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Power',
          'HiberbootEnabled',
          'REG_DWORD',
          '1',
          '0',
        ),
      ],
      builds: 'Windows 11 全版本',
      note: '不会关闭休眠功能本身（hiberfil.sys 保留）。',
    },
  },
  {
    id: 'update-no-auto-reboot',
    title: '更新后不自动重启',
    benefit: '有更新时先提醒你，不再开会中途自己重启。',
    description:
      '只禁止已登录用户在未同意时被自动重启，不会关闭或推迟安全更新的下载与安装。',
    safetyNote: '这不是“禁用更新”：安全补丁照常安装，只是把重启决定权留给你。',
    category: 'performance',
    risk: 'advanced',
    icon: 'refresh-cw',
    technical: {
      registry: [
        reg(
          'HKLM',
          'SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate\\AU',
          'NoAutoRebootWithLoggedOnUsers',
          'REG_DWORD',
          '(未设置)',
          '1',
        ),
      ],
      builds: 'Windows 11 全版本（专业版 / 企业版策略路径）',
      note: '家庭版由调度器接管，策略可能不生效；WinKit 会在检测时说明。',
    },
  },
];

export const TWEAK_MAP: Record<string, TweakDefinition> = Object.fromEntries(
  TWEAK_DEFINITIONS.map((tweak) => [tweak.id, tweak]),
);

export const SAFE_TWEAKS = TWEAK_DEFINITIONS.filter((tweak) => tweak.risk === 'safe');
export const ADVANCED_TWEAKS = TWEAK_DEFINITIONS.filter((tweak) => tweak.risk === 'advanced');

/* ------------------------------------------------------------------ */
/*  Home + Optimize presets                                            */
/* ------------------------------------------------------------------ */

export const HOME_RECOMMENDED_IDS = [
  'disable-ads-recommendations',
  'disable-widgets',
  'disable-tips',
  'disable-start-bing',
  'hide-copilot',
  'menu-show-delay',
] as const;

export const OPTIMIZE_PRESETS: OptimizePreset[] = [
  {
    id: 'basic',
    name: '基础清爽',
    kicker: '新机第一套',
    description: '关掉广告、推荐与小组件，顺手调快菜单；和首页「小白放心版」完全一致。',
    icon: 'sparkles',
    tone: 'blue',
    tweakIds: [...HOME_RECOMMENDED_IDS],
  },
  {
    id: 'productivity',
    name: '效率进阶',
    kicker: '更顺手一点',
    description: '收紧后台与搜索干扰，保留系统完整功能，适合日常办公和轻度游戏。',
    icon: 'rocket',
    tone: 'teal',
    tweakIds: [
      'disable-search-highlights',
      'disable-background-apps',
      'disable-xbox-game-bar',
      'menu-show-delay',
      'open-explorer-this-pc',
    ],
  },
  {
    id: 'minimal',
    name: '极简专注',
    kicker: '只留必要的',
    description: '把所有“推荐、热点、小组件、Copilot 入口”都收起来，桌面回归安静。',
    icon: 'leaf',
    tone: 'violet',
    tweakIds: [
      'disable-widgets',
      'hide-copilot',
      'disable-start-bing',
      'disable-tips',
      'disable-search-highlights',
      'disable-xbox-game-bar',
    ],
  },
];

/* ------------------------------------------------------------------ */
/*  Apps catalog                                                       */
/* ------------------------------------------------------------------ */

export const APPS_CATALOG: AppItem[] = [
  /* --------------------------- essential -------------------------- */
  {
    id: 'quicklook',
    name: 'QuickLook',
    tagline: '按空格直接预览文件',
    description: '像 macOS 的快速查看：选中文件按空格，就能看图片、PDF、Office 和视频，不用等软件打开。',
    tier: 'essential',
    category: '效率',
    wingetId: 'QuickLook.QuickLook',
    icon: 'eye',
    tint: '#2F80ED',
    sizeMb: 12,
  },
  {
    id: 'nanazip',
    name: 'NanaZip',
    tagline: '干净无广告的解压工具',
    description: '7-Zip 的现代界面版，支持右键菜单、深色模式和 Win11 新菜单，没有弹窗广告。',
    tier: 'essential',
    category: '系统工具',
    wingetId: 'M2Team.NanaZip',
    icon: 'archive',
    tint: '#3B82C4',
    sizeMb: 8,
  },
  {
    id: 'everything',
    name: 'Everything',
    tagline: '输入即出结果的秒搜',
    description: '只索引文件名，几乎不占资源；忘了文件放哪，输入两个字母就能找到。',
    tier: 'essential',
    category: '效率',
    wingetId: 'voidtools.Everything',
    icon: 'search',
    tint: '#E58B3A',
    sizeMb: 6,
  },
  {
    id: 'localsend',
    name: 'LocalSend',
    tagline: '手机电脑互传，不经过云端',
    description: '同一 Wi-Fi 下跨平台互传文件，开源、无广告，不用再登录聊天软件的文件传输助手。',
    tier: 'essential',
    category: '传输',
    wingetId: 'LocalSend.LocalSend',
    icon: 'send',
    tint: '#22A699',
    sizeMb: 45,
  },
  {
    id: 'powertoys',
    name: 'Microsoft PowerToys',
    tagline: '微软官方的效率瑞士军刀',
    description: '包含窗口分屏、批量重命名、取色器、快捷键指南等 20 多个小工具，可按需开启。',
    tier: 'essential',
    category: '效率套件',
    wingetId: 'Microsoft.PowerToys',
    icon: 'wrench',
    tint: '#4C8DF6',
    sizeMb: 320,
  },
  {
    id: 'pixpin',
    name: 'PixPin',
    tagline: '截图、贴图、长截图一步到位',
    description: '截图后可以直接钉在屏幕上对照，支持滚动长截图和 OCR 识字，适合写文档和做笔记。',
    tier: 'essential',
    category: '截图',
    wingetId: 'PixPin.PixPin',
    icon: 'pin',
    tint: '#7C6FE8',
    sizeMb: 38,
  },

  /* --------------------------- aesthetic -------------------------- */
  {
    id: 'eartrumpet',
    name: 'EarTrumpet',
    tagline: '每个应用单独调音量',
    description: '在系统托盘里独立控制每个软件的声量，浏览器太吵、游戏太小时不用来回切。',
    tier: 'aesthetic',
    category: '音量',
    wingetId: 'File-New-Project.EarTrumpet',
    icon: 'volume',
    tint: '#4A9D7E',
    sizeMb: 14,
  },
  {
    id: 'twinkletray',
    name: 'Twinkle Tray',
    tagline: '用滑块调显示器亮度',
    description: '让没有亮度快捷键的台式显示器也能在任务栏一键调亮度，支持多屏。',
    tier: 'aesthetic',
    category: '显示',
    wingetId: 'xanderfrangos.twinkletray',
    icon: 'sun',
    tint: '#E3A53C',
    sizeMb: 22,
  },
  {
    id: 'flowlauncher',
    name: 'Flow Launcher',
    tagline: '按 Alt+空格 启动一切',
    description: '可扩展的快捷启动器：找应用、算表达式、查翻译、搜文件，主题也能换成毛玻璃。',
    tier: 'aesthetic',
    category: '启动器',
    wingetId: 'Flow-Launcher.Flow-Launcher',
    icon: 'command',
    tint: '#5B7CFA',
    sizeMb: 95,
  },
  {
    id: 'translucenttb',
    name: 'TranslucentTB',
    tagline: '任务栏透明 / 亚克力一键切',
    description: '给任务栏设置透明、模糊或亚克力效果，还能按窗口状态自动变化；和 WinKit 美化按需搭配。',
    tier: 'aesthetic',
    category: '任务栏',
    wingetId: 'TranslucentTB.TranslucentTB',
    icon: 'panel',
    tint: '#5A8DEE',
    sizeMb: 9,
  },
  {
    id: 'modernflyouts',
    name: 'ModernFlyouts',
    tagline: '更顺眼的音量 / 亮度弹窗',
    description: '替换 Windows 老式媒体弹窗，音量、亮度和飞行模式提示都变得更现代，支持深色模式。',
    tier: 'aesthetic',
    category: '界面',
    wingetId: 'ModernFlyouts.ModernFlyouts',
    icon: 'music',
    tint: '#D76C8E',
    sizeMb: 16,
  },
  {
    id: 'autodarkmode',
    name: 'Auto Dark Mode',
    tagline: '日出日落自动切换深浅色',
    description: '按时间或日出日落自动切换系统与应用深浅色，还能按需换壁纸和主题色。',
    tier: 'aesthetic',
    category: '主题',
    wingetId: 'Armin2208.AutoDarkMode',
    icon: 'sun-moon',
    tint: '#7D6BD8',
    sizeMb: 28,
  },

  /* -------------------------- enthusiast -------------------------- */
  {
    id: 'wiztree',
    name: 'WizTree',
    tagline: '几秒钟看清谁占了你的硬盘',
    description: '直接读取 NTFS 主文件表，比普通扫描快很多；C 盘红了先用它找出大文件，需要管理员权限。',
    tier: 'enthusiast',
    category: '磁盘分析',
    wingetId: 'AntibodySoftware.WizTree',
    icon: 'hard-drive',
    tint: '#4E7EDB',
    sizeMb: 7,
  },
  {
    id: 'rufus',
    name: 'Rufus',
    tagline: '制作 Windows 启动盘',
    description: '轻量可靠的 USB 启动盘工具，重装系统或装 Linux 双系统时用得到。',
    tier: 'enthusiast',
    category: '启动盘',
    wingetId: 'Rufus.Rufus',
    icon: 'usb',
    tint: '#C47A3D',
    sizeMb: 5,
  },
  {
    id: 'hwinfo',
    name: 'HWiNFO',
    tagline: '硬件传感器全掌握',
    description: '查看 CPU / 显卡温度、功耗、风扇和内存频率，排查“为什么风扇一直转”很直观。',
    tier: 'enthusiast',
    category: '硬件监控',
    wingetId: 'REALiX.HWiNFO',
    icon: 'activity',
    tint: '#3A9E8A',
    sizeMb: 18,
  },
  {
    id: 'crystaldiskinfo',
    name: 'CrystalDiskInfo',
    tagline: '一眼看懂 SSD 健康度',
    description: '查看硬盘通电时间、健康百分比和温度，新机验机或二手硬盘排查都用得上。',
    tier: 'enthusiast',
    category: '硬盘健康',
    wingetId: 'CrystalDewWorld.CrystalDiskInfo',
    icon: 'disc',
    tint: '#4B8AD8',
    sizeMb: 6,
  },
  {
    id: 'autoruns',
    name: 'Microsoft Autoruns',
    tagline: '启动项与残留排查的终极工具',
    description: '比任务管理器更深入地查看开机自启、服务、计划任务和壳扩展；看不懂的项别乱关。',
    tier: 'enthusiast',
    category: '系统排查',
    wingetId: 'Microsoft.Sysinternals.Autoruns',
    icon: 'list-tree',
    tint: '#6F7EA8',
    sizeMb: 4,
  },
  {
    id: 'ventoy',
    name: 'Ventoy',
    tagline: '一个 U 盘装多个系统镜像',
    description: '把 ISO 直接拷进 U 盘即可启动，不用反复格式化；适合经常折腾系统的人。',
    tier: 'enthusiast',
    category: '启动盘',
    wingetId: 'Ventoy.Ventoy',
    icon: 'rocket',
    tint: '#D0725A',
    sizeMb: 15,
  },
];

/* ------------------------------------------------------------------ */
/*  Myths & pitfalls                                                   */
/* ------------------------------------------------------------------ */

export const MYTHS: MythItem[] = [
  {
    id: 'winsxs-delete',
    index: '01',
    title: '删除 WinSxS 文件夹',
    claim: '“WinSxS 占了十几 GB，删掉立刻给 C 盘腾空间。”',
    category: '磁盘空间',
    verdict: 'refuse',
    severity: '高',
    reality:
      'WinSxS 是 Windows 的组件存储，系统更新、修复和启用功能都要靠它。里面很多文件是指向 System32 的硬链接，看到的体积并不等于真实占用。',
    consequence: '强删会导致更新失败、SFC / DISM 无法修复，严重时系统无法启动。',
    alternative: '用“磁盘清理 → 清理系统文件”，或运行 DISM /Online /Cleanup-Image /StartComponentCleanup 安全瘦身。',
  },
  {
    id: 'resetbase',
    index: '02',
    title: '使用 DISM /ResetBase',
    claim: '“加上 /ResetBase，清理更彻底，更新也更快。”',
    category: '磁盘空间',
    verdict: 'refuse',
    severity: '中',
    reality:
      '/ResetBase 会删除所有已安装更新的旧组件。清理后已装的补丁无法卸载，也无法回滚到更新前的状态。',
    consequence: '一旦某个更新引发蓝屏或兼容问题，没有退路，只能重装或依赖系统还原点。',
    alternative: '空间紧张时先做不带 /ResetBase 的 StartComponentCleanup；新机通常不缺这几 GB。',
  },
  {
    id: 'disable-pagefile',
    index: '03',
    title: '关闭页面文件（虚拟内存）',
    claim: '“有 16GB 内存就不需要虚拟内存，关掉游戏更稳。”',
    category: '性能调优',
    verdict: 'refuse',
    severity: '高',
    reality:
      '页面文件不只是“内存不够时的备胎”。很多程序会预先提交虚拟内存，蓝屏转储与部分大型软件也依赖它。',
    consequence: '程序闪退、提示内存不足、无法生成崩溃转储，系统提交上限也会被压低。',
    alternative: '保持“自动管理所有驱动器的分页文件大小”，让 Windows 自己调度。',
  },
  {
    id: 'disable-defender',
    index: '04',
    title: '关闭 Windows Defender',
    claim: '“Defender 后台扫描拖慢电脑，用脚本关掉最省事。”',
    category: '系统安全',
    verdict: 'refuse',
    severity: '高',
    reality:
      '实时防护是系统最后一道防线，现代 Defender 的缓存与空闲扫描已做了很多性能优化；所谓“关闭工具”还常附带驱动改动。',
    consequence: '下载的文件、U 盘和邮件附件全部失去实时保护，系统安全中心也可能被篡改。',
    alternative: '只关闭可选的通知或云样本提交。安装其他杀毒软件后，系统会自动让 Defender 让位。',
  },
  {
    id: 'registry-cleaner',
    index: '05',
    title: '注册表清理 / 一键优化',
    claim: '“注册表里有几万个垃圾项，清理后开机快一倍。”',
    category: '性能调优',
    verdict: 'refuse',
    severity: '中',
    reality:
      '注册表体积对现代 Win11 的启动速度影响很小。清理工具靠启发式规则猜“无用项”，经常误删 COM 组件、授权信息或卸载残留。',
    consequence: '软件打不开、右键菜单丢失、激活失效，而速度收益几乎为零。',
    alternative: '想提速就清理开机启动项、减少后台常驻应用，不要碰注册表清理。',
  },
  {
    id: 'memory-cleaner',
    index: '06',
    title: '内存清理 / 加速球',
    claim: '“点一下加速球，立刻释放几 GB 内存，电脑马上变快。”',
    category: '性能调优',
    verdict: 'refuse',
    severity: '中',
    reality:
      'Windows 会主动把暂时不用的内存当作缓存，让常用软件下次打开更快。清理工具强行清空缓存，等你要用时又得重新读盘。',
    consequence: '数字当下好看，之后切换应用更卡，磁盘读写反而增加。',
    alternative: '内存不够就关掉不用的浏览器标签和后台应用，或直接加内存条。',
  },
  {
    id: 'remove-store',
    index: '07',
    title: '卸载 Microsoft Store 和 Xbox 组件',
    claim: '“商店和 Xbox 都是累赘，删掉系统更纯净。”',
    category: '系统组件',
    verdict: 'refuse',
    severity: '高',
    reality:
      'Microsoft Store 负责商店应用更新，Winget 的部分来源、Xbox 游戏服务和若干系统组件也依赖它；暴力移除还会破坏 AppX 注册。',
    consequence: '无法安装或更新商店应用，开始菜单搜索异常，部分游戏和 Game Pass 不可用。',
    alternative: '只取消固定不需要的应用，并关闭推荐和后台权限；保留系统组件。',
  },
  {
    id: 'disable-update',
    index: '08',
    title: '彻底禁用 Windows Update',
    claim: '“更新只会添乱，用工具把更新服务永久关掉。”',
    category: '系统组件',
    verdict: 'refuse',
    severity: '高',
    reality:
      '安全补丁修复的是可被远程利用的漏洞；第三方“永久关闭更新”工具常常改坏更新组件和恢复分区。',
    consequence: '漏洞长期不补，驱动和 .NET 运行库逐渐不兼容；想恢复更新时往往要重装。',
    alternative: '用系统自带的“暂停更新”，并设置活跃时段，忙的时候不重启。',
  },
  {
    id: 'disable-uac',
    index: '09',
    title: '关闭 UAC（用户账户控制）',
    claim: '“每次弹窗太烦，关掉 UAC 提权就安静了。”',
    category: '系统安全',
    verdict: 'refuse',
    severity: '高',
    reality:
      'UAC 不是弹窗骚扰，而是阻止程序悄悄获得管理员权限的关键边界。关掉后，任何普通程序都能静默修改系统。',
    consequence: '恶意软件可以无提示写入系统目录、安装驱动或篡改安全设置。',
    alternative: '保留默认 UAC。WinKit 主程序也以普通权限运行，只在需要时由独立 helper 一次性请求授权。',
  },
  {
    id: 'disable-sysmain',
    index: '10',
    title: '关闭 SysMain（Superfetch）',
    claim: '“SysMain 一直占内存和磁盘，关掉电脑立刻飞起。”',
    category: '性能调优',
    verdict: 'caution',
    severity: '中',
    reality:
      '在内存充足（8GB+）的 Win11 机器上，SysMain 会预读常用应用，让启动更快。一概关掉通常不会提速，反而增加首次打开的等待。',
    consequence: '常用软件冷启动变慢；在机械硬盘老机器上还可能加剧磁盘占用。',
    alternative: '内存 ≥ 8GB 且使用 SSD 时保持默认；只有 4GB 老机或 HDD 且实测占用高时，再单独评估。',
  },
  {
    id: 'service-nuke-batch',
    index: '11',
    title: '“一键关闭几十项服务”的批处理',
    claim: '“照着这张清单把服务全设成禁用，帧率翻倍、延迟减半。”',
    category: '系统组件',
    verdict: 'refuse',
    severity: '高',
    reality:
      '很多网传清单关掉的是打印队列、蓝牙、音频、网络位置感知、诊断策略等正常功能，且服务之间互相依赖，出问题后很难逐项排查。',
    consequence: '打印机失灵、蓝牙耳机断连、不能连公司网络、更新失败，甚至进不了桌面。',
    alternative: '按具体问题逐项处理，每次只动一个可逆开关，并在改动前留下快照。',
  },
];

/* ------------------------------------------------------------------ */
/*  Initial demo seeds                                                 */
/* ------------------------------------------------------------------ */

function isoDaysAgo(now: Date, days: number, hours: number, minutes: number): string {
  const date = new Date(now);
  date.setDate(date.getDate() - days);
  date.setHours(hours, minutes, 0, 0);
  return date.toISOString();
}

export interface MockSeedState {
  appliedTweakIds: string[];
  snapshots: Snapshot[];
  appearance: AppearanceConfig | null;
  appliedPresetId: string | null;
  installedAppIds: string[];
}

/**
 * A realistic, gently pre-onboarded machine so every page has meaningful
 * content on first launch. Users can reset it from Settings.
 */
export function createMockSeedState(now: Date = new Date()): MockSeedState {
  const preset = STYLE_PRESET_MAP.minimal;
  const seededTweaks = ['show-known-extensions', 'open-explorer-this-pc', 'disable-xbox-game-bar'];
  const restoreAt = isoDaysAgo(now, 2, 9, 32);
  const tweaksAt = isoDaysAgo(now, 2, 9, 41);
  const appearanceAt = isoDaysAgo(now, 1, 20, 16);

  const tweakItems: SnapshotItem[] = seededTweaks.map((id) => {
    const tweak = TWEAK_MAP[id];
    return { id, tweakId: id, label: tweak.title, detail: tweak.benefit };
  });

  const snapshots: Snapshot[] = [
    {
      id: 'snap-seed-restore',
      title: '首次开荒还原点',
      createdAt: restoreAt,
      source: 'manual',
      kind: 'restore_point',
      items: [],
      tweakIds: [],
      reverted: false,
    },
    {
      id: 'snap-seed-tweaks',
      title: '新机开荒 · 文件与性能',
      createdAt: tweaksAt,
      source: 'optimize',
      kind: 'tweaks',
      items: tweakItems,
      tweakIds: seededTweaks,
      reverted: false,
    },
    {
      id: 'snap-seed-style',
      title: `桌面风格 · ${preset.name}`,
      createdAt: appearanceAt,
      source: 'beautify',
      kind: 'appearance',
      items: describeAppearance(preset.appearance),
      tweakIds: [],
      reverted: false,
      appearance: { ...preset.appearance },
    },
  ];

  return {
    appliedTweakIds: seededTweaks,
    snapshots,
    appearance: { ...preset.appearance },
    appliedPresetId: preset.id,
    installedAppIds: ['powertoys', 'nanazip'],
  };
}
