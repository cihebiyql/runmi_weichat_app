const test = require('node:test');
const assert = require('node:assert/strict');
const { buildWelfareViewModel } = require('../utils/welfare-view');

test('open welfare card uses configured action text and keeps claim button enabled', () => {
  const model = buildWelfareViewModel({
    items: [{ welfareKey: 'trial', title: '试学福利', isOpen: true, claimed: false, actionText: '查看说明' }]
  });

  assert.equal(model.items[0].buttonState, 'claim');
  assert.equal(model.items[0].buttonDisabled, false);
  assert.equal(model.items[0].buttonText, '查看说明');
});

test('claimed welfare card becomes locked', () => {
  const model = buildWelfareViewModel({
    items: [{ welfareKey: 'materials', title: '会后资料', isOpen: true, claimed: true }]
  });

  assert.equal(model.items[0].buttonState, 'claimed');
  assert.equal(model.items[0].buttonDisabled, true);
});

test('closed welfare card uses configured pending text and stays disabled', () => {
  const model = buildWelfareViewModel({
    items: [{ welfareKey: 'wechat', title: '企微入口', isOpen: false, claimed: false, pendingText: '联系小师妹' }]
  });

  assert.equal(model.items[0].buttonState, 'pending');
  assert.equal(model.items[0].buttonText, '联系小师妹');
  assert.equal(model.items[0].buttonDisabled, true);
});

test('welfare cards are sorted by sort ascending', () => {
  const model = buildWelfareViewModel({
    items: [
      { welfareKey: 'later', title: '后置', sort: 20 },
      { welfareKey: 'earlier', title: '前置', sort: 10 }
    ]
  });

  assert.equal(model.items[0].welfareKey, 'earlier');
  assert.equal(model.items[1].welfareKey, 'later');
});

test('draft welfare cards are filtered defensively', () => {
  const model = buildWelfareViewModel({
    items: [
      { welfareKey: 'published', title: '已发布', sort: 10, status: 'published' },
      { welfareKey: 'drafted', title: '草稿', sort: 20, status: 'draft' }
    ]
  });

  assert.deepEqual(model.items.map((item) => item.welfareKey), ['published']);
});
