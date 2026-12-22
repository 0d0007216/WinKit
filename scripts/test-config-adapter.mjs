import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function loadJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(rootDir, relPath), 'utf8'));
}

test('config/*.json files contain expected WinKit v0.1.0 counts', () => {
  const tweaks = loadJson('config/tweaks.json');
  const apps = loadJson('config/apps.json');
  const presets = loadJson('config/presets.json');
  const myths = loadJson('config/myths.json');

  assert.equal(tweaks.tweaks.length, 54, 'expected 54 tweaks');
  assert.equal(apps.apps.length, 30, 'expected 30 curated apps');
  assert.equal(presets.optimizationPresets.length, 3, 'expected 3 optimization presets');
  assert.equal(presets.desktopStyles.length, 7, 'expected 7 desktop style presets');
  assert.equal(myths.myths.length, 10, 'expected 10 myths');
});

test('all preset tweakIds exist in config/tweaks.json', () => {
  const tweaks = loadJson('config/tweaks.json');
  const presets = loadJson('config/presets.json');
  const validIds = new Set(tweaks.tweaks.map((item) => item.id));

  for (const preset of presets.optimizationPresets) {
    assert.ok(preset.tweakIds.length > 0, `preset ${preset.id} should not be empty`);
    for (const id of preset.tweakIds) {
      assert.ok(validIds.has(id), `preset ${preset.id} references unknown tweakId: ${id}`);
    }
  }
});

test('all apps with wingetId use strict safe characters accepted by Rust backend', () => {
  const apps = loadJson('config/apps.json');
  const safePattern = /^[A-Za-z0-9._-]+$/;

  for (const app of apps.apps) {
    if (app.wingetId) {
      assert.match(
        app.wingetId,
        safePattern,
        `app ${app.id} has unsafe wingetId: ${app.wingetId}`,
      );
    }
  }
});

test('all executable registry/service actions map cleanly to Rust TweakPlan schema', () => {
  const tweaks = loadJson('config/tweaks.json');
  const validHives = new Set(['HKCU', 'HKLM', 'HKCR']);
  const validRegTypes = new Set(['dword', 'string', 'expand_string']);
  const validStartup = new Set(['auto', 'automatic', 'manual', 'demand', 'disabled']);

  let registryCount = 0;
  let serviceCount = 0;

  for (const tweak of tweaks.tweaks) {
    for (const action of tweak.actions ?? []) {
      if (action.type === 'registry') {
        registryCount += 1;
        assert.ok(validHives.has(action.hive), `${tweak.id} invalid hive: ${action.hive}`);
        assert.ok(
          validRegTypes.has(String(action.valueType).toLowerCase()),
          `${tweak.id} invalid valueType: ${action.valueType}`,
        );
        assert.ok(typeof action.path === 'string' && action.path.length > 0);
        assert.ok(typeof action.name === 'string', `${tweak.id} registry value name must be string`);
      } else if (action.type === 'service') {
        serviceCount += 1;
        assert.ok(typeof action.name === 'string' && action.name.length > 0);
        assert.ok(
          validStartup.has(String(action.startup).toLowerCase()),
          `${tweak.id} invalid startup: ${action.startup}`,
        );
      }
    }
  }

  assert.ok(registryCount > 30, 'expected registry actions in tweaks.json');
  assert.ok(serviceCount > 0, 'expected service actions in tweaks.json');
});

test('tauri.conf.json bundle declares existing .ico and .png icons', () => {
  const conf = loadJson('src-tauri/tauri.conf.json');
  assert.ok(Array.isArray(conf.bundle?.icon), 'bundle.icon must be an array');
  assert.ok(
    conf.bundle.icon.some((icon) => icon.endsWith('.ico')),
    'bundle.icon must include a .ico icon for Windows MSI/NSIS bundling',
  );
  for (const icon of conf.bundle.icon) {
    const iconPath = path.join(rootDir, 'src-tauri', icon);
    assert.ok(fs.existsSync(iconPath), `missing icon file: ${iconPath}`);
  }
});

test('license metadata follows MITNC-1.0 convention', () => {
  const pkg = loadJson('package.json');
  assert.equal(pkg.license, 'SEE LICENSE IN LICENSE');
  assert.ok(fs.existsSync(path.join(rootDir, 'LICENSE')), 'LICENSE file must exist');
  const cargoToml = fs.readFileSync(path.join(rootDir, 'src-tauri/Cargo.toml'), 'utf8');
  assert.match(cargoToml, /license-file\s*=\s*"\.\.\/LICENSE"/);
});
