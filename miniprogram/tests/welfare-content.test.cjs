const test = require('node:test');
const assert = require('node:assert/strict');

const welfareContent = require('../data/conference/welfare-content');

test('welfare content exposes actionText, pendingText, and placeholder guidance', () => {
  assert.equal(welfareContent.title, '进化岛福利');
  assert.equal(welfareContent.items.length, 4);
  assert.deepEqual(
    welfareContent.items.map((item) => ({
      title: item.title,
      actionText: item.actionText,
      pendingText: item.pendingText
    })),
    [
      {
        title: '会后资料',
        actionText: '即将开放',
        pendingText: '即将开放'
      },
      {
        title: '企微服务',
        actionText: '联系小师妹',
        pendingText: '联系小师妹'
      },
      {
        title: '试学入口',
        actionText: '查看说明',
        pendingText: '查看说明'
      },
      {
        title: '后续承接',
        actionText: '联系小师妹',
        pendingText: '联系小师妹'
      }
    ]
  );
  assert.ok(welfareContent.items[0].description.includes('资料领取入口待补充'));
  assert.ok(welfareContent.items[1].description.includes('服务号二维码待补充'));
  assert.ok(welfareContent.items[2].description.includes('试学入口待补充'));
  assert.ok(welfareContent.items[3].description.includes('承接方式待补充'));
});
