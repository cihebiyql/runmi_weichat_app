const {
  getAdmissionSnapshot,
  lookupAdmission
} = require('../../utils/conference');
const {
  buildAdmissionViewModel
} = require('../../utils/admission-view');
const {
  enablePageShareMenu,
  createShareHandlers
} = require('../../utils/page-share');
const analytics = require('../../utils/analytics');

Page({
  ...createShareHandlers({
    title: '\u5218\u6da6\u5e74\u4e2d\u5927\u8bfe\uff5c\u6211\u7684\u5165\u573a',
    path: '/pages/admission/admission',
    favoritesTitle: '\u6211\u7684\u5165\u573a',
    favoritesDescription: '\u67e5\u770b\u5e74\u4e2d\u5927\u8bfe\u5165\u573a\u4fe1\u606f'
  }),

  data: {
    phoneInput: '',
    loading: false,
    errorMessage: '',
    viewModel: {
      state: 'idle'
    }
  },

  onShow() {
    analytics.trackPageShow(analytics.EVENT_KEYS.CONFERENCE_ADMISSION_PAGE_SHOW, {
      scope: 'conference',
      pageKey: 'admission'
    });
  },

  async onLoad() {
    enablePageShareMenu();

    try {
      const snapshot = await getAdmissionSnapshot();
      this.setData({
        errorMessage: '',
        viewModel: buildAdmissionViewModel(snapshot)
      });
    } catch (error) {
      this.setData({
        errorMessage: '',
        viewModel: {
          state: 'idle'
        }
      });
    }
  },

  onPhoneInput(event) {
    this.setData({
      phoneInput: event && event.detail && typeof event.detail.value === 'string'
        ? event.detail.value.trim()
        : ''
    });
  },

  onGetPhoneNumber(event) {
    const code = event && event.detail ? event.detail.code : '';
    if (!code) {
      this.setData({
        errorMessage: '未获取到手机号授权，请改用手动输入'
      });
      return;
    }
    this.runLookup({ phoneCode: code });
  },

  onManualLookup() {
    this.runLookup({
      manualPhone: this.data.phoneInput
    });
  },

  async runLookup(payload) {
    this.setData({
      loading: true,
      errorMessage: ''
    });

    try {
      const data = await lookupAdmission(payload);
      this.setData({
        viewModel: buildAdmissionViewModel(data)
      });
    } catch (error) {
      this.setData({
        errorMessage: error && error.message ? error.message : '查询失败，请稍后重试'
      });
    } finally {
      this.setData({
        loading: false
      });
    }
  }
});
