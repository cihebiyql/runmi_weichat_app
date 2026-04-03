const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const templatePath = path.join(__dirname, '../pages/midyear-hub/midyear-hub.wxml');
const stylePath = path.join(__dirname, '../pages/midyear-hub/midyear-hub.wxss');

function readFile(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

test('midyear hub template renders the hero, primary entry, and secondary entry list', () => {
  const template = readFile(templatePath);

  assert.ok(template.includes('class="midyear-hub-page"'));
  assert.ok(template.includes('LIU RUN MIDYEAR COURSE'));
  assert.ok(template.includes('{{title}}'));
  assert.ok(template.includes('{{subtitle}}'));
  assert.ok(template.includes('bindtap="onTapPrimaryEntry"'));
  assert.ok(template.includes('wx:for="{{secondaryEntries}}"'));
  assert.ok(template.includes('bindtap="onTapSecondaryEntry"'));
  assert.ok(template.includes('data-url="{{item.url}}"'));
  assert.ok(template.includes('class="hub-hero"'));
  assert.match(
    template,
    /<view\b[^>]*class="hub-primary-card"[^>]*bindtap="onTapPrimaryEntry"[^>]*>/s
  );
  assert.ok(template.includes('class="hub-secondary-grid"'));
});

test('midyear hub template uses the expected content classes', () => {
  const template = readFile(templatePath);

  for (const className of [
    'hub-eyebrow',
    'hub-title',
    'hub-subtitle',
    'hub-step',
    'hub-card-title',
    'hub-card-desc',
    'hub-card-cta',
    'hub-secondary-card'
  ]) {
    assert.ok(template.includes(className), `${className} should be present`);
  }
});

test('midyear hub stylesheet defines the page layout and card treatment', () => {
  const style = readFile(stylePath);

  assert.match(style, /\.midyear-hub-page\s*\{[^}]*min-height:\s*100vh;/s);

  for (const selector of [
    '.hub-hero',
    '.hub-primary-card',
    '.hub-secondary-card',
    '.hub-secondary-grid',
    '.hub-card-hover',
    '.hub-card-title',
    '.hub-card-desc',
    '.hub-card-cta'
  ]) {
    assert.match(style, new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{[^}]+\\}`, 's'));
  }
});
