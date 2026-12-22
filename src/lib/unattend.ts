/* ------------------------------------------------------------------ */
/*  autounattend.xml generator — 100% client-side, zero backend        */
/* ------------------------------------------------------------------ */

export interface UnattendOptions {
  bypassNro: boolean;
  bypassHardware: boolean;
  disablePrivacy: boolean;
  blockBitLocker: boolean;
  username: string;
}

export const UNATTEND_LOCALE = 'zh-CN';
export const UNATTEND_FILENAME = 'autounattend.xml';
export const LOCAL_ACCOUNT_MAX_LENGTH = 20;

export const DEFAULT_UNATTEND_OPTIONS: UnattendOptions = {
  bypassNro: true,
  bypassHardware: false,
  disablePrivacy: true,
  blockBitLocker: true,
  username: 'User',
};

const RESERVED_ACCOUNT_NAMES = new Set([
  'CON',
  'PRN',
  'AUX',
  'NUL',
  'COM1',
  'COM2',
  'COM3',
  'COM4',
  'COM5',
  'COM6',
  'COM7',
  'COM8',
  'COM9',
  'LPT1',
  'LPT2',
  'LPT3',
  'LPT4',
  'LPT5',
  'LPT6',
  'LPT7',
  'LPT8',
  'LPT9',
]);

/**
 * Filters characters Windows does not allow in a local account name, trims
 * trailing dots/spaces, caps the length at 20 characters and falls back to
 * “User” when nothing usable is left.
 */
export function sanitizeLocalUsername(raw: string): string {
  const cleaned = raw
    .normalize('NFKC')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/["/\\[\]:;|=,+*?<>]/g, '')
    .trim()
    .replace(/[. ]+$/g, '')
    .slice(0, LOCAL_ACCOUNT_MAX_LENGTH);

  if (cleaned.length === 0 || RESERVED_ACCOUNT_NAMES.has(cleaned.toUpperCase())) {
    return 'User';
  }
  return cleaned;
}

/** Escapes text for safe inclusion in XML element content (quotes stay readable). */
export function escapeXmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

interface SyncCommand {
  path: string;
  description: string;
}

type LineWriter = (depth: number, text: string) => void;

function componentAttrs(name: string): string {
  return [
    `name="${name}"`,
    'processorArchitecture="amd64"',
    'publicKeyToken="31bf3856ad364e35"',
    'language="neutral"',
    'versionScope="nonSxS"',
    'xmlns:wcm="http://schemas.microsoft.com/WMIConfig/2002/State"',
    'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"',
  ].join(' ');
}

function writeRunSynchronous(write: LineWriter, depth: number, commands: SyncCommand[]): void {
  write(depth, '<RunSynchronous>');
  commands.forEach((command, index) => {
    write(depth + 1, '<RunSynchronousCommand wcm:action="add">');
    write(depth + 2, `<Order>${index + 1}</Order>`);
    write(depth + 2, `<Path>${escapeXmlText(command.path)}</Path>`);
    write(depth + 2, `<Description>${escapeXmlText(command.description)}</Description>`);
    write(depth + 1, '</RunSynchronousCommand>');
  });
  write(depth, '</RunSynchronous>');
}

/**
 * Builds a Windows 11 answer file that combines the most requested
 * unattended-install tweaks:
 *  - windowsPE: zh-CN locale/EULA + optional TPM/Secure Boot/RAM bypass
 *  - specialize: optional BypassNRO, OOBE privacy, BitLocker device encryption block
 *  - oobeSystem: local Administrators account + OOBE screen suppression
 */
export function buildAutounattendXml(options: UnattendOptions): string {
  const username = sanitizeLocalUsername(options.username);
  const xmlUsername = escapeXmlText(username);
  const lines: string[] = [];
  const write: LineWriter = (depth, text) => {
    lines.push(`${'  '.repeat(depth)}${text}`);
  };

  write(0, '<?xml version="1.0" encoding="utf-8"?>');
  write(0, '<!-- Generated locally by WinKit — 无人值守装机应答文件 -->');
  write(0, '<unattend xmlns="urn:schemas-microsoft-com:unattend">');

  /* ------------------------------ windowsPE ----------------------------- */
  write(1, '<settings pass="windowsPE">');

  write(2, `<component ${componentAttrs('Microsoft-Windows-International-Core-WinPE')}>`);
  write(3, '<SetupUILanguage>');
  write(4, `<UILanguage>${UNATTEND_LOCALE}</UILanguage>`);
  write(3, '</SetupUILanguage>');
  write(3, `<InputLocale>${UNATTEND_LOCALE}</InputLocale>`);
  write(3, `<SystemLocale>${UNATTEND_LOCALE}</SystemLocale>`);
  write(3, `<UILanguage>${UNATTEND_LOCALE}</UILanguage>`);
  write(3, `<UserLocale>${UNATTEND_LOCALE}</UserLocale>`);
  write(2, '</component>');

  write(2, `<component ${componentAttrs('Microsoft-Windows-Setup')}>`);

  const peCommands: SyncCommand[] = [];
  if (options.bypassHardware) {
    peCommands.push(
      {
        path: 'reg.exe add "HKLM\\SYSTEM\\Setup\\LabConfig" /v "BypassTPMCheck" /t REG_DWORD /d 1 /f',
        description: '跳过 TPM 2.0 检测 (BypassTPMCheck)',
      },
      {
        path: 'reg.exe add "HKLM\\SYSTEM\\Setup\\LabConfig" /v "BypassSecureBootCheck" /t REG_DWORD /d 1 /f',
        description: '跳过 Secure Boot 检测 (BypassSecureBootCheck)',
      },
      {
        path: 'reg.exe add "HKLM\\SYSTEM\\Setup\\LabConfig" /v "BypassRAMCheck" /t REG_DWORD /d 1 /f',
        description: '跳过内存容量检测 (BypassRAMCheck)',
      },
    );
  }
  if (peCommands.length > 0) {
    writeRunSynchronous(write, 3, peCommands);
  }

  write(3, '<UserData>');
  write(4, '<AcceptEula>true</AcceptEula>');
  write(3, '</UserData>');
  write(2, '</component>');
  write(1, '</settings>');

  /* ------------------------------ specialize ---------------------------- */
  const specializeCommands: SyncCommand[] = [];
  if (options.bypassNro) {
    specializeCommands.push({
      path:
        'reg.exe add "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\OOBE" /v "BypassNRO" /t REG_DWORD /d 1 /f',
      description: '跳过强制微软账户 (BypassNRO)',
    });
  }
  if (options.disablePrivacy) {
    specializeCommands.push({
      path:
        'reg.exe add "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\OOBE" /v "DisablePrivacyExperience" /t REG_DWORD /d 1 /f',
      description: '禁用 OOBE 隐私收集页 (DisablePrivacyExperience)',
    });
  }
  if (options.blockBitLocker) {
    specializeCommands.push({
      path:
        'reg.exe add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\BitLocker" /v "PreventDeviceEncryption" /t REG_DWORD /d 1 /f',
      description: '阻止安装期自动开启 BitLocker 设备加密 (PreventDeviceEncryption)',
    });
  }

  if (specializeCommands.length > 0) {
    write(1, '<settings pass="specialize">');
    write(2, `<component ${componentAttrs('Microsoft-Windows-Deployment')}>`);
    writeRunSynchronous(write, 3, specializeCommands);
    write(2, '</component>');
    write(1, '</settings>');
  }

  /* ------------------------------ oobeSystem ---------------------------- */
  write(1, '<settings pass="oobeSystem">');
  write(2, `<component ${componentAttrs('Microsoft-Windows-Shell-Setup')}>`);
  write(3, '<OOBE>');
  write(4, '<HideEULAPage>true</HideEULAPage>');
  if (options.bypassNro) {
    write(4, '<HideLocalAccountScreen>true</HideLocalAccountScreen>');
  }
  write(4, '<HideOEMRegistrationScreen>true</HideOEMRegistrationScreen>');
  if (options.bypassNro) {
    write(4, '<HideOnlineAccountScreens>true</HideOnlineAccountScreens>');
    write(4, '<HideWirelessSetupInOOBE>true</HideWirelessSetupInOOBE>');
  }
  if (options.disablePrivacy) {
    write(4, '<ProtectYourPC>3</ProtectYourPC>');
  }
  write(3, '</OOBE>');

  write(3, '<UserAccounts>');
  write(4, '<LocalAccounts>');
  write(5, '<LocalAccount wcm:action="add">');
  write(6, `<Name>${xmlUsername}</Name>`);
  write(6, `<DisplayName>${xmlUsername}</DisplayName>`);
  write(6, '<Group>Administrators</Group>');
  write(6, '<Password>');
  write(7, '<Value></Value>');
  write(7, '<PlainText>true</PlainText>');
  write(6, '</Password>');
  write(5, '</LocalAccount>');
  write(4, '</LocalAccounts>');
  write(3, '</UserAccounts>');
  write(2, '</component>');
  write(1, '</settings>');

  write(0, '</unattend>');
  return `${lines.join('\n')}\n`;
}
