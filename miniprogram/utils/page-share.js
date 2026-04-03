const DEFAULT_TITLE = '\u5218\u6da6\u670b\u53cb\u5708';
const DEFAULT_PATH = '/pages/timeline/timeline';

function normalizeText(value, fallback = '') {
  const normalized = value == null ? '' : String(value).trim();
  return normalized || fallback;
}

function normalizeOptionalText(value) {
  const normalized = value == null ? '' : String(value).trim();
  return normalized || '';
}

function enablePageShareMenu() {
  if (typeof wx === 'undefined' || !wx || typeof wx.showShareMenu !== 'function') {
    return;
  }

  try {
    wx.showShareMenu({
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline']
    });
  } catch (error) {
    return;
  }
}

function createShareHandlers(config = {}) {
  const safeConfig = config && typeof config === 'object' ? config : {};
  const title = normalizeText(safeConfig.title, DEFAULT_TITLE);
  const path = normalizeText(safeConfig.path, DEFAULT_PATH);
  const imageUrl = normalizeOptionalText(safeConfig.imageUrl);
  const favoritesTitle = normalizeText(safeConfig.favoritesTitle, title);
  const favoritesDescription = normalizeText(safeConfig.favoritesDescription, title);

  function withImageUrl(payload) {
    if (!imageUrl) {
      return payload;
    }

    return {
      ...payload,
      imageUrl
    };
  }

  return {
    onShareAppMessage() {
      return withImageUrl({
        title,
        path
      });
    },
    onShareTimeline() {
      return withImageUrl({
        title,
        query: 'from=timeline'
      });
    },
    onAddToFavorites() {
      return withImageUrl({
        title: favoritesTitle,
        query: 'from=favorites',
        content: favoritesDescription
      });
    }
  };
}

module.exports = {
  enablePageShareMenu,
  createShareHandlers
};
