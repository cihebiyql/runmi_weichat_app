const { getGuideData } = require('../../utils/conference');
const {
  openVenueLocation,
  copyVenueAddress
} = require('../../utils/venue-map');
const {
  enablePageShareMenu,
  createShareHandlers
} = require('../../utils/page-share');
const analytics = require('../../utils/analytics');

function normalizeArray(value) {
  return Array.isArray(value) ? value : [];
}

function getMapCard(viewModel = {}) {
  return viewModel.mapCard || viewModel.venueMap || null;
}

function buildFaqExpandedMap(faqCards = []) {
  return faqCards.reduce((acc, item) => {
    if (item && item.cardKey) {
      acc[item.cardKey] = Boolean(item.expanded);
    }
    return acc;
  }, {});
}

function mergeFaqExpandedState(viewModel = {}, faqExpandedMap = {}) {
  const faqCards = normalizeArray(viewModel.faqCards).map((item) => {
    if (!item || !item.cardKey) {
      return item;
    }

    const hasRuntimeState = Object.prototype.hasOwnProperty.call(
      faqExpandedMap,
      item.cardKey
    );

    return {
      ...item,
      expanded: hasRuntimeState ? Boolean(faqExpandedMap[item.cardKey]) : Boolean(item.expanded)
    };
  });

  const mapCard = getMapCard(viewModel);

  return {
    ...viewModel,
    mapCard,
    venueMap: viewModel.venueMap || mapCard,
    noticeCards: normalizeArray(viewModel.noticeCards),
    faqCards,
    serviceCards: normalizeArray(viewModel.serviceCards),
    previewImages: normalizeArray(viewModel.previewImages)
  };
}

function collectPreviewImages(viewModel = {}) {
  const previewImages = [];
  const seen = new Set();

  const push = (url) => {
    if (!url || seen.has(url)) {
      return;
    }
    seen.add(url);
    previewImages.push(url);
  };

  normalizeArray(viewModel.previewImages).forEach(push);
  normalizeArray(viewModel.faqCards).forEach((item) => push(item && item.imageUrl));
  normalizeArray(viewModel.serviceCards).forEach((item) => push(item && item.imageUrl));

  return previewImages;
}

function getFaqCardIndex(viewModel = {}, cardKey) {
  return normalizeArray(viewModel.faqCards).findIndex((item) => item && item.cardKey === cardKey);
}

Page({
  ...createShareHandlers({
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe\uff5c\u5927\u4f1a\u6307\u5357',
    path: '/pages/guide/guide',
    favoritesTitle: '\u5927\u4f1a\u6307\u5357',
    favoritesDescription: '\u67e5\u770b\u4f1a\u52a1\u5b89\u6392\u3001FAQ \u4e0e\u73b0\u573a\u8bf4\u660e'
  }),

  data: {
    loading: true,
    errorMessage: '',
    faqExpandedMap: {},
    viewModel: {
      title: '\u5927\u4f1a\u6307\u5357',
      subtitle: '',
      mapCard: null,
      noticeCards: [],
      faqCards: [],
      serviceCards: [],
      previewImages: [],
      venueMap: null
    }
  },

  onShow() {
    analytics.trackPageShow(analytics.EVENT_KEYS.CONFERENCE_GUIDE_PAGE_SHOW, {
      scope: 'conference',
      pageKey: 'guide'
    });
  },

  async onLoad() {
    enablePageShareMenu();

    try {
      const data = await getGuideData();
      const viewModel = mergeFaqExpandedState(data, this.data.faqExpandedMap);
      this.setData({
        loading: false,
        errorMessage: '',
        faqExpandedMap: buildFaqExpandedMap(viewModel.faqCards),
        viewModel
      });
    } catch (error) {
      this.setData({
        loading: false,
        errorMessage: (error && error.message) || '\u5927\u4f1a\u6307\u5357\u52a0\u8f7d\u5931\u8d25'
      });
    }
  },

  onPreviewImage(event) {
    const current =
      event && event.currentTarget && event.currentTarget.dataset
        ? event.currentTarget.dataset.current
        : '';
    const urls = collectPreviewImages(this.data ? this.data.viewModel : null);

    if (
      !current ||
      urls.length === 0 ||
      urls.indexOf(current) === -1 ||
      typeof wx === 'undefined' ||
      !wx ||
      typeof wx.previewImage !== 'function'
    ) {
      return;
    }

    wx.previewImage({
      current,
      urls
    });
  },

  onOpenVenueMap() {
    const mapCard = this.data && this.data.viewModel ? getMapCard(this.data.viewModel) : null;
    openVenueLocation(mapCard);
  },

  onCopyVenueAddress() {
    const mapCard = this.data && this.data.viewModel ? getMapCard(this.data.viewModel) : null;
    copyVenueAddress(mapCard);
  },

  onToggleFaq(event) {
    const cardKey =
      event && event.currentTarget && event.currentTarget.dataset
        ? event.currentTarget.dataset.cardKey
        : '';

    if (!cardKey || !this.data || !this.data.viewModel) {
      return;
    }

    const viewModel = this.data.viewModel;
    const index = getFaqCardIndex(viewModel, cardKey);
    if (index < 0) {
      return;
    }

    const currentMap = this.data.faqExpandedMap || {};
    const currentCard = viewModel.faqCards[index];
    const currentExpanded = Object.prototype.hasOwnProperty.call(currentMap, cardKey)
      ? Boolean(currentMap[cardKey])
      : Boolean(currentCard.expanded);
    const nextExpanded = !currentExpanded;
    const nextFaqCards = viewModel.faqCards.slice();

    nextFaqCards[index] = {
      ...currentCard,
      expanded: nextExpanded
    };

    this.setData({
      faqExpandedMap: {
        ...currentMap,
        [cardKey]: nextExpanded
      },
      viewModel: {
        ...viewModel,
        faqCards: nextFaqCards
      }
    });
  }
});
