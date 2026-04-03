const test = require('node:test');
const assert = require('node:assert/strict');

const helperPath = require.resolve('../utils/venue-map');

function loadHelper() {
  delete require.cache[helperPath];
  return require('../utils/venue-map');
}

test('createVenueMapViewModel keeps venue identity and nearby sections', () => {
  const { createVenueMapViewModel } = loadHelper();
  const viewModel = createVenueMapViewModel({
    venueName: '上海影城·杜比剧场',
    address: '上海市长宁区新华路160号（番禺路路口）',
    latitude: 31.227646,
    longitude: 121.453743,
    nearby: {
      status: 'ready',
      sections: [
        {
          key: 'hotel',
          title: '附近酒店',
          items: [{ name: '上生新所酒店', distanceText: '约 800 米' }]
        }
      ]
    }
  });

  assert.equal(viewModel.venueName, '上海影城·杜比剧场');
  assert.equal(viewModel.latitude, 31.227646);
  assert.equal(viewModel.longitude, 121.453743);
  assert.equal(viewModel.markerTitle, '上海影城·杜比剧场');
  assert.equal(viewModel.markers.length, 1);
  assert.equal(viewModel.nearby.status, 'ready');
  assert.equal(viewModel.nearby.sections[0].items[0].name, '上生新所酒店');
});

test('createVenueMapViewModel degrades invalid nearby content to a stable empty state', () => {
  const { createVenueMapViewModel } = loadHelper();
  const viewModel = createVenueMapViewModel({
    venueName: '上海影城·杜比剧场',
    address: '上海市长宁区新华路160号（番禺路路口）',
    latitude: 31.227646,
    longitude: 121.453743,
    nearby: null
  });

  assert.equal(viewModel.nearby.status, 'degraded');
  assert.equal(viewModel.nearby.sections.length, 0);
  assert.ok(viewModel.nearby.hintText.includes('打开详细地图'));
});

test('openVenueLocation forwards coordinates to wx.openLocation', (t) => {
  let received;
  global.wx = {
    openLocation(args) {
      received = args;
    }
  };
  t.after(() => {
    delete global.wx;
  });

  const { openVenueLocation } = loadHelper();
  openVenueLocation({
    latitude: 31.227646,
    longitude: 121.453743,
    scale: 16,
    openLocationName: '上海影城·杜比剧场',
    openLocationAddress: '上海市长宁区新华路160号（番禺路路口）'
  });

  assert.equal(received.latitude, 31.227646);
  assert.equal(received.longitude, 121.453743);
  assert.equal(received.name, '上海影城·杜比剧场');
});

test('copyVenueAddress forwards the full address to wx.setClipboardData', (t) => {
  let received;
  global.wx = {
    setClipboardData(args) {
      received = args;
    }
  };
  t.after(() => {
    delete global.wx;
  });

  const { copyVenueAddress } = loadHelper();
  copyVenueAddress({
    address: '上海市长宁区新华路160号（番禺路路口）'
  });

  assert.equal(received.data, '上海市长宁区新华路160号（番禺路路口）');
});
