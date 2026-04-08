const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const childProcess = require('node:child_process');

const projectConfigPath = path.join(__dirname, '../project.config.json');
const rootProjectConfigPath = path.join(__dirname, '../../project.config.json');
const repoRoot = path.join(__dirname, '../..');
const imageBudgetTargets = [
  'assets/faq/faq-image-3.png',
  'assets/faq/faq-image-5.png',
  'packagePoster/assets/posters/midyear-poster.jpg'
];
const IMAGE_BUDGET_BYTES = 200 * 1024;

test('project config excludes local test and editor artifacts from upload packaging', () => {
  const projectConfig = JSON.parse(fs.readFileSync(projectConfigPath, 'utf8'));
  const ignoreRules = (projectConfig.packOptions && projectConfig.packOptions.ignore) || [];
  const rootProjectConfig = JSON.parse(fs.readFileSync(rootProjectConfigPath, 'utf8'));
  const rootIgnoreRules = (rootProjectConfig.packOptions && rootProjectConfig.packOptions.ignore) || [];

  assert.ok(
    ignoreRules.some((rule) => rule && rule.type === 'folder' && rule.value === 'tests'),
    'packOptions.ignore should exclude the miniprogram tests folder'
  );
  assert.ok(
    ignoreRules.some((rule) => rule && rule.type === 'file' && rule.value === '.DS_Store'),
    'packOptions.ignore should exclude stray .DS_Store files'
  );
  assert.ok(
    rootIgnoreRules.some((rule) => rule && rule.type === 'folder' && rule.value === 'miniprogram/tests'),
    'root packOptions.ignore should exclude the miniprogram tests folder'
  );
  assert.ok(
    rootIgnoreRules.some((rule) => rule && rule.type === 'file' && rule.value === '.DS_Store'),
    'root packOptions.ignore should exclude stray .DS_Store files'
  );
});

test('shipped static images stay under the 200KB advisory budget', () => {
  imageBudgetTargets.forEach((relativePath) => {
    const absolutePath = path.join(__dirname, '..', relativePath);
    const { size } = fs.statSync(absolutePath);

    assert.ok(
      size <= IMAGE_BUDGET_BYTES,
      `${relativePath} exceeds 200KB advisory budget with ${(size / 1024).toFixed(1)}KB`
    );
  });
});

test('git tree excludes tmp cloudbase build artifacts', () => {
  const tracked = childProcess
    .execFileSync('git', ['-C', repoRoot, 'ls-files', 'tmp_cloudbase_build'], { encoding: 'utf8' })
    .trim();

  assert.equal(
    tracked,
    '',
    `tmp_cloudbase_build should not be tracked, but found entries:\n${tracked}`
  );
});
