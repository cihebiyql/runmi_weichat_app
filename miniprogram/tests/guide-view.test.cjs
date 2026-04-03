const test = require('node:test');
const assert = require('node:assert/strict');

const {
  buildGuideViewModel
} = require('../utils/guide-view');
const guideContent = require('../data/conference/guide-content');

const LABELS = {
  guideSummary: '\u65e5\u7a0b\u3001\u4f1a\u573a\u3001\u4ea4\u901a\u3001\u7b7e\u5230\u4e0e\u73b0\u573a\u670d\u52a1',
  latestAnnouncement: '\u6700\u65b0\u516c\u544a',
  onSiteService: '\u73b0\u573a\u670d\u52a1',
  conferenceInfo: '\u5927\u4f1a\u4fe1\u606f',
  admissionInstructions: '\u5165\u573a\u8bf4\u660e',
  transportAccommodation: '\u4ea4\u901a\u4f4f\u5bbf',
  invoiceRefund: '\u53d1\u7968\u4e0e\u9000\u6b3e'
};

test('guide sections are sorted by sort ascending', () => {
  const model = buildGuideViewModel({
    sections: [
      {
        moduleKey: 'traffic',
        sort: 20,
        status: 'published'
      },
      {
        moduleKey: 'schedule',
        sort: 10,
        status: 'published'
      }
    ]
  });

  assert.equal(model.sections[0].moduleKey, 'schedule');
});

test('guide sections keep section summary with real items and sort published nested entries', () => {
  const model = buildGuideViewModel({
    sections: [
      {
        sectionKey: 'admission',
        title: LABELS.admissionInstructions,
        content: 'Check-in summary',
        sort: 20,
        status: 'published',
        items: [
          {
            itemKey: 'arrival-time',
            title: 'Arrival time',
            sort: 20,
            status: 'published'
          },
          {
            itemKey: 'draft-item',
            title: 'Draft entry',
            sort: 5,
            status: 'draft'
          },
          {
            itemKey: 'ticket-check',
            title: 'Ticket check',
            sort: 10,
            status: 'published'
          }
        ]
      }
    ]
  });

  assert.equal(model.sections[0].summary, 'Check-in summary');
  assert.equal(model.sections[0].hasStructuredItems, true);
  assert.deepEqual(
    model.sections[0].items.map((item) => item.title),
    ['Ticket check', 'Arrival time']
  );
  assert.deepEqual(
    model.sections[0].items.map((item) => item.entryKey),
    ['ticket-check', 'arrival-time']
  );
});

test('flat guide sections stay compatible by creating one fallback entry from content', () => {
  const model = buildGuideViewModel({
    sections: [
      {
        sectionKey: 'conference-info',
        title: LABELS.conferenceInfo,
        content: 'Flat content',
        sort: 10,
        status: 'published'
      }
    ]
  });

  assert.equal(model.sections[0].summary, 'Flat content');
  assert.equal(model.sections[0].hasStructuredItems, false);
  assert.equal(model.sections[0].items.length, 1);
  assert.equal(model.sections[0].items[0].content, 'Flat content');
  assert.equal(model.sections[0].items[0].entryKey, 'conference-info-summary');
});

test('duplicate-title items without explicit ids still get unique entry keys', () => {
  const model = buildGuideViewModel({
    sections: [
      {
        sectionKey: 'service',
        title: 'Service',
        sort: 10,
        status: 'published',
        items: [
          {
            title: 'FAQ',
            content: 'First answer',
            sort: 10,
            status: 'published'
          },
          {
            title: 'FAQ',
            content: 'Second answer',
            sort: 20,
            status: 'published'
          }
        ]
      }
    ]
  });

  assert.deepEqual(
    model.sections[0].items.map((item) => item.entryKey),
    ['service-item-10-0', 'service-item-20-1']
  );
});

test('announcements hide drafts and keep published items', () => {
  const model = buildGuideViewModel({
    announcements: [
      {
        title: 'Published announcement',
        sort: 10,
        status: 'published'
      },
      {
        title: 'Draft announcement',
        sort: 20,
        status: 'draft'
      }
    ]
  });

  assert.equal(model.announcements.length, 1);
  assert.equal(model.announcements[0].title, 'Published announcement');
});

test('actual guide content yields required grouped detail sections with structured items and placeholders', () => {
  const model = buildGuideViewModel(guideContent);

  assert.deepEqual(
    model.sections.map((section) => section.title),
    [
      LABELS.conferenceInfo,
      LABELS.admissionInstructions,
      LABELS.transportAccommodation,
      LABELS.invoiceRefund
    ]
  );
  assert.equal(model.announcements.length, 4);
  assert.ok(model.sections.every((section) => section.summary));
  assert.ok(model.sections.every((section) => section.hasStructuredItems === true));
  assert.ok(model.sections[0].items.some((item) => item.content.includes('上海影城·杜比厅')));
  assert.ok(model.sections[1].items.some((item) => item.content.includes('润米商城')));
  assert.ok(model.sections[1].items.some((item) => item.content.includes('活动开始前两周')));
  assert.ok(model.sections[2].items.some((item) => item.content.includes('停车位较少')));
  assert.ok(model.sections[2].items.some((item) => item.content.includes('午餐请同学们自行解决')));
  assert.ok(model.sections[3].items.some((item) => item.content.includes('2026年5月8日')));
  assert.ok(model.sections[3].items.some((item) => item.content.includes('活动结束后的14天内')));
  assert.ok(model.serviceLinks.some((link) => link.content.includes('待补充')));
});
