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

test('repeated taps on the same welfare item only trigger one claim request while pending', async () => {
  let claimCalls = 0;
  let resolveClaim;
  const claimPromise = new Promise((resolve) => {
    resolveClaim = resolve;
  });

  const page = createPageInstance({
    getWelfareData: async () => ({
      title: '进化岛福利',
      items: [
        { welfareKey: 'trial', title: '试学福利', isOpen: true, claimed: true }
      ]
    }),
    claimWelfare: async ({ welfareKey }) => {
      claimCalls += 1;
      assert.equal(welfareKey, 'trial');
      return claimPromise;
    }
  });

  page.setData({
    viewModel: {
      title: '进化岛福利',
      items: [
        {
          welfareKey: 'trial',
          title: '试学福利',
          buttonState: 'claim',
          buttonDisabled: false,
          buttonText: '立即领取',
          isClaiming: false
        }
      ]
    }
  });

  const firstTap = page.onTapClaim({
    currentTarget: {
      dataset: {
        key: 'trial'
      }
    }
  });
  const secondTap = page.onTapClaim({
    currentTarget: {
      dataset: {
        key: 'trial'
      }
    }
  });

  await Promise.resolve();

  assert.equal(claimCalls, 1);
  assert.equal(page.data.viewModel.items[0].isClaiming, true);

  resolveClaim();

  await Promise.all([firstTap, secondTap]);
  assert.equal(claimCalls, 1);
  assert.equal(page.data.viewModel.items[0].buttonState, 'claimed');
});
