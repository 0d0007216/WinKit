#!/usr/bin/env node
/**
 * WinKit 配置校验器（零依赖，Node.js 24+ 直接运行）
 *
 * 用法：
 *   node scripts/validate-config.mjs
 *
 * 校验内容：
 *   1. config/*.json 与 schemas/*.schema.json 的 JSON 语法；
 *   2. 使用内置轻量 JSON Schema 校验器按 schemas/*.schema.json 校验配置；
 *   3. 业务字段、枚举、唯一 ID、Build 范围、动作参数与交叉引用；
 *   4. Win11 专属安全护栏（禁止破坏性规则、UCPD 绕过、Recall/Copilot 版本区分等）。
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, '..');

const CONFIG_NAMES = ['tweaks', 'apps', 'presets', 'myths'];

const EXPECTED_BUILDS = [
  { build: 22000, release: '21H2' },
  { build: 22621, release: '22H2' },
  { build: 22631, release: '23H2' },
  { build: 26100, release: '24H2' },
  { build: 26200, release: '25H2' }
];

const EXPECTED_CATEGORIES = [
  'privacy',
  'explorer',
  'taskbar',
  'performance',
  'network',
  'storage',
  'input',
  'system'
];

const EXPECTED_TIERS = ['essential', 'beautify', 'poweruser'];
const EXPECTED_OPTIMIZATION_PRESETS = ['beginner-safe', 'gamer-smooth', 'office-focus'];
const EXPECTED_DESKTOP_STYLES = [
  'minimal-clean',
  'fluent-glass',
  'eye-care-office',
  'cyber-neon',
  'macos-like',
  'anime-vibe',
  'lume-liquid-glass'
];
const EXPECTED_MYTHS = [
  'manual-winsxs-delete',
  'dism-resetbase-24h2',
  'disable-pagefile',
  'disable-windows-update-forever',
  'remove-defender',
  'registry-cleaners',
  'platform-aoac-override',
  'remove-store-vclibs',
  'ram-cleaners',
  'move-users-profile'
];

const errorsByFile = new Map();
const seenErrorKeys = new Set();
let errorCount = 0;
const warningCount = 0;
const seenSchemaIds = new Map();

// ---------------------------------------------------------------------------
// 通用工具
// ---------------------------------------------------------------------------

function addError(file, pathStr, message) {
  const key = `${file}|${pathStr}|${message}`;
  if (seenErrorKeys.has(key)) return;
  seenErrorKeys.add(key);
  if (!errorsByFile.has(file)) errorsByFile.set(file, []);
  errorsByFile.get(file).push({ path: pathStr || '(root)', message });
  errorCount += 1;
}

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function joinPath(base, key) {
  return base ? `${base}.${key}` : key;
}

function preview(value) {
  let text;
  try {
    text = JSON.stringify(value);
  } catch {
    text = String(value);
  }
  if (text === undefined) text = String(value);
  return text.length > 90 ? `${text.slice(0, 87)}...` : text;
}

function deepEqual(a, b) {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== typeof b) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((item, index) => deepEqual(item, b[index]));
  }
  if (typeof a === 'object') {
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;
    return keysA.every((key) => hasOwn(b, key) && deepEqual(a[key], b[key]));
  }
  return false;
}

function matchesType(value, type) {
  switch (type) {
    case 'object':
      return isPlainObject(value);
    case 'array':
      return Array.isArray(value);
    case 'string':
      return typeof value === 'string';
    case 'boolean':
      return typeof value === 'boolean';
    case 'null':
      return value === null;
    case 'integer':
      return typeof value === 'number' && Number.isInteger(value);
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    default:
      return false;
  }
}

function describeType(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'number' && Number.isInteger(value)) return 'integer';
  return typeof value;
}

function resolveRef(ref, rootSchema) {
  if (typeof ref !== 'string' || !ref.startsWith('#/')) {
    throw new Error('只支持本地 #/ 引用');
  }
  const parts = ref
    .slice(2)
    .split('/')
    .map((part) => part.replace(/~1/g, '/').replace(/~0/g, '~'));
  let current = rootSchema;
  for (const part of parts) {
    if (!isPlainObject(current) && !Array.isArray(current)) {
      throw new Error(`引用路径不存在：${ref}`);
    }
    if (!hasOwn(current, part)) {
      throw new Error(`引用路径不存在：${ref}`);
    }
    current = current[part];
  }
  return current;
}

function loadJson(relativePath) {
  const absolutePath = path.join(ROOT, relativePath);
  if (!existsSync(absolutePath)) {
    addError(relativePath, '(file)', '文件不存在');
    return null;
  }
  let raw;
  try {
    raw = readFileSync(absolutePath, 'utf8').replace(/^\uFEFF/, '');
  } catch (error) {
    addError(relativePath, '(file)', `无法读取文件：${error.message}`);
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch (error) {
    addError(relativePath, '(syntax)', `JSON 语法错误：${error.message}`);
    return null;
  }
}

// ---------------------------------------------------------------------------
// 轻量 JSON Schema 校验器（draft 2020-12 常用子集，零依赖）
// ---------------------------------------------------------------------------

function validateNode(value, schema, rootSchema, pathStr, out, seenRefs = new Set()) {
  if (schema === true) return;
  if (schema === false) {
    out.push({ path: pathStr, message: '不允许出现此值' });
    return;
  }
  if (!isPlainObject(schema)) {
    out.push({ path: pathStr, message: 'Schema 节点不是合法的对象' });
    return;
  }

  if (typeof schema.$ref === 'string') {
    if (seenRefs.has(schema.$ref)) {
      out.push({ path: pathStr, message: `Schema 引用出现循环：${schema.$ref}` });
      return;
    }
    let target;
    try {
      target = resolveRef(schema.$ref, rootSchema);
    } catch (error) {
      out.push({ path: pathStr, message: `Schema 引用无效：${error.message}` });
      return;
    }
    const nextSeen = new Set(seenRefs);
    nextSeen.add(schema.$ref);
    validateNode(value, target, rootSchema, pathStr, out, nextSeen);
  }

  if (schema.type !== undefined) {
    const allowedTypes = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!allowedTypes.some((type) => matchesType(value, type))) {
      out.push({
        path: pathStr,
        message: `类型不符：期望 ${allowedTypes.join(' 或 ')}，实际为 ${describeType(value)}（${preview(value)}）`
      });
      return;
    }
  }

  if (hasOwn(schema, 'const') && !deepEqual(value, schema.const)) {
    out.push({ path: pathStr, message: `必须等于 ${preview(schema.const)}，实际为 ${preview(value)}` });
  }

  if (Array.isArray(schema.enum) && !schema.enum.some((item) => deepEqual(value, item))) {
    out.push({
      path: pathStr,
      message: `值 ${preview(value)} 不在允许列表中：${schema.enum.map(preview).join('、')}`
    });
  }

  if (typeof value === 'string') {
    if (Number.isInteger(schema.minLength) && value.length < schema.minLength) {
      out.push({ path: pathStr, message: `文本长度不能少于 ${schema.minLength} 个字符（当前 ${value.length}）` });
    }
    if (Number.isInteger(schema.maxLength) && value.length > schema.maxLength) {
      out.push({ path: pathStr, message: `文本长度不能超过 ${schema.maxLength} 个字符（当前 ${value.length}）` });
    }
    if (typeof schema.pattern === 'string') {
      let regex;
      try {
        regex = new RegExp(schema.pattern, 'u');
      } catch (error) {
        out.push({ path: pathStr, message: `Schema pattern 无效：${error.message}` });
      }
      if (regex && !regex.test(value)) {
        out.push({ path: pathStr, message: `文本格式不符合要求（pattern: ${schema.pattern}）：${preview(value)}` });
      }
    }
  }

  if (typeof value === 'number') {
    if (typeof schema.minimum === 'number' && value < schema.minimum) {
      out.push({ path: pathStr, message: `数值不能小于 ${schema.minimum}（当前 ${value}）` });
    }
    if (typeof schema.maximum === 'number' && value > schema.maximum) {
      out.push({ path: pathStr, message: `数值不能大于 ${schema.maximum}（当前 ${value}）` });
    }
  }

  if (Array.isArray(value)) {
    if (Number.isInteger(schema.minItems) && value.length < schema.minItems) {
      out.push({ path: pathStr, message: `数组至少需要 ${schema.minItems} 项（当前 ${value.length} 项）` });
    }
    if (Number.isInteger(schema.maxItems) && value.length > schema.maxItems) {
      out.push({ path: pathStr, message: `数组最多允许 ${schema.maxItems} 项（当前 ${value.length} 项）` });
    }
    if (schema.uniqueItems === true) {
      for (let i = 0; i < value.length; i += 1) {
        for (let j = 0; j < i; j += 1) {
          if (deepEqual(value[i], value[j])) {
            out.push({ path: `${pathStr}[${i}]`, message: `数组元素重复（与第 ${j} 项相同）` });
            break;
          }
        }
      }
    }
    if (schema.items !== undefined) {
      value.forEach((item, index) => {
        validateNode(item, schema.items, rootSchema, `${pathStr}[${index}]`, out, seenRefs);
      });
    }
  }

  if (isPlainObject(value)) {
    const properties = isPlainObject(schema.properties) ? schema.properties : {};
    if (Array.isArray(schema.required)) {
      for (const key of schema.required) {
        if (!hasOwn(value, key)) {
          out.push({ path: joinPath(pathStr, key), message: '缺少必填字段' });
        }
      }
    }
    for (const [key, subSchema] of Object.entries(properties)) {
      if (hasOwn(value, key)) {
        validateNode(value[key], subSchema, rootSchema, joinPath(pathStr, key), out, seenRefs);
      }
    }
    const extraKeys = Object.keys(value).filter((key) => !hasOwn(properties, key));
    if (schema.additionalProperties === false) {
      for (const key of extraKeys) {
        out.push({ path: joinPath(pathStr, key), message: '不允许的额外字段' });
      }
    } else if (isPlainObject(schema.additionalProperties)) {
      for (const key of extraKeys) {
        validateNode(value[key], schema.additionalProperties, rootSchema, joinPath(pathStr, key), out, seenRefs);
      }
    }
  }

  if (Array.isArray(schema.allOf)) {
    for (const subSchema of schema.allOf) {
      validateNode(value, subSchema, rootSchema, pathStr, out, seenRefs);
    }
  }

  if (Array.isArray(schema.anyOf)) {
    const branches = schema.anyOf.map((subSchema) => {
      const branchErrors = [];
      validateNode(value, subSchema, rootSchema, pathStr, branchErrors, seenRefs);
      return branchErrors;
    });
    if (!branches.some((branchErrors) => branchErrors.length === 0)) {
      out.push({ path: pathStr, message: '不满足 anyOf 中任何一个条件分支' });
    }
  }

  if (Array.isArray(schema.oneOf)) {
    let matchingBranches = 0;
    for (const subSchema of schema.oneOf) {
      const branchErrors = [];
      validateNode(value, subSchema, rootSchema, pathStr, branchErrors, seenRefs);
      if (branchErrors.length === 0) matchingBranches += 1;
    }
    if (matchingBranches !== 1) {
      out.push({
        path: pathStr,
        message: `必须且只能匹配 oneOf 中的一个分支（当前匹配 ${matchingBranches} 个）`
      });
    }
  }

  if (schema.not !== undefined) {
    const branchErrors = [];
    validateNode(value, schema.not, rootSchema, pathStr, branchErrors, seenRefs);
    if (branchErrors.length === 0) {
      out.push({ path: pathStr, message: '匹配了 not 禁止的模式' });
    }
  }

  if (schema.if !== undefined) {
    const conditionErrors = [];
    validateNode(value, schema.if, rootSchema, pathStr, conditionErrors, seenRefs);
    if (conditionErrors.length === 0 && schema.then !== undefined) {
      validateNode(value, schema.then, rootSchema, pathStr, out, seenRefs);
    } else if (conditionErrors.length > 0 && schema.else !== undefined) {
      validateNode(value, schema.else, rootSchema, pathStr, out, seenRefs);
    }
  }
}

function validateSchemaDocument(file, schema) {
  if (!isPlainObject(schema)) {
    addError(file, '(root)', 'Schema 根节点必须是 JSON 对象');
    return;
  }
  if (schema.$schema !== 'https://json-schema.org/draft/2020-12/schema') {
    addError(file, '$schema', '必须声明为 JSON Schema draft 2020-12');
  }
  if (typeof schema.$id !== 'string' || !schema.$id.startsWith('https://')) {
    addError(file, '$id', '缺少合法的 https:// Schema $id');
  } else if (seenSchemaIds.has(schema.$id)) {
    addError(file, '$id', `Schema $id 与其他文件重复：${schema.$id}`);
  } else {
    seenSchemaIds.set(schema.$id, file);
  }
  if (typeof schema.title !== 'string' || schema.title.trim().length === 0) {
    addError(file, 'title', '缺少 Schema title');
  }
  if (schema.type !== 'object') {
    addError(file, 'type', '根 Schema 的 type 必须为 "object"');
  }
  if (!Array.isArray(schema.required) || schema.required.length === 0) {
    addError(file, 'required', '根 Schema 必须声明 required 数组');
  }
  if (!isPlainObject(schema.properties)) {
    addError(file, 'properties', '根 Schema 必须声明 properties 对象');
  }

  const walk = (node, schemaRoot, currentPath) => {
    if (Array.isArray(node)) {
      node.forEach((item, index) => walk(item, schemaRoot, `${currentPath}[${index}]`));
      return;
    }
    if (!isPlainObject(node)) return;

    if (typeof node.$ref === 'string') {
      try {
        resolveRef(node.$ref, schemaRoot);
      } catch (error) {
        addError(file, joinPath(currentPath, '$ref'), `无效的 $ref：${node.$ref}（${error.message}）`);
      }
    }
    if (typeof node.pattern === 'string') {
      try {
        new RegExp(node.pattern, 'u');
      } catch (error) {
        addError(file, joinPath(currentPath, 'pattern'), `无效的正则表达式：${node.pattern}（${error.message}）`);
      }
    }
    if (Array.isArray(node.required) && isPlainObject(node.properties)) {
      for (const key of node.required) {
        if (!hasOwn(node.properties, key)) {
          addError(file, joinPath(currentPath, 'required'), `必填字段 "${key}" 没有在 properties 中定义`);
        }
      }
    }
    for (const [key, child] of Object.entries(node)) {
      if (key === '$defs' || key === 'properties' || key === 'definitions') {
        if (isPlainObject(child)) {
          for (const [name, sub] of Object.entries(child)) {
            walk(sub, schemaRoot, joinPath(joinPath(currentPath, key), name));
          }
        }
      } else if (Array.isArray(child)) {
        child.forEach((item, index) => walk(item, schemaRoot, `${joinPath(currentPath, key)}[${index}]`));
      } else if (isPlainObject(child)) {
        walk(child, schemaRoot, joinPath(currentPath, key));
      }
    }
  };

  walk(schema, schema, '');
}

// ---------------------------------------------------------------------------
// 业务语义校验：tweaks
// ---------------------------------------------------------------------------

function validateTweaks(data) {
  const file = 'config/tweaks.json';
  if (!isPlainObject(data)) return;

  // 支持版本必须精确覆盖 Windows 11 21H2 ~ 25H2
  const builds = Array.isArray(data.os?.supportedBuilds) ? data.os.supportedBuilds : [];
  if (builds.length !== EXPECTED_BUILDS.length) {
    addError(file, 'os.supportedBuilds', `必须恰好包含 ${EXPECTED_BUILDS.length} 个 Windows 11 版本`);
  } else {
    EXPECTED_BUILDS.forEach((expected, index) => {
      const actual = builds[index];
      if (!isPlainObject(actual) || actual.build !== expected.build || actual.release !== expected.release) {
        addError(
          file,
          `os.supportedBuilds[${index}]`,
          `版本定义应为 ${expected.release}=${expected.build}，实际为 ${preview(actual)}`
        );
      }
    });
  }

  // 分类必须完整且唯一
  const categories = Array.isArray(data.categories) ? data.categories : [];
  const categoryIds = [];
  categories.forEach((category, index) => {
    if (!isPlainObject(category)) return;
    if (typeof category.id !== 'string') return;
    if (categoryIds.includes(category.id)) {
      addError(file, `categories[${index}].id`, `重复的分类 ID "${category.id}"`);
    } else {
      categoryIds.push(category.id);
    }
  });
  for (const expected of EXPECTED_CATEGORIES) {
    if (!categoryIds.includes(expected)) {
      addError(file, 'categories', `缺少必需分类 "${expected}"`);
    }
  }

  const tweaks = Array.isArray(data.tweaks) ? data.tweaks : [];
  const seenIds = new Map();
  const seenFullActions = new Map();

  tweaks.forEach((tweak, tweakIndex) => {
    if (!isPlainObject(tweak)) return;
    const base = `tweaks[${tweakIndex}]`;

    if (typeof tweak.id === 'string') {
      if (seenIds.has(tweak.id)) {
        addError(file, `${base}.id`, `重复的规则 ID "${tweak.id}"（首次出现在 tweaks[${seenIds.get(tweak.id)}]）`);
      } else {
        seenIds.set(tweak.id, tweakIndex);
      }
    }

    if (typeof tweak.category !== 'string' || !EXPECTED_CATEGORIES.includes(tweak.category)) {
      // JSON Schema 已校验枚举，这里保留防御性检查
      addError(file, `${base}.category`, `未知分类 "${tweak.category}"`);
    }

    if (typeof tweak.minBuild === 'number' && typeof tweak.maxBuild === 'number') {
      if (tweak.maxBuild < tweak.minBuild) {
        addError(file, `${base}.maxBuild`, `maxBuild（${tweak.maxBuild}）不能小于 minBuild（${tweak.minBuild}）`);
      }
    }

    if (!Array.isArray(tweak.actions)) return;

    tweak.actions.forEach((action, actionIndex) => {
      if (!isPlainObject(action)) return;
      const actionPath = `${base}.actions[${actionIndex}]`;

      const actionKey = JSON.stringify(action);
      const actionKeyFull = `${tweak.id}|${actionKey}`;
      if (seenFullActions.has(actionKeyFull)) {
        addError(
          file,
          actionPath,
          `同一规则内动作重复（与 actions[${seenFullActions.get(actionKeyFull)}] 相同）`
        );
      } else {
        seenFullActions.set(actionKeyFull, actionIndex);
      }

      if (action.type === 'registry') {
        checkRegistryAction(file, actionPath, action, tweak);
      } else if (action.type === 'service') {
        checkServiceAction(file, actionPath, action);
      } else if (action.type === 'appx_remove') {
        checkAppxRemoveAction(file, actionPath, action, tweak, base);
      } else if (action.type === 'cmd_hint') {
        checkCmdHintAction(file, actionPath, action);
      } else if (action.type === 'power_setting') {
        checkPowerSettingAction(file, actionPath, action, tweak, base);
      } else if (action.type === 'guide_url') {
        if (typeof action.url === 'string' && !/^https:\/\/\S+$/u.test(action.url)) {
          addError(file, `${actionPath}.url`, 'guide_url 必须使用 https:// 链接');
        }
      }
    });
  });

  runTweakGuardrails(tweaks);
}

function checkRegistryAction(file, actionPath, action, tweak) {
  const regPath = typeof action.path === 'string' ? action.path : '';
  const lowPath = regPath.toLowerCase();
  const valueName = typeof action.name === 'string' ? action.name : '';
  const lowName = valueName.toLowerCase();

  if (!regPath || /^[\\/]/u.test(regPath) || /^hk(?:ey_|cu\\|lm\\|cr\\|u\\|cc\\)/iu.test(regPath)) {
    addError(file, `${actionPath}.path`, '注册表路径不能以斜杠开头，也不能包含 HKCU/HKLM 等根键前缀');
  }
  if (lowPath.includes('winsxs')) {
    addError(file, `${actionPath}.path`, '安全护栏：禁止操作 WinSxS 组件存储目录');
  }
  if (lowPath === 'software\\microsoft\\windows\\currentversion\\policies\\system' && lowName === 'enablelua' && action.value === 0) {
    addError(file, `${actionPath}`, '安全护栏：禁止关闭 UAC（EnableLUA=0）');
  }
  if (valueName === '' && !lowPath.endsWith('inprocserver32')) {
    addError(file, `${actionPath}.name`, '只有设置 CLSID 的 InprocServer32 默认值时，name 才允许为空字符串');
  }
  if (lowName === 'taskbarda') {
    addError(
      file,
      `${actionPath}.name`,
      '安全护栏：不要直接写入 TaskbarDa（24H2/25H2 会被 UCPD.sys 拦截），请使用 Dsh\\AllowNewsAndInterests=0 策略'
    );
  }
  if (lowName === 'settingspagevisibility' || lowPath.includes('settingspagevisibility')) {
    addError(
      file,
      actionPath,
      '安全护栏：隐藏 Explorer Home 不能用 SettingsPageVisibility，必须使用主文件夹 CLSID {f874310e-b6b7-47dc-bc84-b9e6b38f5903}'
    );
  }
  if (lowPath.includes('pagingfiles') || (lowPath.includes('memory management') && lowName.includes('pagingfile'))) {
    addError(file, actionPath, '安全护栏：禁止修改或禁用分页文件（pagefile / PagingFiles）');
  }
  if (
    lowPath.includes('windows defender') ||
    ['disableantispyware', 'disablerealtimemonitoring', 'disablebehaviormonitoring', 'disableioavprotection', 'disablescriptscanning', 'disableblockatfirstsight'].includes(lowName)
  ) {
    addError(file, actionPath, '安全护栏：禁止修改或关闭 Microsoft Defender 防护');
  }

  const valueType = action.valueType;
  const value = action.value;
  if (valueType === 'dword') {
    if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) {
      addError(file, `${actionPath}.value`, 'dword 类型的 value 必须是 0 到 4294967295 之间的整数');
    }
  } else if (valueType === 'string' || valueType === 'expand_string') {
    if (typeof value !== 'string') {
      addError(file, `${actionPath}.value`, `${valueType} 类型的 value 必须是字符串`);
    }
  } else if (valueType === 'multi_string') {
    if (!Array.isArray(value) || value.length === 0 || !value.every((item) => typeof item === 'string')) {
      addError(file, `${actionPath}.value`, 'multi_string 类型的 value 必须是非空字符串数组');
    }
  }

  if (valueName === '' && lowPath.endsWith('inprocserver32') && valueType !== 'string') {
    addError(file, `${actionPath}.valueType`, 'CLSID 的 InprocServer32 默认值必须使用 string 类型');
  }

  // 记录风险等级提醒：被禁止的 Defender / 分页文件项已在上方报错
  void tweak;
}

function checkServiceAction(file, actionPath, action) {
  if (typeof action.name !== 'string') return;
  const lowName = action.name.toLowerCase();
  const protectedServices = ['windefend', 'wscsvc', 'securityhealthservice', 'mpssvc', 'eventlog', 'rpcss'];
  if (protectedServices.includes(lowName) && action.startup === 'disabled') {
    addError(
      file,
      `${actionPath}.name`,
      `安全护栏：禁止禁用系统关键安全/基础服务 ${action.name}`
    );
  }
}

function checkAppxRemoveAction(file, actionPath, action, tweak, base) {
  const pkg = typeof action.package === 'string' ? action.package.toLowerCase() : '';
  const forbiddenPrefixes = [
    'microsoft.windowsstore',
    'microsoft.vclibs',
    'microsoft.ui.xaml',
    'microsoft.desktopappinstaller',
    'microsoft.storepurchaseapp',
    'microsoft.windows.shell',
    'microsoft.sheellexperiencehost'
  ];
  const isForbidden =
    forbiddenPrefixes.some((prefix) => pkg === prefix || pkg.startsWith(`${prefix}.`)) ||
    pkg.includes('vclibs') ||
    pkg.includes('ui.xaml') ||
    pkg.includes('shellexperiencehost');
  if (isForbidden) {
    addError(
      file,
      `${actionPath}.package`,
      '安全护栏：禁止移除 Microsoft Store、VCLibs、UI.Xaml、App Installer 或 ShellExperienceHost 等关键系统组件'
    );
  }
  if (pkg === 'microsoft.copilot' && (!Number.isInteger(tweak.minBuild) || tweak.minBuild < 26100)) {
    addError(file, `${base}.minBuild`, 'Microsoft.Copilot 是 24H2/25H2 独立 AppX，minBuild 必须 >= 26100');
  }
}

function checkCmdHintAction(file, actionPath, action) {
  const command = typeof action.command === 'string' ? action.command : '';
  const forbiddenPattern =
    /(?:\/resetbase\b|winsxs\b|pagingfiles?\b|disableantispyware|disablerealtimemonitoring|remove-appxpackage[^\r\n]*(?:windowsstore|vclibs|ui\.xaml|shellexperiencehost))/iu;
  if (forbiddenPattern.test(command)) {
    addError(
      file,
      `${actionPath}.command`,
      '安全护栏：命令包含禁止的破坏性操作（/ResetBase、操作 WinSxS/分页文件、关闭 Defender 或移除商店运行库）'
    );
  }
}

function checkPowerSettingAction(file, actionPath, action, tweak, base) {
  if (action.setting === 'hibernate' && (action.value === 'reduced' || action.value === 'off')) {
    if (tweak.riskLevel !== 'moderate') {
      addError(file, `${base}.riskLevel`, '休眠文件精简/关闭规则必须标记为 moderate 风险');
    }
  }
  // schema 已限制 setting 与 value 枚举
  void actionPath;
  void file;
  void action;
}

function runTweakGuardrails(tweaks) {
  const file = 'config/tweaks.json';
  const guard = (condition, message) => {
    if (!condition) addError(file, 'guardrails', message);
  };

  const safeTweaks = tweaks.filter(isPlainObject);
  const allActions = [];
  safeTweaks.forEach((tweak) => {
    if (!Array.isArray(tweak.actions)) return;
    tweak.actions.forEach((action) => {
      if (isPlainObject(action)) allActions.push({ tweak, action });
    });
  });
  const registry = allActions.filter((entry) => entry.action.type === 'registry');
  const services = allActions.filter((entry) => entry.action.type === 'service');
  const appx = allActions.filter((entry) => entry.action.type === 'appx_remove');
  const power = allActions.filter((entry) => entry.action.type === 'power_setting');

  const hasReg = ({ hive, path: expectedPath, pathIncludes, name, value, valueType }) =>
    registry.some(({ action }) => {
      if (hive !== undefined && action.hive !== hive) return false;
      if (expectedPath !== undefined && String(action.path || '').toLowerCase() !== expectedPath.toLowerCase()) return false;
      if (pathIncludes !== undefined && !String(action.path || '').toLowerCase().includes(pathIncludes.toLowerCase())) return false;
      if (name !== undefined && action.name !== name) return false;
      if (value !== undefined && action.value !== value) return false;
      if (valueType !== undefined && action.valueType !== valueType) return false;
      return true;
    });

  const hasService = (name) =>
    services.some(
      ({ action }) =>
        typeof action.name === 'string' &&
        action.name.toLowerCase() === name.toLowerCase() &&
        action.startup === 'disabled'
    );

  // 1) 六种动作类型都用到了，确保 Schema 与实际数据保持一致
  for (const actionType of ['registry', 'service', 'appx_remove', 'power_setting', 'cmd_hint', 'guide_url']) {
    guard(
      allActions.some(({ action }) => action.type === actionType),
      `actions 中至少需要使用一次 "${actionType}" 类型`
    );
  }

  // 2) 每个分类至少有一条规则
  const usedCategories = new Set(safeTweaks.map((tweak) => tweak.category));
  for (const category of EXPECTED_CATEGORIES) {
    guard(usedCategories.has(category), `分类 "${category}" 下至少需要有一条规则`);
  }
  guard(safeTweaks.length >= 35, '至少需要 35 条真实 Windows 11 优化规则');

  // 3) Recall：精确键名 + minBuild 26100 + Copilot+ PC 说明
  guard(
    hasReg({
      hive: 'HKLM',
      path: 'SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsAI',
      name: 'AllowRecallEnablement',
      value: 0
    }),
    '缺少 Recall 策略 AllowRecallEnablement=0（HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsAI）'
  );
  guard(
    hasReg({
      hive: 'HKLM',
      path: 'SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsAI',
      name: 'DisableAIDataAnalysis',
      value: 1
    }),
    '缺少 Recall 策略 DisableAIDataAnalysis=1（HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsAI）'
  );
  const recallEntry = registry.find(({ action }) => action.name === 'AllowRecallEnablement');
  guard(Boolean(recallEntry && recallEntry.tweak.minBuild >= 26100), 'Recall 规则必须设置 minBuild >= 26100');
  guard(
    Boolean(recallEntry && /Copilot\+/iu.test(String(recallEntry.tweak.note || ''))),
    'Recall 规则 note 必须说明仅 Copilot+ PC 有实际作用'
  );

  // 4) Widgets：Dsh 策略；绝不直接写 TaskbarDa
  guard(
    hasReg({
      hive: 'HKLM',
      path: 'SOFTWARE\\Policies\\Microsoft\\Dsh',
      name: 'AllowNewsAndInterests',
      value: 0
    }),
    '缺少小组件策略 AllowNewsAndInterests=0（HKLM\\SOFTWARE\\Policies\\Microsoft\\Dsh）'
  );
  guard(
    !hasReg({ name: 'TaskbarDa' }),
    '安全护栏：不要用 TaskbarDa 关闭小组件，24H2/25H2 会被 UCPD.sys 拦截，请使用 Dsh 策略'
  );

  // 5) Copilot：旧策略（22H2/23H2）与 24H2+ 独立 AppX 分开处理
  guard(
    hasReg({
      hive: 'HKCU',
      path: 'Software\\Policies\\Microsoft\\Windows\\WindowsCopilot',
      name: 'TurnOffWindowsCopilot',
      value: 1
    }) &&
      hasReg({
        hive: 'HKCU',
        path: 'Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced',
        name: 'ShowCopilotButton',
        value: 0
      }),
    '缺少旧版 Copilot 策略 TurnOffWindowsCopilot=1 / ShowCopilotButton=0'
  );
  const legacyCopilotEntry = registry.find(({ action }) => action.name === 'TurnOffWindowsCopilot');
  guard(
    Boolean(
      legacyCopilotEntry &&
        legacyCopilotEntry.tweak.maxBuild === 22631 &&
        legacyCopilotEntry.tweak.minBuild === 22621
    ),
    '旧版 Copilot 策略必须限定在 22H2/23H2（minBuild=22621，maxBuild=22631）'
  );
  const copilotAppx = appx.find(({ action }) => action.package === 'Microsoft.Copilot');
  guard(Boolean(copilotAppx), '缺少 24H2/25H2 独立版 Copilot 的 AppX 移除规则（Microsoft.Copilot）');
  guard(
    Boolean(copilotAppx && copilotAppx.tweak.minBuild >= 26100),
    'Microsoft.Copilot AppX 移除规则必须设置 minBuild >= 26100'
  );

  // 6) 经典右键菜单 + KB5132061 说明
  const classicMenuEntry = registry.find(
    ({ action }) =>
      typeof action.path === 'string' &&
      action.path.toLowerCase().includes('{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\\inprocserver32')
  );
  guard(Boolean(classicMenuEntry), '缺少经典右键菜单 CLSID {86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\\InprocServer32 规则');
  guard(
    Boolean(classicMenuEntry && String(classicMenuEntry.tweak.note || '').includes('KB5132061')),
    '经典右键菜单规则 note 必须包含 KB5132061 渲染引擎更新的兼容性说明'
  );

  // 7) Gallery 与 Explorer Home 使用不同的 CLSID；禁止 SettingsPageVisibility
  const galleryEntry = registry.find(
    ({ action }) =>
      typeof action.path === 'string' &&
      action.path.toLowerCase().includes('{e88865ea-0e1c-4e20-9aa6-edcd0212c87c}\\inprocserver32')
  );
  guard(
    Boolean(galleryEntry && galleryEntry.tweak.minBuild >= 22631),
    'Gallery 规则必须使用 CLSID {e88865ea-0e1c-4e20-9aa6-edcd0212c87c} 且 minBuild >= 22631'
  );
  guard(
    hasReg({ pathIncludes: '{f874310e-b6b7-47dc-bc84-b9e6b38f5903}\\inprocserver32' }),
    '缺少 Explorer Home CLSID {f874310e-b6b7-47dc-bc84-b9e6b38f5903} 规则'
  );
  guard(
    !registry.some(({ action }) =>
      `${String(action.name || '')} ${String(action.path || '')}`.toLowerCase().includes('settingspagevisibility')
    ),
    '禁止使用 SettingsPageVisibility 隐藏主文件夹，应使用 Explorer Home 的 CLSID'
  );

  // 8) 开始菜单
  const irisEntry = registry.find(({ action }) => action.name === 'Start_IrisRecommendations' && action.value === 0);
  const accountEntry = registry.find(({ action }) => action.name === 'Start_AccountNotifications' && action.value === 0);
  guard(Boolean(irisEntry && irisEntry.tweak.minBuild >= 26100), '开始菜单 Start_IrisRecommendations=0 必须设置 minBuild >= 26100');
  guard(Boolean(accountEntry && accountEntry.tweak.minBuild >= 26100), '开始菜单 Start_AccountNotifications=0 必须设置 minBuild >= 26100');
  guard(hasReg({ name: 'Start_TrackDocs', value: 0 }), '缺少 Start_TrackDocs=0');

  // 9) 任务栏
  const endTaskEntry = registry.find(({ action }) => action.name === 'TaskbarEndTask' && action.value === 1);
  const glomEntry = registry.find(({ action }) => action.name === 'TaskbarGlomLevel' && action.value === 2);
  guard(Boolean(endTaskEntry && endTaskEntry.tweak.minBuild >= 22621), 'TaskbarEndTask=1 必须设置 minBuild >= 22621');
  guard(Boolean(glomEntry && glomEntry.tweak.minBuild >= 22621), 'TaskbarGlomLevel=2 必须设置 minBuild >= 22621');
  guard(hasReg({ name: 'TaskbarAl' }), '缺少 TaskbarAl 任务栏对齐规则');
  guard(hasReg({ name: 'SearchboxTaskbarMode' }), '缺少 SearchboxTaskbarMode 搜索框规则');
  guard(hasReg({ name: 'ShowTaskViewButton' }), '缺少 ShowTaskViewButton 任务视图按钮规则');

  // 10) 隐私 / 广告
  guard(
    hasReg({
      hive: 'HKLM',
      path: 'SOFTWARE\\Policies\\Microsoft\\Windows\\CloudContent',
      name: 'DisableWindowsConsumerFeatures',
      value: 1
    }),
    '缺少 DisableWindowsConsumerFeatures=1（CloudContent 策略）'
  );
  guard(
    registry.some(
      ({ action }) =>
        String(action.path || '').toLowerCase() === 'software\\microsoft\\windows\\currentversion\\contentdeliverymanager'
    ),
    '缺少 ContentDeliveryManager 推荐内容规则'
  );
  guard(hasReg({ name: 'ShowSyncProviderNotifications', value: 0 }), '缺少 ShowSyncProviderNotifications=0');
  guard(hasReg({ name: 'DisableSearchBoxSuggestions', value: 1 }), '缺少 DisableSearchBoxSuggestions=1');
  guard(
    hasReg({
      hive: 'HKLM',
      path: 'SOFTWARE\\Policies\\Microsoft\\Windows\\DataCollection',
      name: 'AllowTelemetry',
      value: 0
    }),
    '缺少 AllowTelemetry=0（DataCollection 策略）'
  );
  guard(hasReg({ pathIncludes: 'AdvertisingInfo' }), '缺少 AdvertisingInfo 广告 ID 规则');
  guard(hasReg({ name: 'TailoredExperiencesWithDiagnosticDataEnabled', value: 0 }), '缺少 TailoredExperiencesWithDiagnosticDataEnabled=0');
  guard(
    hasReg({
      hive: 'HKLM',
      path: 'SOFTWARE\\Policies\\Microsoft\\Windows\\System',
      name: 'EnableActivityFeed',
      value: 0
    }),
    '缺少 EnableActivityFeed=0（Policies\\...\\System）'
  );
  guard(hasReg({ name: 'NumberOfSIUFInPeriod', value: 0 }), '缺少 NumberOfSIUFInPeriod=0');
  guard(
    hasReg({ hive: 'HKLM', path: 'SOFTWARE\\Policies\\Microsoft\\Edge', name: 'StartupBoostEnabled', value: 0 }) &&
      hasReg({ hive: 'HKLM', path: 'SOFTWARE\\Policies\\Microsoft\\Edge', name: 'BackgroundModeEnabled', value: 0 }),
    '缺少 Edge 策略 StartupBoostEnabled=0 与 BackgroundModeEnabled=0'
  );
  guard(
    hasReg({
      hive: 'HKLM',
      path: 'SOFTWARE\\Policies\\Google\\Chrome',
      name: 'BackgroundModeEnabled',
      value: 0
    }),
    '缺少 Chrome 策略 BackgroundModeEnabled=0'
  );

  // 11) 资源管理器、输入、网络、服务
  guard(hasReg({ name: 'HideFileExt', value: 0 }), '缺少 HideFileExt=0');
  guard(hasReg({ name: 'LaunchTo', value: 1 }), '缺少 LaunchTo=1');
  guard(
    hasReg({
      hive: 'HKLM',
      path: 'SYSTEM\\CurrentControlSet\\Control\\FileSystem',
      name: 'LongPathsEnabled',
      value: 1
    }),
    '缺少 LongPathsEnabled=1'
  );
  guard(hasReg({ pathIncludes: 'StickyKeys', name: 'Flags', value: '506', valueType: 'string' }), '缺少 StickyKeys Flags="506"（字符串）');
  guard(hasReg({ name: 'MenuShowDelay', value: '50', valueType: 'string' }), '缺少 MenuShowDelay="50"（字符串）');
  guard(hasReg({ name: 'MultiTaskingViewAltTabFilter', value: 0 }), '缺少 MultiTaskingViewAltTabFilter=0');
  guard(
    hasReg({
      hive: 'HKLM',
      path: 'SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate\\AU',
      name: 'NoAutoRebootWithLoggedOnUsers',
      value: 1
    }),
    '缺少 NoAutoRebootWithLoggedOnUsers=1'
  );
  guard(
    hasReg({
      hive: 'HKLM',
      path: 'SOFTWARE\\Policies\\Microsoft\\Windows\\DeliveryOptimization',
      name: 'DODownloadMode',
      value: 1
    }),
    '缺少 DODownloadMode=1'
  );
  guard(hasReg({ name: 'EnableClipboardHistory', value: 1 }), '缺少 EnableClipboardHistory=1');

  for (const serviceName of [
    'DiagTrack',
    'dmwappushservice',
    'RemoteRegistry',
    'Fax',
    'RetailDemo',
    'WalletService',
    'MapsBroker',
    'SysMain'
  ]) {
    guard(hasService(serviceName), `缺少禁用服务规则：${serviceName}`);
  }

  const sysmainEntry = services.find(
    ({ action }) => typeof action.name === 'string' && action.name.toLowerCase() === 'sysmain'
  );
  guard(Boolean(sysmainEntry && sysmainEntry.tweak.riskLevel === 'moderate'), 'SysMain 规则风险等级必须为 moderate');
  guard(
    Boolean(
      sysmainEntry &&
        /机械硬盘|HDD/iu.test(`${String(sysmainEntry.tweak.summary || '')} ${String(sysmainEntry.tweak.detail || '')} ${String(sysmainEntry.tweak.note || '')}`)
    ),
    'SysMain 规则必须提示机械硬盘（HDD）用户保留'
  );

  guard(
    power.some(({ action }) => action.setting === 'hibernate' && action.value === 'reduced'),
    '缺少精简休眠文件规则（power_setting hibernate=reduced）'
  );
  guard(
    power.some(({ action }) => action.setting === 'hibernate' && action.value === 'off'),
    '缺少关闭休眠规则（power_setting hibernate=off）'
  );
  for (const entry of power) {
    if (entry.action.setting === 'hibernate' && (entry.action.value === 'reduced' || entry.action.value === 'off')) {
      guard(entry.tweak.riskLevel === 'moderate', '休眠文件精简/关闭规则必须标记为 moderate 风险');
    }
  }
}

// ---------------------------------------------------------------------------
// 业务语义校验：apps
// ---------------------------------------------------------------------------

function validateApps(data) {
  const file = 'config/apps.json';
  if (!isPlainObject(data)) return;

  const tiers = Array.isArray(data.tiers) ? data.tiers : [];
  const tierIds = [];
  tiers.forEach((tier, index) => {
    if (!isPlainObject(tier) || typeof tier.id !== 'string') return;
    if (tierIds.includes(tier.id)) {
      addError(file, `tiers[${index}].id`, `重复的分层 ID "${tier.id}"`);
    } else {
      tierIds.push(tier.id);
    }
  });
  for (const expected of EXPECTED_TIERS) {
    if (!tierIds.includes(expected)) addError(file, 'tiers', `缺少必需分层 "${expected}"`);
  }

  const apps = Array.isArray(data.apps) ? data.apps : [];
  if (apps.length < 25) addError(file, 'apps', `应用目录至少需要 25 个应用（当前 ${apps.length} 个）`);

  const seenIds = new Map();
  const seenWingetIds = new Map();
  const seenNames = new Map();
  const bannedPattern = /(modernflyouts|dropit|huorong|火绒)/iu;

  apps.forEach((app, index) => {
    if (!isPlainObject(app)) return;
    const base = `apps[${index}]`;

    if (typeof app.id === 'string') {
      if (seenIds.has(app.id)) {
        addError(file, `${base}.id`, `重复的应用 ID "${app.id}"（首次出现在 apps[${seenIds.get(app.id)}]）`);
      } else {
        seenIds.set(app.id, index);
      }
    }

    if (typeof app.name === 'string') {
      const key = app.name.trim().toLowerCase();
      if (seenNames.has(key)) {
        addError(file, `${base}.name`, `重复的应用名称 "${app.name}"（首次出现在 apps[${seenNames.get(key)}]）`);
      } else {
        seenNames.set(key, index);
      }
    }

    if (typeof app.wingetId === 'string') {
      const key = app.wingetId.toLowerCase();
      if (seenWingetIds.has(key)) {
        addError(
          file,
          `${base}.wingetId`,
          `重复的 wingetId "${app.wingetId}"（首次出现在 apps[${seenWingetIds.get(key)}]）`
        );
      } else {
        seenWingetIds.set(key, index);
      }
    }

    if (!app.wingetId && !app.url) {
      addError(file, base, '每个应用必须至少提供 wingetId 或 url 之一');
    }
    if (app.tier && !EXPECTED_TIERS.includes(app.tier)) {
      addError(file, `${base}.tier`, `未知的应用分层 "${app.tier}"`);
    }

    for (const field of ['id', 'name', 'wingetId']) {
      const fieldValue = app[field];
      if (typeof fieldValue === 'string' && bannedPattern.test(fieldValue)) {
        addError(
          file,
          `${base}.${field}`,
          `禁止收录 ModernFlyouts、DropIt 或第三方火绒改版等条目（当前值：${fieldValue}）`
        );
      }
    }
  });

  for (const tier of EXPECTED_TIERS) {
    if (!apps.some((app) => isPlainObject(app) && app.tier === tier)) {
      addError(file, 'apps', `分层 "${tier}" 至少需要收录一个应用`);
    }
  }
}

// ---------------------------------------------------------------------------
// 业务语义校验：presets
// ---------------------------------------------------------------------------

function validatePresets(data, configData) {
  const file = 'config/presets.json';
  if (!isPlainObject(data)) return;

  const tweaks = Array.isArray(configData.tweaks?.tweaks) ? configData.tweaks.tweaks : [];
  const apps = Array.isArray(configData.apps?.apps) ? configData.apps.apps : [];
  const tweakIds = new Set(tweaks.filter(isPlainObject).map((tweak) => tweak.id).filter((id) => typeof id === 'string'));
  const appIds = new Set(apps.filter(isPlainObject).map((app) => app.id).filter((id) => typeof id === 'string'));

  const optimizationPresets = Array.isArray(data.optimizationPresets) ? data.optimizationPresets : [];
  const desktopStyles = Array.isArray(data.desktopStyles) ? data.desktopStyles : [];

  if (optimizationPresets.length !== EXPECTED_OPTIMIZATION_PRESETS.length) {
    addError(
      file,
      'optimizationPresets',
      `必须恰好包含 ${EXPECTED_OPTIMIZATION_PRESETS.length} 个优化预设`
    );
  }
  if (desktopStyles.length !== EXPECTED_DESKTOP_STYLES.length) {
    addError(file, 'desktopStyles', `必须恰好包含 ${EXPECTED_DESKTOP_STYLES.length} 个桌面风格预设`);
  }

  const seenOptimizationIds = new Map();
  optimizationPresets.forEach((preset, index) => {
    if (!isPlainObject(preset)) return;
    const base = `optimizationPresets[${index}]`;

    if (typeof preset.id === 'string') {
      if (seenOptimizationIds.has(preset.id)) {
        addError(file, `${base}.id`, `重复的优化预设 ID "${preset.id}"`);
      } else {
        seenOptimizationIds.set(preset.id, index);
      }
    }

    if (!Array.isArray(preset.tweakIds)) return;
    const localSeen = new Map();
    preset.tweakIds.forEach((tweakId, tweakIndex) => {
      const refPath = `${base}.tweakIds[${tweakIndex}]`;
      if (typeof tweakId !== 'string') return;
      if (localSeen.has(tweakId)) {
        addError(file, refPath, `预设内重复引用规则 ID "${tweakId}"`);
      } else {
        localSeen.set(tweakId, tweakIndex);
      }
      if (tweakIds.size > 0 && !tweakIds.has(tweakId)) {
        addError(file, refPath, `引用了 config/tweaks.json 中不存在的规则 ID "${tweakId}"`);
      }
    });
  });
  for (const expected of EXPECTED_OPTIMIZATION_PRESETS) {
    if (!seenOptimizationIds.has(expected)) {
      addError(file, 'optimizationPresets', `缺少必需的优化预设 "${expected}"`);
    }
  }

  const seenStyleIds = new Map();
  desktopStyles.forEach((style, index) => {
    if (!isPlainObject(style)) return;
    const base = `desktopStyles[${index}]`;

    if (typeof style.id === 'string') {
      if (seenStyleIds.has(style.id)) {
        addError(file, `${base}.id`, `重复的桌面风格 ID "${style.id}"`);
      } else {
        seenStyleIds.set(style.id, index);
      }
    }

    if (!Array.isArray(style.recommendedApps)) return;
    const localSeen = new Map();
    style.recommendedApps.forEach((appId, appIndex) => {
      const refPath = `${base}.recommendedApps[${appIndex}]`;
      if (typeof appId !== 'string') return;
      if (localSeen.has(appId)) {
        addError(file, refPath, `桌面风格内重复推荐应用 "${appId}"`);
      } else {
        localSeen.set(appId, appIndex);
      }
      if (appIds.size > 0 && !appIds.has(appId)) {
        addError(file, refPath, `引用了 config/apps.json 中不存在的应用 ID "${appId}"`);
      }
    });
  });
  for (const expected of EXPECTED_DESKTOP_STYLES) {
    if (!seenStyleIds.has(expected)) {
      addError(file, 'desktopStyles', `缺少必需的桌面风格预设 "${expected}"`);
    }
  }
}

// ---------------------------------------------------------------------------
// 业务语义校验：myths
// ---------------------------------------------------------------------------

function validateMyths(data) {
  const file = 'config/myths.json';
  if (!isPlainObject(data)) return;

  const myths = Array.isArray(data.myths) ? data.myths : [];
  if (myths.length < 8) {
    addError(file, 'myths', `至少需要 8 条避坑说明（当前 ${myths.length} 条）`);
  }

  const seenIds = new Map();
  myths.forEach((myth, index) => {
    if (!isPlainObject(myth) || typeof myth.id !== 'string') return;
    if (seenIds.has(myth.id)) {
      addError(file, `myths[${index}].id`, `重复的避坑 ID "${myth.id}"（首次出现在 myths[${seenIds.get(myth.id)}]）`);
    } else {
      seenIds.set(myth.id, index);
    }
  });

  for (const expected of EXPECTED_MYTHS) {
    if (!seenIds.has(expected)) {
      addError(file, 'myths', `缺少必需的避坑主题 "${expected}"`);
    }
  }
}

// ---------------------------------------------------------------------------
// 主流程
// ---------------------------------------------------------------------------

function summarizeConfig(name, data) {
  if (!isPlainObject(data)) return '无法统计';
  if (name === 'tweaks') {
    const tweaks = Array.isArray(data.tweaks) ? data.tweaks.length : 0;
    const categories = Array.isArray(data.categories) ? data.categories.length : 0;
    const builds = Array.isArray(data.os?.supportedBuilds) ? data.os.supportedBuilds.length : 0;
    return `${tweaks} 条规则 / ${categories} 个分类 / ${builds} 个 Windows 11 版本`;
  }
  if (name === 'apps') {
    const apps = Array.isArray(data.apps) ? data.apps.length : 0;
    const tiers = Array.isArray(data.tiers) ? data.tiers.length : 0;
    return `${apps} 个应用 / ${tiers} 个分层`;
  }
  if (name === 'presets') {
    const optimization = Array.isArray(data.optimizationPresets) ? data.optimizationPresets.length : 0;
    const styles = Array.isArray(data.desktopStyles) ? data.desktopStyles.length : 0;
    return `${optimization} 个优化预设 / ${styles} 个桌面风格预设`;
  }
  if (name === 'myths') {
    const myths = Array.isArray(data.myths) ? data.myths.length : 0;
    return `${myths} 条避坑说明`;
  }
  return '已解析';
}

function main() {
  console.log('WinKit 配置校验器');
  console.log(
    `Node.js ${process.version} · Windows 11 (21H2 22000 / 22H2 22621 / 23H2 22631 / 24H2 26100 / 25H2 26200)`
  );
  console.log('');

  // 1. 加载并检查 Schemas
  const schemaData = {};
  for (const name of CONFIG_NAMES) {
    const file = `schemas/${name}.schema.json`;
    const schema = loadJson(file);
    schemaData[name] = schema;
    if (schema !== null) validateSchemaDocument(file, schema);
  }

  // 2. 加载配置并做 JSON Schema 校验
  const configData = {};
  for (const name of CONFIG_NAMES) {
    const file = `config/${name}.json`;
    const data = loadJson(file);
    configData[name] = data;
    if (data === null) continue;

    const schema = schemaData[name];
    if (schema !== null) {
      const localErrors = [];
      validateNode(data, schema, schema, '', localErrors);
      for (const entry of localErrors) {
        addError(file, entry.path, entry.message);
      }
    } else {
      addError(file, '(schema)', '对应的 Schema 未能成功加载，无法执行结构校验');
    }
  }

  // 3. 业务语义、唯一性、交叉引用与安全护栏
  validateTweaks(configData.tweaks);
  validateApps(configData.apps);
  validatePresets(configData.presets, configData);
  validateMyths(configData.myths);

  // 4. 输出逐文件结果
  for (const name of CONFIG_NAMES) {
    const file = `config/${name}.json`;
    const fileErrors = errorsByFile.get(file) || [];
    if (fileErrors.length === 0) {
      console.log(`[OK]   ${file} — ${summarizeConfig(name, configData[name])}`);
    } else {
      console.log(`[FAIL] ${file} — ${fileErrors.length} 个问题`);
      for (const entry of fileErrors) {
        console.log(`       - ${entry.path}: ${entry.message}`);
      }
    }
  }

  for (const name of CONFIG_NAMES) {
    const file = `schemas/${name}.schema.json`;
    const fileErrors = errorsByFile.get(file) || [];
    if (fileErrors.length === 0) {
      console.log(`[OK]   ${file} — JSON Schema draft 2020-12`);
    } else {
      console.log(`[FAIL] ${file} — ${fileErrors.length} 个问题`);
      for (const entry of fileErrors) {
        console.log(`       - ${entry.path}: ${entry.message}`);
      }
    }
  }

  console.log('');
  if (errorCount === 0) {
    console.log(
      `校验结果: ${CONFIG_NAMES.length} 个配置文件、${CONFIG_NAMES.length} 个 Schema，0 个错误，${warningCount} 个警告`
    );
    console.log('[PASS] 全部校验通过');
  } else {
    console.log(
      `校验结果: ${CONFIG_NAMES.length} 个配置文件、${CONFIG_NAMES.length} 个 Schema，${errorCount} 个错误，${warningCount} 个警告`
    );
    console.log('[FAIL] 校验未通过，请修复以上问题后重新运行：node scripts/validate-config.mjs');
    process.exitCode = 1;
  }
}

main();
