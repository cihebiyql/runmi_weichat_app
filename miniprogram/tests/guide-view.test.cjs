const test = require('node:test');
const assert = require('node:assert/strict');

const {
  buildGuideViewModel
} = require('../utils/guide-view');
const guideContent = require('../data/conference/guide-content');

test('buildGuideViewModel groups card data into map, notice, faq, and service sections', () => {
  const model = buildGuideViewModel({
    title: 'Guide',
    subtitle: 'Sub',
    cards: [
      {
        cardKey: 'map-main',
        cardType: 'map',
        title: 'Main Venue',
        summary: 'Open the map for navigation',
        address: 'Shanghai',
        latitude: 31.2,
        longitude: 121.5,
        openLocationName: 'Main Venue Navigation',
        openLocationAddress: 'Shanghai Navigation Address',
        nearby: {
          status: 'ready',
          sections: [
            {
              key: 'hotel',
              title: 'Hotels',
              items: [
                {
                  name: 'Hotel A',
                  distanceText: '500m'
                }
              ]
            }
          ]
        },
        sort: 10,
        status: 'published'
      },
      {
        cardKey: 'notice-a',
        cardType: 'notice',
        title: 'Check-in notice',
        summary: 'Arrive 30 minutes early',
        content: 'Doors open at 08:00',
        sort: 20,
        status: 'published'
      },
      {
        cardKey: 'faq-a',
        cardType: 'faq',
        title: 'How do I enter?',
        summary: 'Use the QR ticket',
        content: 'Show the QR code at the entrance.',
        imageUrl: 'https://example.com/faq-a.png',
        sort: 30,
        status: 'published'
      },
      {
        cardKey: 'service-a',
        cardType: 'service_qr',
        title: 'Helpdesk',
        contactRole: 'On-site support',
        imageUrl: 'https://example.com/helpdesk.png',
        content: 'Scan to contact the helpdesk.',
        sort: 40,
        status: 'published'
      }
    ]
  });

  assert.equal(model.title, 'Guide');
  assert.equal(model.subtitle, 'Sub');
  assert.equal(model.mapCard.cardKey, 'map-main');
  assert.equal(model.venueMap.venueName, 'Main Venue');
  assert.equal(model.mapCard.openLocationName, 'Main Venue Navigation');
  assert.equal(model.mapCard.openLocationAddress, 'Shanghai Navigation Address');
  assert.equal(model.mapCard.nearby.sections.length, 1);
  assert.equal(model.noticeCards.length, 1);
  assert.equal(model.faqCards.length, 1);
  assert.equal(model.serviceCards.length, 1);
  assert.equal(model.blocks.length, 2);
  assert.equal(model.blocks[0].type, 'text');
  assert.equal(model.blocks[1].type, 'image');
  assert.deepEqual(model.previewImages, ['https://example.com/faq-a.png']);
});

test('buildGuideViewModel expands at most three faq cards, prioritizing default-expanded and pinned cards', () => {
  const model = buildGuideViewModel({
    cards: [
      { cardKey: 'faq-1', cardType: 'faq', title: '1', content: 'A', sort: 10, status: 'published', isPinned: true },
      { cardKey: 'faq-2', cardType: 'faq', title: '2', content: 'B', sort: 20, status: 'published', isDefaultExpanded: true },
      { cardKey: 'faq-3', cardType: 'faq', title: '3', content: 'C', sort: 30, status: 'published', isPinned: true },
      { cardKey: 'faq-4', cardType: 'faq', title: '4', content: 'D', sort: 40, status: 'published', isPinned: true }
    ]
  });

  assert.deepEqual(
    model.faqCards.filter((item) => item.expanded).map((item) => item.cardKey),
    ['faq-1', 'faq-3', 'faq-4']
  );
  assert.equal(model.faqCards[1].expanded, false);
});

test('buildGuideViewModel maps legacy announcements, sections, and service links into card groups', () => {
  const model = buildGuideViewModel(guideContent);

  assert.equal(model.noticeCards.length, 4);
  assert.equal(model.serviceCards.length, 3);
  assert.ok(model.faqCards.length > 4);
  assert.equal(model.noticeCards[0].title, guideContent.announcements[0].title);
  assert.equal(model.serviceCards[0].title, guideContent.serviceLinks[0].title);
  assert.equal(model.faqCards[0].cardType, 'faq');
});

test('buildGuideViewModel parses legacy FAQ blocks into faq cards and preserves preview assets', () => {
  const model = buildGuideViewModel({
    title: 'Guide',
    subtitle: 'Legacy',
    previewImages: [
      '/assets/faq/faq-image-1.png',
      '/assets/faq/faq-image-2.png'
    ],
    blocks: [
      { blockKey: 'intro', type: 'text', text: '2026 FAQ' },
      { blockKey: 'q1', type: 'text', text: 'Q: How do I enter?' },
      { blockKey: 'a1', type: 'text', text: 'A: Show the QR ticket.' },
      { blockKey: 'img1', type: 'image', src: '/assets/faq/faq-image-1.png', previewSrc: '/assets/faq/faq-image-1.png' },
      { blockKey: 'q2', type: 'text', text: 'Q: Where is the venue?' },
      { blockKey: 'a2', type: 'text', text: 'A: See the map card.' }
    ]
  });

  assert.equal(model.blocks.length, 6);
  assert.deepEqual(model.previewImages, [
    '/assets/faq/faq-image-1.png',
    '/assets/faq/faq-image-2.png'
  ]);
  assert.equal(model.faqCards.length, 2);
  assert.equal(model.faqCards[0].title, 'How do I enter?');
  assert.ok(model.faqCards[0].content.includes('Show the QR ticket.'));
  assert.equal(model.faqCards[0].imageUrl, '/assets/faq/faq-image-1.png');
});
