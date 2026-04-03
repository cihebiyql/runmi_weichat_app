const test = require('node:test');
const assert = require('node:assert/strict');

const detailContent = require('../data/conference/detail-content');
const {
  buildMidyearDetailViewModel
} = require('../utils/detail-view');

test('buildMidyearDetailViewModel exposes the stable midyear detail page contract', () => {
  const model = buildMidyearDetailViewModel(detailContent);

  assert.equal(model.title, '进化的力量');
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
    model.actions.map((item) => item.url),
    [
      '/pages/admission/admission',
      '/pages/guide/guide',
      '/pages/welfare/welfare'
    ]
  );
});
