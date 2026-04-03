const test = require('node:test');
const assert = require('node:assert/strict');

const detailContent = require('../data/conference/detail-content');
const {
  buildMidyearDetailViewModel
} = require('../utils/detail-view');

test('buildMidyearDetailViewModel exposes the stable midyear detail page contract', () => {
  const model = buildMidyearDetailViewModel(detailContent);

  assert.equal(model.title, '\u8fdb\u5316\u7684\u529b\u91cf');
  assert.equal(model.valueCards[0].valueKey, 'smart-loop');
  assert.equal(model.agenda.mode, 'timeline');
  assert.deepEqual(model.sectionKeys, [
    'hero',
    'speaker',
    'value_cards',
    'info_cards',
    'agenda',
    'actions'
  ]);
  assert.equal(model.hero.primaryAction.url, '/pages/admission/admission');
  assert.deepEqual(
    model.actions.map((item) => item.label),
    [
      '\u67e5\u770b\u6211\u7684\u5165\u573a',
      '\u67e5\u770b\u5927\u4f1a\u6307\u5357',
      '\u67e5\u770b\u798f\u5229\u9886\u53d6'
    ]
  );
  assert.deepEqual(
    model.actions.map((item) => item.url),
    [
      '/pages/admission/admission',
      '/pages/guide/guide',
      '/pages/welfare/welfare'
    ]
  );
});
