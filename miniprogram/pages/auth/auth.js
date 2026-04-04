const auth = require('../../utils/auth');
const analytics = require('../../utils/analytics');

Page({
  data: {
    avatarPreview: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200',
    avatarFileId: '',
    nickname: '',
    canSave: false,
    saving: false
  },

  onLoad() {
    const profile = auth.getStoredProfile();
    if (profile) {
      this.setData({
        avatarPreview: profile.avatarUrl || this.data.avatarPreview,
        avatarFileId: profile.avatarFileId || '',
        nickname: profile.nickname || ''
      });
    }
    this.updateCanSave();
  },

  updateCanSave() {
    const nickname = String(this.data.nickname || '').trim();
    const hasAvatar = Boolean(this.data.avatarPreview);
    this.setData({ canSave: Boolean(nickname && hasAvatar) });
  },

  onChooseAvatar(e) {
    const avatarUrl = e.detail && e.detail.avatarUrl ? e.detail.avatarUrl : '';
    if (!avatarUrl) return;
    this.setData({
      avatarPreview: avatarUrl,
      avatarFileId: ''
    });
    this.updateCanSave();
  },

  onNicknameInput(e) {
    this.setData({ nickname: e.detail.value });
    this.updateCanSave();
  },

  onNicknameBlur(e) {
    if (e.detail && e.detail.value) {
      this.setData({ nickname: e.detail.value });
      this.updateCanSave();
    }
  },

  async uploadAvatarIfNeeded() {
    const envId = getApp().globalData.envId;
    if (this.data.avatarFileId) {
      return {
        avatarFileId: this.data.avatarFileId,
        avatarUrl: this.data.avatarPreview
      };
    }

    const filePath = this.data.avatarPreview;
    if (!filePath) {
      return { avatarFileId: '', avatarUrl: '' };
    }

    if (filePath.startsWith('cloud://') || filePath.startsWith('http')) {
      return { avatarFileId: filePath.startsWith('cloud://') ? filePath : '', avatarUrl: filePath };
    }

    const suffix = filePath.split('.').pop() || 'jpg';
    const cloudPath = `avatars/${Date.now()}.${suffix}`;
    const uploadRes = await wx.cloud.uploadFile({
      cloudPath,
      filePath,
      config: { env: envId }
    });
    const fileId = uploadRes && uploadRes.fileID ? uploadRes.fileID : '';
    let tempUrl = '';
    if (fileId && wx.cloud.getTempFileURL) {
      try {
        const tempRes = await wx.cloud.getTempFileURL({
          fileList: [fileId],
          config: { env: envId }
        });
        const file = tempRes.fileList && tempRes.fileList[0];
        tempUrl = file && file.tempFileURL ? file.tempFileURL : '';
      } catch (err) {
        tempUrl = '';
      }
    }

    return {
      avatarFileId: fileId,
      avatarUrl: tempUrl || ''
    };
  },

  async onSubmit() {
    if (this.data.saving || !this.data.canSave) return;
    const nickname = String(this.data.nickname || '').trim();
    if (!nickname) {
      wx.showToast({ title: '请填写昵称', icon: 'none' });
      return;
    }

    this.setData({ saving: true });

    try {
      const avatarRes = await this.uploadAvatarIfNeeded();
      const profile = {
        nickname,
        avatarUrl: avatarRes.avatarUrl || this.data.avatarPreview,
        avatarFileId: avatarRes.avatarFileId || ''
      };

      await auth.syncUserDoc(profile, { throwOnError: true });
      auth.saveProfile(profile);
      analytics.trackEvent(analytics.EVENT_KEYS.AUTH_PROFILE_COMPLETED, {
        scope: 'global',
        pageKey: 'auth',
        source: 'submit'
      });

      wx.showToast({ title: '资料已保存', icon: 'success' });
      setTimeout(() => {
        const pages = getCurrentPages();
        if (pages && pages.length > 1) {
          wx.navigateBack();
        } else {
          const app = getApp();
          const targetUrl = app && app.getHomePageUrl ? app.getHomePageUrl() : '/pages/home/home';
          wx.switchTab({ url: targetUrl });
        }
      }, 400);
    } catch (err) {
      const msg = err && err.message ? String(err.message) : '保存失败，请重试';
      wx.showToast({ title: msg, icon: 'none' });
    } finally {
      this.setData({ saving: false });
    }
  },

  onBack() {
    const pages = getCurrentPages();
    if (pages && pages.length > 1) {
      wx.navigateBack();
    } else {
      const app = getApp();
      const targetUrl = app && app.getHomePageUrl ? app.getHomePageUrl() : '/pages/home/home';
      wx.switchTab({ url: targetUrl });
    }
  }
});
