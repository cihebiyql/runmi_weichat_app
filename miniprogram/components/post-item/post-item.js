const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const auth = require('../../utils/auth');
const FORCE_AUTH_IN_DEVTOOLS = true;
const PENDING_LIKE_KEY = 'pendingLikePostId';
const LEGACY_LOCATION_TEXT = '闁告帗蓱姒у氦鐭鹃弶鈺傜☉鐎垫彃鐣濆ù鈥冲槻閺呫垺绋夊渚夸沪缂?';
const LEGACY_LOCATION_TEXT_V2 = '闁告帗蓱姒у氦鐭鹃弶鈺傜☉鐎垫彃鐣?';
const DEFAULT_LOCATION_TEXT = '\u6253\u5f00\u5218\u6da6\u670b\u53cb\u5708';
const WEIBO_MEDIA_SUFFIX_RE = /(\s|\u3000)*[\u4e00-\u9fa5A-Za-z0-9_]{1,30}\u7684\u5fae\u535a(?:\u89c6\u9891|\u76f4\u64ad)(\s|\u3000)*/g;
const GROUP_IMAGES_HINT_RE = /(?:\s|\u3000)*\[\u7ec4\u56fe\u5171\d+\u5f20\](?:\s|\u3000)*/g;
const STORAGE_BASE_URL = 'https://636c-cloud1-2g03b7kc5ac8bbb8-1402150671.tcb.qcloud.la';
const LIURUN_APP = {
  appId: 'wx34901ad030911fc6',
  path: 'pages-community/pages/home/index?appId=apphKIqvnYG9370&communityId=c_6142e4a53faeb_xQC3MEX54398'
};

Component({
  properties: {
    postData: {
      type: Object,
      value: {},
      observer: 'syncDisplay'
    }
  },

  data: {
    defaultAvatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200',
    relativeTime: '',
    imageUrls: [],
    videoUrl: '',
    likesList: [],
    likesDisplay: [],
    likesAvatars: [],
    commentsList: [],
    contentDisplay: '',
    contentLinks: [],
    showMore: false,
    contentCollapsed: false,
    locationText: DEFAULT_LOCATION_TEXT,
    commentInput: '',
    commentFocus: false,
    sending: false,
    userProfile: null,
    liked: false,
    canSend: false,
    profileValid: false,
    showActions: false,
    pendingLike: false
  },

  lifetimes: {
    attached() {
      this.loadUserProfile();
      this.loadComments();
      this.syncDisplay();
    }
  },

  pageLifetimes: {
    show() {
      this.loadUserProfile();
      this.updateSendState();
      const pendingId = wx.getStorageSync(PENDING_LIKE_KEY);
      const currentId = this.data.postData && this.data.postData.id ? String(this.data.postData.id) : '';
      const shouldRetry = this.data.pendingLike || (pendingId && currentId && pendingId === currentId);
      if (shouldRetry && this.isProfileValid(this.data.userProfile)) {
        if (pendingId) wx.removeStorageSync(PENDING_LIKE_KEY);
        this.setData({ pendingLike: false });
        this.doToggleLike();
      }
    }
  },

  methods: {
    async resolveCloudImages(images) {
      if (!Array.isArray(images) || images.length === 0) return;
      if (!wx.cloud || !wx.cloud.getTempFileURL) return;

      const fileIdList = [];
      const indexMap = [];

      images.forEach((item, idx) => {
        if (typeof item === 'string' && item.startsWith('cloud://')) {
          fileIdList.push(item);
          indexMap.push({ idx, fileId: item });
        }
      });

      if (fileIdList.length === 0) return;

      const signature = fileIdList.join('|');
      if (this._resolvedFileIdSignature === signature) return;
      this._resolvedFileIdSignature = signature;

      const envId = (getApp().globalData || {}).envId;
      const getTempUrls = () => new Promise((resolve) => {
        wx.cloud.getTempFileURL({
          fileList: fileIdList,
          config: {
            env: envId
          },
          success: (res) => {
            const urlMap = {};
            (res.fileList || []).forEach(item => {
              if (item.fileID && item.tempFileURL) {
                urlMap[item.fileID] = item.tempFileURL;
              }
            });
            resolve(urlMap);
          },
          fail: (error) => {
            console.warn('闁搞儱澧芥晶鏍捶閺夋寧绲婚柤鎯у槻瑜板洦寰勬潏顐バ?', error);
            resolve({});
          }
        });
      });

      const downloadFile = (fileId) => new Promise((resolve) => {
        wx.cloud.downloadFile({
          fileID: fileId,
          config: {
            env: envId
          },
          success: (res) => {
            resolve(res && res.tempFilePath ? res.tempFilePath : '');
          },
          fail: (error) => {
            console.warn('闁搞儱澧芥晶鏍ㄧ▔鐎ｎ厽绁板鎯扮簿鐟?', error);
            resolve('');
          }
        });
      });

      const urlMap = await getTempUrls();

      const nextImages = images.slice();
      const missing = [];
      indexMap.forEach(({ idx, fileId }) => {
        const url = urlMap[fileId];
        if (url) {
          nextImages[idx] = url;
        } else {
          missing.push({ idx, fileId });
        }
      });

      if (missing.length > 0) {
        const downloaded = await Promise.all(
          missing.map(item => downloadFile(item.fileId))
        );
        downloaded.forEach((tempPath, i) => {
          if (tempPath) {
            nextImages[missing[i].idx] = tempPath;
          }
        });
      }

      const resolvedImages = Array.from(new Set(nextImages.filter(item => (
        item && !(typeof item === 'string' && item.startsWith('cloud://'))
      ))));
      this.setData({ imageUrls: resolvedImages });
    },

    async resolveCloudVideo(fileId) {
      const id = typeof fileId === 'string' ? fileId.trim() : '';
      if (!id || !id.startsWith('cloud://')) return;
      if (!wx.cloud) return;

      const envId = (getApp().globalData || {}).envId;
      if (wx.cloud.downloadFile) {
        try {
          const downloadRes = await wx.cloud.downloadFile({
            fileID: id,
            config: { env: envId }
          });
          if (downloadRes && downloadRes.tempFilePath) {
            this.setData({ videoUrl: downloadRes.tempFilePath });
            return;
          }
        } catch (error) {
          // ignore and fallback
        }
      }

      if (!wx.cloud.getTempFileURL) return;
      const url = await new Promise((resolve) => {
        wx.cloud.getTempFileURL({
          fileList: [id],
          config: { env: envId },
          success: (res) => {
            const item = (res.fileList || []).find(x => x && x.fileID === id);
            resolve(item && item.tempFileURL ? item.tempFileURL : '');
          },
          fail: () => resolve('')
        });
      });

      if (url) {
        this.setData({ videoUrl: url });
        return;
      }

      const path = id.replace(/^cloud:\/\/[^/]+\//, '');
      if (!path) return;
      this.setData({ videoUrl: `${STORAGE_BASE_URL}/${path}` });
    },

    parseDate(postData) {
      if (!postData) return null;
      if (postData.createdAt) {
        const createdAt = new Date(postData.createdAt);
        if (!Number.isNaN(createdAt.getTime())) return createdAt;
      }

      if (postData.date) {
        const direct = new Date(postData.date);
        if (!Number.isNaN(direct.getTime())) return direct;

        const match = String(postData.date).match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
        if (match) {
          const year = Number(match[1]);
          const month = Number(match[2]) - 1;
          const day = Number(match[3]);
          const fallback = new Date(year, month, day);
          if (!Number.isNaN(fallback.getTime())) return fallback;
        }
      }

      return null;
    },

    formatRelativeTime(dateObj) {
      if (!dateObj) return '';
      const now = new Date();
      const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const startPost = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
      const diffDays = Math.round((startToday.getTime() - startPost.getTime()) / ONE_DAY_MS);

      if (diffDays === 0) return '\u4eca\u5929';
      if (diffDays === 1) return '\u6628\u5929';
      if (diffDays < 30 && diffDays > 1) return `${dateObj.getDate()}\u65e5`;
      if (diffDays < 365) return `${dateObj.getMonth() + 1}\u6708${dateObj.getDate()}\u65e5`;
      return `${dateObj.getFullYear()}\u5e74${dateObj.getMonth() + 1}\u6708${dateObj.getDate()}\u65e5`;
/*
      if (diffDays === 0) return '濞寸姴锕ら妵?;
      if (diffDays === 1) return '闁哄嫨鍔岄妵?;
      if (diffDays < 30 && diffDays > 1) return `${dateObj.getDate()}闁哄喚娅?
      if (diffDays < 365) return `${dateObj.getMonth() + 1}闁?{dateObj.getDate()}闁哄喚娅?
      return `${dateObj.getFullYear()}妤?{dateObj.getMonth() + 1}闁?{dateObj.getDate()}闁哄喚娅?
*/
    },

    onToggleContent() {
      if (!this.data.showMore) return;
      this.setData({ contentCollapsed: !this.data.contentCollapsed });
    },

    onVideoError(e) {
      const detail = e && e.detail ? e.detail : {};
      console.warn('閻熸瑥妫濋。鍫曞礉閻樼儤绁板鎯扮簿鐟?', {
        postId: this.data.postData && this.data.postData.id ? this.data.postData.id : '',
        src: this.data.videoUrl || '',
        error: detail
      });
    },

    loadUserProfile() {
      const profile = auth.getStoredProfile();
      if (profile && this.isProfileValid(profile)) {
        this.setData({ userProfile: profile }, () => {
          this.syncDisplay();
        });
      } else {
        if (profile && !this.isProfileValid(profile)) {
          auth.clearProfile();
        }
        this.setData({ userProfile: null });
      }
      this.updateSendState();
    },

    saveUserProfile(info) {
      if (!this.isProfileValid(info)) {
        auth.clearProfile();
        this.setData({ userProfile: null });
        this.updateSendState();
        return;
      }
      auth.saveProfile(info);
      this.setData({ userProfile: info });
      this.updateSendState();
    },

    isProfileValid(profile) {
      return auth.isProfileValid(profile);
    },

    updateSendState() {
      const hasContent = String(this.data.commentInput || '').trim().length > 0;
      const profileValid = this.isProfileValid(this.data.userProfile);
      const canSend = Boolean(hasContent);
      this.setData({ canSend, profileValid });
    },

    extractLikeDisplay(likes) {
      if (!Array.isArray(likes)) return { names: [], display: [] };
      const display = likes.map((item) => {
        if (typeof item === 'string') {
          return { nickname: item, avatarUrl: '', avatarFileId: '' };
        }
        if (item && typeof item === 'object') {
          return {
            nickname: item.nickname || item.name || item.user || '',
            avatarUrl: item.avatarUrl || item.avatar || '',
            avatarFileId: item.avatarFileId || ''
          };
        }
        return { nickname: '', avatarUrl: '', avatarFileId: '' };
      }).filter(item => item.nickname);
      const names = display.map(item => item.nickname);
      return { names, display };
    },

    parseContentLinks(rawContent) {
      const contentWithBreak = String(rawContent || '')
        .replace(/(\s|\u3000)*\u539f\u56fe\s*$/, '')
        .replace(WEIBO_MEDIA_SUFFIX_RE, '')
        .replace(GROUP_IMAGES_HINT_RE, '')
        .replace(/\\n/g, '\n');

      const contentWithoutMdLinks = contentWithBreak.replace(
        /\[([^\]\n]{1,80})\]\((https?:\/\/[^\s)]+)\)/ig,
        '$1'
      );

      const contentWithoutPlainUrls = contentWithoutMdLinks
        .replace(/https?:\/\/[^\s]+/ig, '')
        .replace(/(\u5fae\u535a\u539f\u6587|\u67e5\u770b\u8be6\u60c5)/g, '')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

      return {
        contentDisplay: contentWithoutPlainUrls || contentWithoutMdLinks,
        links: []
      };
    },

    async resolveAvatarUrls(list = []) {
      if (!Array.isArray(list) || list.length === 0) return list;
      if (!wx.cloud || !wx.cloud.getTempFileURL) return list;

      const fileIdList = [];
      const indexMap = [];

      list.forEach((item, idx) => {
        const fileId = item && item.avatarFileId ? String(item.avatarFileId) : '';
        const url = item && item.avatarUrl ? String(item.avatarUrl) : '';
        const candidate = fileId || (url.startsWith('cloud://') ? url : '');
        if (candidate && candidate.startsWith('cloud://')) {
          fileIdList.push(candidate);
          indexMap.push({ idx, fileId: candidate });
        }
      });

      if (fileIdList.length === 0) return list;

      const envId = (getApp().globalData || {}).envId;
      const urlMap = await new Promise((resolve) => {
        wx.cloud.getTempFileURL({
          fileList: fileIdList,
          config: { env: envId },
          success: (res) => {
            const map = {};
            (res.fileList || []).forEach(item => {
              if (item.fileID && item.tempFileURL) {
                map[item.fileID] = item.tempFileURL;
              }
            });
            resolve(map);
          },
          fail: () => resolve({})
        });
      });

      const nextList = list.map(item => ({ ...item }));
      indexMap.forEach(({ idx, fileId }) => {
        const url = urlMap[fileId];
        if (url && nextList[idx]) {
          nextList[idx].avatarUrl = url;
        }
      });

      return nextList;
    },

    syncDisplay() {
      const postData = this.data.postData || {};
      const dateObj = this.parseDate(postData);
      const rawImageUrls = Array.isArray(postData.images) ? postData.images : [];
      const uniqueImageUrls = Array.from(new Set(rawImageUrls.map(item => String(item || '').trim()).filter(Boolean)));
      const imageUrls = uniqueImageUrls.filter(item => !(typeof item === 'string' && item.startsWith('cloud://')));
      const videoCandidate = String(postData.videoUrl || postData.video || postData.videoFileId || '').trim();
      const baseLikes = Array.isArray(postData.likes) ? postData.likes.slice() : [];
      const likeDisplay = this.extractLikeDisplay(baseLikes);
      const rawContent = String(postData.content || '');
      const parsedContent = this.parseContentLinks(rawContent);
      const contentDisplay = parsedContent.contentDisplay;
      const contentLinks = parsedContent.links;
      const userProfile = this.data.userProfile;
      const app = getApp();
      const openid = app && app.globalData ? app.globalData.openid : '';
      const liked = Boolean(
        openid && baseLikes.some(item => item && typeof item === 'object' && item.openid === openid)
      ) || Boolean(userProfile && likeDisplay.names.includes(userProfile.nickname));
      const isLong = contentDisplay.length > 120;
      let contentCollapsed = this.data.contentCollapsed;
      if (this._currentPostId !== postData.id) {
        contentCollapsed = isLong;
        this._currentPostId = postData.id;
      }
      const likesAvatars = likeDisplay.display.filter(item => item.avatarUrl);

      const displayTime = postData.date ? String(postData.date) : this.formatRelativeTime(dateObj);
      const rawLocationText = postData.location ? String(postData.location) : DEFAULT_LOCATION_TEXT;
      const locationText = (rawLocationText === LEGACY_LOCATION_TEXT || rawLocationText === LEGACY_LOCATION_TEXT_V2)
        ? DEFAULT_LOCATION_TEXT
        : rawLocationText;
      const videoUrl = (videoCandidate && !videoCandidate.startsWith('cloud://')) ? videoCandidate : '';

      this.setData({
        relativeTime: displayTime,
        imageUrls,
        videoUrl,
        likesList: likeDisplay.names,
        likesDisplay: likeDisplay.display,
        likesAvatars,
        contentDisplay,
        contentLinks,
        liked,
        showMore: isLong,
        contentCollapsed,
        locationText
      });

      this.resolveAvatarUrls(likeDisplay.display).then((resolved) => {
        if (resolved && resolved.length) {
          this.setData({
            likesDisplay: resolved,
            likesAvatars: resolved.filter(item => item.avatarUrl)
          });
        }
      });

      this.resolveCloudImages(uniqueImageUrls);
      if (videoCandidate && videoCandidate.startsWith('cloud://')) {
        this.resolveCloudVideo(videoCandidate);
      }
    },

    getCurrentOpenid() {
      const app = getApp();
      return app && app.globalData && app.globalData.openid
        ? String(app.globalData.openid)
        : '';
    },

    isOwnComment(comment = {}) {
      const ownerOpenid = String(comment.openid || '').trim();
      const currentOpenid = this.getCurrentOpenid();
      if (ownerOpenid && currentOpenid) {
        return ownerOpenid === currentOpenid;
      }
      return Boolean(comment.isMine);
    },

    normalizeCommentItem(item = {}) {
      const payload = (item && typeof item === 'object') ? item : {};
      const openid = String(payload.openid || '').trim();
      const currentOpenid = this.getCurrentOpenid();
      return {
        id: String(payload._id || payload.id || payload.commentId || ''),
        postId: String(payload.postId || ''),
        user: String(payload.user || payload.nickname || '\u533f\u540d\u7528\u6237'),
        text: String(payload.text || payload.content || ''),
        avatarUrl: String(payload.avatarUrl || payload.avatar || ''),
        avatarFileId: String(payload.avatarFileId || ''),
        openid,
        isMine: Boolean(openid && currentOpenid && openid === currentOpenid)
      };
    },

    loadComments() {
      const { id, comments = [] } = this.data.postData || {};
      const baseComments = Array.isArray(comments)
        ? comments.map(item => this.normalizeCommentItem(item))
        : [];

      this.resolveAvatarUrls(baseComments).then((resolvedBase) => {
        this.setData({ commentsList: resolvedBase });
      });

      if (!id) return;

      wx.cloud.callFunction({
        name: 'comments',
        data: {
          action: 'list',
          postId: String(id)
        },
        success: (res) => {
          const list = (res.result && res.result.code === 0 && Array.isArray(res.result.data))
            ? res.result.data
            : [];

          const cloudComments = list.map(item => this.normalizeCommentItem(item));

          const merged = baseComments.concat(cloudComments);
          this.resolveAvatarUrls(merged).then((resolved) => {
            this.setData({
              commentsList: resolved
            });
          });
        },
        fail: () => {}
      });
    },

    onToggleActions() {
      this.setData({ showActions: !this.data.showActions });
    },

    onHideActions() {
      if (this.data.showActions) {
        this.setData({ showActions: false });
      }
    },

    onOpenProfile() {
      if (this._openingProfile) return;
      this._openingProfile = true;
      wx.navigateTo({
        url: '/pages/auth/auth',
        complete: () => {
          setTimeout(() => {
            this._openingProfile = false;
          }, 300);
        }
      });
    },

    redirectToProfileSetting() {
/*
      wx.showToast({ title: '閻犲洤鍢查崢娑氭媼閸撗呮瀭闁哄嫮鏁歌ⅷ闁告粌鑻妵鏃堝磽?, icon: 'none' });
*/
      wx.showToast({ title: '\u8bf7\u5148\u5b8c\u5584\u4e2a\u4eba\u8d44\u6599', icon: 'none' });
      this.onOpenProfile();
    },

    async onGetUserProfile(e, cb) {
      let callback = null;
      let event = e;
      if (typeof e === 'function') {
        callback = e;
        event = null;
      } else if (typeof cb === 'function') {
        callback = cb;
      }

      if (event && event.detail && event.detail.userInfo) {
        let profile = auth.normalizeProfile(event.detail.userInfo);
        if (!auth.isProfileValid(profile) && auth.isDevtools()) {
          profile = {
/*
            nickname: '鐎殿喒鍋撻柛娆愬灱閳ь剙鎳庢导鎰板礂妞嬪孩鏆忛柟?,
*/
            nickname: '\u5fae\u4fe1\u7528\u6237',
            avatarUrl: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200'
          };
        }
        this.saveUserProfile(profile);
        this.syncDisplay();
        if (this.isProfileValid(profile)) {
          await auth.syncUserDoc(profile);
          if (callback) callback();
          return;
        }
        wx.showToast({ title: '闁哄牜浜ｉ獮蹇涘矗閺嵮冪厒濠㈣埖娼欓崕姘跺及閻㈡晫鐐烘晬瀹€鍐惧殲闂佹彃绉甸弻濠囧箳閸喐缍€', icon: 'none' });
        return;
      }

      try {
        const profile = await auth.ensureUserProfile({
          force: this.shouldForceProfilePrompt()
        });
        this.saveUserProfile(profile);
        this.syncDisplay();
        if (!this.isProfileValid(profile)) {
          wx.showToast({ title: '闁哄牜浜ｉ獮蹇涘矗閺嵮冪厒濠㈣埖娼欓崕姘跺及閻㈡晫鐐烘晬瀹€鍐惧殲闂佹彃绉甸弻濠囧箳閸喐缍€', icon: 'none' });
          return;
        }
        if (callback) callback();
      } catch (err) {
/*
        wx.showToast({ title: '闁哄牜浜濆鍧楀级閸愩劊浠堥柛宥呯箲濡偓缂?, icon: 'none' });
*/
        wx.showToast({ title: '\u83b7\u53d6\u7528\u6237\u4fe1\u606f\u5931\u8d25', icon: 'none' });
      }
    },

    ensureProfile(cb) {
      const forcePrompt = this.shouldForceProfilePrompt();
      if (this.isProfileValid(this.data.userProfile) && !forcePrompt) {
        cb && cb();
        return;
      }
      wx.showToast({ title: '閻犲洤鍢查崢娑氣偓鐟拌嫰閺夎姤绌遍埄鍐х礀', icon: 'none' });
      this.onOpenProfile();
    },

    shouldForceProfilePrompt() {
      if (!FORCE_AUTH_IN_DEVTOOLS) return false;
      return auth.isDevtools();
    },

    onToggleLike() {
      this.setData({ showActions: false });
      if (!this.isProfileValid(this.data.userProfile)) {
        const postId = this.data.postData && this.data.postData.id ? String(this.data.postData.id) : '';
        if (postId) wx.setStorageSync(PENDING_LIKE_KEY, postId);
        this.setData({ pendingLike: true });
        this.redirectToProfileSetting();
        return;
      }
      wx.removeStorageSync(PENDING_LIKE_KEY);
      this.setData({ pendingLike: false });
      this.doToggleLike();
    },

    doToggleLike() {
      const postId = this.data.postData.id;
      if (!postId) return;

      wx.cloud.callFunction({
        name: 'posts',
        data: {
          action: 'toggleLike',
          postId: String(postId),
          payload: {
            nickname: this.data.userProfile.nickname || '',
            avatarUrl: this.data.userProfile.avatarUrl || '',
            avatarFileId: this.data.userProfile.avatarFileId || ''
          }
        },
        success: (res) => {
          const result = res && res.result ? res.result : {};
          if (result.code === 0 && result.data) {
            const likeDisplay = this.extractLikeDisplay(result.data.likes || []);
            this.setData({
              'postData.likes': result.data.likes || [],
              likesList: likeDisplay.names,
              likesDisplay: likeDisplay.display,
              liked: Boolean(result.data.liked)
            });
            this.resolveAvatarUrls(likeDisplay.display).then((resolved) => {
              if (resolved && resolved.length) {
                this.setData({
                  likesDisplay: resolved,
                  likesAvatars: resolved.filter(item => item.avatarUrl)
                });
              }
            });
          } else {
/*
/*
            const msg = result && result.message
              ? String(result.message)
/*
              : '闁绘劗顢婄粋鎰緞鏉堫偉袝闁挎稑鐭侀顒傜矙瀹ュ懏鍊甸柛鎰Х閻?;
              : '\u70b9\u8d5e\u5931\u8d25';
*/
            const msg = res && res.result && res.result.message
              ? res.result.message
              : '\u53d1\u9001\u5931\u8d25';
            console.warn('comment add failed:', res && res.result ? res.result : res);
            wx.showToast({ title: msg, icon: 'none' });
          }
        },
        fail: (err) => {
/*
/*
/*
/*
          const msg = err && err.errMsg ? err.errMsg : '闁绘劗顢婄粋鎰緞鏉堫偉袝闁挎稑鐭侀顒傜矙瀹ュ懏鍊甸柛鎰Х閻?;
*/
          const msg = err && err.errMsg ? err.errMsg : '\u53d1\u9001\u5931\u8d25';
          console.error('comment add failed:', err);
          wx.showToast({ title: msg, icon: 'none' });
        }
      });
    },

    onFocusComment() {
      this.setData({ showActions: false });
      if (!this.isProfileValid(this.data.userProfile)) {
        this.setData({ commentFocus: false });
        this.redirectToProfileSetting();
        return;
      }
      this.setData({ commentFocus: true });
    },

    onCommentFocus() {
      if (!this.isProfileValid(this.data.userProfile)) {
        this.setData({ commentFocus: false });
        this.redirectToProfileSetting();
      }
    },

    onCommentInput(e) {
      this.setData({ commentInput: e.detail.value });
      this.updateSendState();
    },

    onSendComment() {
      const { id } = this.data.postData;
      const content = String(this.data.commentInput || '').trim();
      const userProfile = this.data.userProfile || {};

      if (!id) return;
      if (!content) {
/*
        wx.showToast({ title: '閻犲洨鏌夌欢顓㈠礂閵夈劎妲戦悹浣告惈閸炲鈧?, icon: 'none' });
*/
        wx.showToast({ title: '\u8bf7\u8f93\u5165\u8bc4\u8bba\u5185\u5bb9', icon: 'none' });
        return;
      }
      if (!this.isProfileValid(userProfile)) {
        this.redirectToProfileSetting();
        return;
      }

      if (this.data.sending) return;

      this.setData({ sending: true });

      wx.cloud.callFunction({
        name: 'comments',
        data: {
          action: 'add',
          postId: String(id),
          content,
          nickname: userProfile.nickname || '',
          avatarUrl: userProfile.avatarUrl || '',
          avatarFileId: userProfile.avatarFileId || ''
        },
        success: (res) => {
          if (res.result && res.result.code === 0 && res.result.data) {
            const newItem = this.normalizeCommentItem({
              id: res.result.data.id || '',
              postId: String(id),
              user: res.result.data.user || '\u533f\u540d\u7528\u6237',
              content: res.result.data.content || content,
              avatarUrl: res.result.data.avatarUrl || userProfile.avatarUrl || '',
              avatarFileId: res.result.data.avatarFileId || userProfile.avatarFileId || '',
              openid: this.getCurrentOpenid()
            });

            const merged = this.data.commentsList.concat([newItem]);
            const currentCount = Number((this.data.postData && this.data.postData.commentCount) || 0);
            this.resolveAvatarUrls(merged).then((resolved) => {
              this.setData({
                commentsList: resolved,
                commentInput: '',
                commentFocus: false,
                'postData.commentCount': currentCount + 1
              });
            });
          } else {
/*
            const msg = res && res.result && res.result.message ? res.result.message : '闁告瑦鍨块埀顑跨閵囨垹鎷归妷顖滅閻犲洭顥撻埣銏ゅ触鎼粹€虫櫃閻?;
            console.warn('閻犲洤瀚鎴﹀矗閹达腹鍋撴担鎼炰杭閻?', res && res.result ? res.result : res);
*/
            const msg = res && res.result && res.result.message
              ? res.result.message
              : '\u53d1\u9001\u5931\u8d25';
            console.warn('comment add failed:', res && res.result ? res.result : res);
            wx.showToast({ title: msg, icon: 'none' });
          }
        },
        fail: (err) => {
          const msg = err && err.errMsg ? err.errMsg : '\u53d1\u9001\u5931\u8d25';
          console.error('comment add failed:', err);
          wx.showToast({ title: msg, icon: 'none' });
        },
        complete: () => {
          this.setData({ sending: false });
          this.updateSendState();
        }
      });
    },

    onCommentLongPress(e) {
      const index = Number(e && e.currentTarget && e.currentTarget.dataset
        ? e.currentTarget.dataset.index
        : -1);
      if (index < 0 || Number.isNaN(index)) return;

      const comments = Array.isArray(this.data.commentsList) ? this.data.commentsList : [];
      const target = comments[index];
      if (!target || !target.id) return;
      if (!this.isOwnComment(target)) return;

      wx.showActionSheet({
        itemList: ['闁告帞濞€濞呭海鎷犻崟顕呭晥'],
        itemColor: '#fa5151',
        success: (res) => {
          if (!res || res.tapIndex !== 0) return;
          this.deleteOwnComment(target, index);
        }
      });
    },

    deleteOwnComment(targetComment, fallbackIndex) {
      const commentId = String(targetComment && targetComment.id ? targetComment.id : '').trim();
      const postId = String(this.data.postData && this.data.postData.id ? this.data.postData.id : '').trim();
      if (!commentId || !postId) return;
      if (this._deletingCommentId === commentId) return;
      this._deletingCommentId = commentId;

      wx.cloud.callFunction({
        name: 'comments',
        data: {
          action: 'delete',
          postId,
          commentId
        },
        success: (res) => {
          const result = res && res.result ? res.result : {};
          if (result.code !== 0) {
            wx.showToast({ title: result.message || '\u5220\u9664\u5931\u8d25', icon: 'none' });
            return;
          }

          const comments = Array.isArray(this.data.commentsList) ? this.data.commentsList : [];
          const nextComments = comments.filter((item, idx) => {
            if (!item) return false;
            if (String(item.id || '') === commentId) return false;
            return idx !== fallbackIndex;
          });
          const currentCount = Number((this.data.postData && this.data.postData.commentCount) || 0);
          this.setData({
            commentsList: nextComments,
            'postData.commentCount': currentCount > 0 ? currentCount - 1 : 0
          });
          wx.showToast({ title: '\u5220\u9664\u6210\u529f', icon: 'none' });
        },
        fail: (err) => {
          const msg = err && err.errMsg ? err.errMsg : '\u5220\u9664\u5931\u8d25';
          wx.showToast({ title: msg, icon: 'none' });
        },
        complete: () => {
          this._deletingCommentId = '';
        }
      });
    },

    onTapLocation() {
      wx.navigateToMiniProgram({
        appId: LIURUN_APP.appId,
        path: LIURUN_APP.path,
        envVersion: 'release',
        success: () => {},
        fail: () => {
          wx.showToast({ title: '\u6253\u5f00\u5218\u6da6\u670b\u53cb\u5708\u5931\u8d25', icon: 'none' });
        }
      });
    },

    onTapContentLink(e) {
      const url = e && e.currentTarget && e.currentTarget.dataset
        ? String(e.currentTarget.dataset.url || '')
        : '';
      if (!url) return;

      wx.navigateTo({
        url: `/pages/webview/webview?url=${encodeURIComponent(url)}`,
        fail: () => {
          wx.setClipboardData({
            data: url,
            success: () => {
              wx.showToast({
                title: '\u5df2\u590d\u5236\u94fe\u63a5',
                icon: 'none'
              });
            }
          });
        }
      });
    },

    onPreviewImage(e) {
      const { urls, current } = e.currentTarget.dataset;
      if (!urls || !urls.length) return;
      wx.previewImage({
        urls,
        current
      });
    }
  }
});
