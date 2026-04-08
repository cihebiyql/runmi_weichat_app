const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const componentModulePath = require.resolve('../custom-tab-bar/index');
const stylePath = path.join(__dirname, '../custom-tab-bar/index.wxss');

function createComponentInstance() {
  let componentOptions;
  let loadError;

  delete require.cache[componentModulePath];
  global.Component = (options) => {
    componentOptions = options;
  };

  try {
    require('../custom-tab-bar/index');
  } catch (error) {
    loadError = error;
  }

  delete global.Component;
  delete require.cache[componentModulePath];

  assert.ifError(loadError);
  assert.ok(componentOptions);

  const instance = {
    data: JSON.parse(JSON.stringify(componentOptions.data || {})),
    methods: componentOptions.methods || {},
    setData(patch) {
      Object.assign(this.data, patch);
    }
  };

  Object.keys(instance.methods).forEach((key) => {
    instance[key] = instance.methods[key];
  });

  return instance;
}

test('custom tab bar shows midyear first when homeTab is midyear', async () => {
  global.getApp = () => ({
    loadAppConfig() {
      return Promise.resolve({ homeTab: 'midyear' });
    }
  });

  try {
    const component = createComponentInstance();
    await component.refreshFromConfig.call(component);

    assert.deepEqual(component.data.list, [
      {
        pagePath: '/pages/home/home',
        text: '年中大课',
        type: 'tab'
      },
      {
        pagePath: '/pages/timeline/timeline',
        text: '刘润朋友圈',
        type: 'tab'
      }
    ]);
  } finally {
    delete global.getApp;
  }
});

test('custom tab bar shows timeline first when homeTab is timeline', async () => {
  global.getApp = () => ({
    loadAppConfig() {
      return Promise.resolve({ homeTab: 'timeline' });
    }
  });

  try {
    const component = createComponentInstance();
    await component.refreshFromConfig.call(component);

    assert.deepEqual(component.data.list, [
      {
        pagePath: '/pages/timeline/timeline',
        text: '刘润朋友圈',
        type: 'tab'
      },
      {
        pagePath: '/pages/home/home',
        text: '年中大课',
        type: 'tab'
      }
    ]);
  } finally {
    delete global.getApp;
  }
});

test('custom tab bar styles keep the bar visible and fixed at the bottom', () => {
  const style = fs.readFileSync(stylePath, 'utf8');

  assert.equal(style.includes('display: none'), false);
  assert.match(style, /\.custom-tabbar\s*\{[^}]*position:\s*fixed;/s);
  assert.match(style, /\.custom-tabbar\s*\{[^}]*display:\s*flex;/s);
  assert.match(style, /\.custom-tabbar\s*\{[^}]*bottom:\s*0;/s);
  assert.match(
    style,
    /\.custom-tabbar\s*\{[^}]*background:\s*rgba\(248,\s*250,\s*252,\s*0\.94\);/s
  );
  assert.match(
    style,
    /\.tab-text\s*\{[^}]*color:\s*#64748b;/s
  );
  assert.match(
    style,
    /\.tab-item\s*\{[^}]*min-height:\s*112rpx;/s
  );
  assert.match(
    style,
    /\.tab-text\s*\{[^}]*font-size:\s*34rpx;/s
  );
  assert.match(
    style,
    /\.custom-tabbar\s*\{[^}]*padding:\s*18rpx\s+20rpx\s+calc\(18rpx \+ env\(safe-area-inset-bottom\)\);/s
  );
  assert.match(
    style,
    /\.tab-item-active\s*\{[^}]*background:\s*rgba\(255,\s*255,\s*255,\s*0\.96\);/s
  );
  assert.match(
    style,
    /\.tab-item-active\s+\.tab-text\s*\{[^}]*color:\s*#0f172a;/s
  );
});
