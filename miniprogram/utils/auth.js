const STORAGE_PROFILE_KEY = 'commentUserProfile';

const DEFAULT_PROFILE = {
  nickname: '',
  avatarUrl: ''
};

const normalizeProfile = (info = {}) => {
  const nickname = info.nickName || info.nickname || info.name || '';
  const avatarUrl = info.avatarUrl || info.avatar || '';
  return { nickname, avatarUrl };
};

const isProfileValid = (profile) => {
  if (!profile) return false;
  const nickname = String(profile.nickname || '').trim();
  const avatarUrl = String(profile.avatarUrl || '').trim();
  const avatarFileId = String(profile.avatarFileId || '').trim();
  if (!nickname) return false;
  if (!avatarUrl && !avatarFileId) return false;
  return true;
};

const getStoredProfile = () => {
  const profile = wx.getStorageSync(STORAGE_PROFILE_KEY);
  if (profile && typeof profile === 'object') {
    return profile;
  }
  return null;
};

const saveProfile = (profile) => {
  if (!profile || typeof profile !== 'object') return;
  wx.setStorageSync(STORAGE_PROFILE_KEY, profile);
};

const clearProfile = () => {
  wx.removeStorageSync(STORAGE_PROFILE_KEY);
};

const isDevtools = () => {
  try {
    if (wx.getDeviceInfo) {
      const info = wx.getDeviceInfo();
      return info && info.platform === 'devtools';
    }
  } catch (err) {
    return false;
  }
  try {
    const info = wx.getSystemInfoSync();
    return info && info.platform === 'devtools';
  } catch (err) {
    return false;
  }
};

const syncUserDoc = async (profile, options = {}) => {
  const { throwOnError = false } = options;
  if (!wx.cloud || !wx.cloud.callFunction) return null;
  const app = typeof getApp === 'function' ? getApp() : null;
  const envId = app && app.globalData ? app.globalData.envId : '';
  try {
    const res = await wx.cloud.callFunction({
      name: 'users',
      data: {
        action: 'getOrCreate',
        profile: {
          nickname: profile && profile.nickname ? profile.nickname : '',
          avatarUrl: profile && profile.avatarUrl ? profile.avatarUrl : '',
          avatarFileId: profile && profile.avatarFileId ? profile.avatarFileId : ''
        }
      },
      config: envId ? { env: envId } : undefined
    });
    if (res && res.result && res.result.code === 0) {
      return res.result.data || null;
    }
    const message = res && res.result && res.result.message
      ? String(res.result.message)
      : 'sync user doc failed';
    if (throwOnError) {
      throw new Error(message);
    }
  } catch (err) {
    console.warn('sync user doc failed:', err);
    if (throwOnError) {
      throw err;
    }
  }
  return null;
};

const ensureUserProfile = (options = {}) => {
  const { force = false, onCancel, allowDevtoolsMock = true } = options;
  const stored = getStoredProfile();
  if (stored && isProfileValid(stored) && !force) {
    return Promise.resolve(stored);
  }

  return new Promise((resolve, reject) => {
    if (!wx.getUserProfile) {
      wx.showToast({ title: '当前基础库不支持授权', icon: 'none' });
      reject(new Error('wx.getUserProfile not available'));
      return;
    }

    wx.getUserProfile({
      desc: '用于评论和点赞展示头像昵称',
      success: async (res) => {
        let profile = normalizeProfile(res.userInfo || {});
        if (!isProfileValid(profile) && allowDevtoolsMock && isDevtools()) {
          profile = {
            nickname: '开发者工具用户',
            avatarUrl: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200'
          };
        }
        saveProfile(profile);
        if (isProfileValid(profile)) {
          await syncUserDoc(profile);
        }
        resolve(profile);
      },
      fail: (err) => {
        if (typeof onCancel === 'function') onCancel(err);
        reject(err);
      }
    });
  });
};

module.exports = {
  STORAGE_PROFILE_KEY,
  DEFAULT_PROFILE,
  normalizeProfile,
  isProfileValid,
  getStoredProfile,
  saveProfile,
  clearProfile,
  ensureUserProfile,
  syncUserDoc,
  isDevtools
};
