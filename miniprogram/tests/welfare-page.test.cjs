const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const conferencePath = require.resolve('../utils/conference');
const welfarePagePath = require.resolve('../pages/welfare/welfare');

function createPageInstance(overrides = {}) {
  let pageOptions;

  delete require.cache[conferencePath];
  delete require.cache[welfarePagePath];

  require.cache[conferencePath] = {
    id: conferencePath,
    filename: conferencePath,
    loaded: true,
    exports: {
      getWelfareData: overrides.getWelfareData || (async () => ({ title: '进化岛福利', items: [] })),
      claimWelfare: overrides.claimWelfare || (async () => ({}))
    }
  };

  global.Page = (options) => {
    pageOptions = options;
  };

  require('../pages/welfare/welfare');

  delete global.Page;
  delete require.cache[conferencePath];
  delete require.cache[welfarePagePath];

  const page = {
    data: JSON.parse(JSON.stringify(pageOptions.data)),
    setData(patch) {
      Object.assign(this.data, patch);
    }
  };

  for (const [key, value] of Object.entries(pageOptions)) {
    if (key !== 'data') {
      page[key] = value;
    }
  }

  return page;
}

test('welfare template exposes disabled and loading feedback for claim button', () => {
  const template = fs.readFileSync(
    path.join(__dirname, '../pages/welfare/welfare.wxml'),
    'utf8'
  );

  assert.ok(template.includes('loading="{{item.isClaiming}}"'));
  assert.ok(template.includes('disabled="{{item.buttonDisabled || item.isClaiming}}"'));
});

test('preview welfare action only toasts, keeps CTA copy, and clears claiming state', async (t) => {
  let claimCalls = 0;
  let getWelfareDataCalls = 0;
  let resolveClaim;
  let toastArgs;
  const claimPromise = new Promise((resolve) => {
    resolveClaim = resolve;
  });

  global.wx = {
    showToast(args) {
      toastArgs = args;
    }
  };
  t.after(() => {
    delete global.wx;
  });

  const page = createPageInstance({
    getWelfareData: async () => {
      getWelfareDataCalls += 1;
      return {
        title: '进化岛福利',
        items: [
          { welfareKey: 'trial-entry', title: '试学入口', isOpen: true, claimed: true }
        ]
      };
    },
    claimWelfare: async ({ welfareKey }) => {
      claimCalls += 1;
      assert.equal(welfareKey, 'trial-entry');
      return claimPromise;
    }
  });

  page.setData({
    viewModel: {
      title: '进化岛福利',
      items: [
        {
          welfareKey: 'trial-entry',
          title: '试学入口',
          buttonState: 'claim',
          buttonDisabled: false,
          buttonText: '查看说明',
          isClaiming: false
        }
      ]
    }
  });

  const firstTap = page.onTapClaim({
    currentTarget: {
      dataset: {
        key: 'trial-entry'
      }
    }
  });
  const secondTap = page.onTapClaim({
    currentTarget: {
      dataset: {
        key: 'trial-entry'
      }
    }
  });

  await Promise.resolve();

  assert.equal(claimCalls, 1);
  assert.equal(page.data.viewModel.items[0].isClaiming, true);

  resolveClaim({
    welfareKey: 'trial-entry',
    claimStatus: 'preview',
    toastMessage: '查看说明'
  });

  await Promise.all([firstTap, secondTap]);

  assert.equal(claimCalls, 1);
  assert.equal(getWelfareDataCalls, 0);
  assert.deepEqual(toastArgs, {
    title: '查看说明',
    icon: 'none'
  });
  assert.equal(page.data.viewModel.items[0].buttonState, 'claim');
  assert.equal(page.data.viewModel.items[0].buttonText, '查看说明');
  assert.equal(page.data.viewModel.items[0].isClaiming, false);
  assert.deepEqual(page.data.claimingKeyMap, {});
});
