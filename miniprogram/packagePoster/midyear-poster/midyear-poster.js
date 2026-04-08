const {
  createShareHandlers,
  enablePageShareMenu
} = require('../../utils/page-share');

const shareHandlers = createShareHandlers({
  title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe\uff5c\u9886\u53d6\u5927\u4f1a\u8d44\u6599',
  path: '/packagePoster/midyear-poster/midyear-poster',
  imageUrl: '/assets/share/midyear-share-cover.jpg',
  favoritesTitle: '\u9886\u53d6\u5927\u4f1a\u8d44\u6599',
  favoritesDescription: '\u67e5\u770b\u5927\u4f1a\u957f\u56fe\u8be6\u60c5\u4e0e\u8d44\u6599\u9886\u53d6\u8bf4\u660e'
});

Page({
  data: {
    posterUrl: '/packagePoster/assets/posters/midyear-poster.jpg',
    shareImageUrl: '/assets/share/midyear-share-cover.jpg'
  },

  onLoad() {
    enablePageShareMenu();
  },

  ...shareHandlers
});
