const auth = require('../../utils/auth');

Page({
  data: {
    postId: null,
    post: {
      username: '岛民',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200',
      time: '',
      content: '',
      images: [],
      location: '',
      likes: 0,
      isLiked: false,
      link: null
    },
    comments: [],
    userAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200',
    commentContent: '',
    replyTo: '',
    replyToId: null,
    focusComment: false
  },

  onLoad(options) {
    const profile = auth.getStoredProfile();
    if (profile && profile.avatarUrl) {
      this.setData({ userAvatar: profile.avatarUrl });
    }

    if (options.id) {
      this.setData({
        postId: options.id
      });
      this.loadPostDetail(options.id);
      this.loadComments(options.id);
    }
  },

  onShow() {
    const profile = auth.getStoredProfile();
    if (profile && profile.avatarUrl) {
      this.setData({ userAvatar: profile.avatarUrl });
    }
  },

  formatDate(dateObj) {
    if (!dateObj || !(dateObj instanceof Date)) return '';
    const year = dateObj.getFullYear();
    const month = dateObj.getMonth() + 1;
    const day = dateObj.getDate();
    return `${year}年${month}月${day}日`;
  },

  normalizeDate(rawDate) {
    if (!rawDate) return null;
    if (rawDate instanceof Date) return rawDate;
    if (typeof rawDate === 'object' && typeof rawDate.toDate === 'function') {
      return rawDate.toDate();
    }
    const parsed = new Date(rawDate);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  },

  normalizeLink(link, fallbackCover) {
    if (!link) return null;
    if (typeof link === 'object') {
      return {
        cover: link.cover || fallbackCover || '',
        title: link.title || link.url || '相关链接',
        desc: link.desc || link.url || '',
        url: link.url || ''
      };
    }
    return {
      cover: fallbackCover || '',
      title: String(link),
      desc: String(link),
      url: String(link)
    };
  },

  async resolveAvatarUrls(list = []) {
    if (!Array.isArray(list) || list.length === 0) return list;
    if (!wx.cloud || !wx.cloud.getTempFileURL) return list;

    const fileIdList = [];
    const indexMap = [];
    list.forEach((item, idx) => {
      const fileId = item && item.avatarFileId ? String(item.avatarFileId) : '';
      const url = item && item.avatar ? String(item.avatar) : '';
      const candidate = fileId || (url.startsWith('cloud://') ? url : '');
      if (candidate && candidate.startsWith('cloud://')) {
        fileIdList.push(candidate);
        indexMap.push({ idx, fileId: candidate });
      }
    });

    if (fileIdList.length === 0) return list;

    const envId = getApp().globalData.envId;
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
        nextList[idx].avatar = url;
      }
    });

    return nextList;
  },

  async ensureProfile() {
    const profile = auth.getStoredProfile();
    if (auth.isProfileValid(profile)) {
      if (profile.avatarUrl) {
        this.setData({ userAvatar: profile.avatarUrl });
      }
      return profile;
    }
    wx.showToast({ title: '请先完善信息', icon: 'none' });
    wx.navigateTo({ url: '/pages/auth/auth' });
    return null;
  },

  async loadPostDetail(id) {
    wx.showLoading({
      title: '加载中...'
    });

    try {
      const envId = getApp().globalData.envId;
      const res = await wx.cloud.callFunction({
        name: 'posts',
        data: {
          action: 'getById',
          postId: String(id)
        },
        config: {
          env: envId
        }
      });
      const doc = (res.result && res.result.code === 0 && res.result.data) ? res.result.data : {};
      const createdAt = this.normalizeDate(doc.createdAt);
      const fallbackCover = (Array.isArray(doc.images) && doc.images.length > 0) ? doc.images[0] : '';
      const likeList = Array.isArray(doc.likes) ? doc.likes : [];

      const post = {
        id: doc._id,
        username: doc.authorName || '岛民',
        avatar: doc.authorAvatar || 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200',
        time: doc.date || (createdAt ? this.formatDate(createdAt) : ''),
        content: doc.content || '',
        images: Array.isArray(doc.images) ? doc.images : [],
        location: doc.location || '',
        link: this.normalizeLink(doc.link, fallbackCover),
        likes: likeList.length,
        isLiked: false
      };

      this.setData({ post });
      wx.hideLoading();
    } catch (error) {
      wx.hideLoading();
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      });
      console.error('加载详情失败:', error);
    }
  },

  async loadComments(postId) {
    if (!postId) return;

    wx.cloud.callFunction({
      name: 'comments',
      data: {
        action: 'list',
        postId: String(postId)
      },
      config: {
        env: getApp().globalData.envId
      },
      success: (res) => {
        const list = (res.result && res.result.code === 0 && Array.isArray(res.result.data))
          ? res.result.data
          : [];

        const comments = list.map(item => ({
          id: item._id || item.id || `${Date.now()}_${Math.random()}`,
          username: item.user || '岛民',
          avatar: item.avatarUrl || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200',
          avatarFileId: item.avatarFileId || '',
          time: item.createdAt ? this.formatDate(this.normalizeDate(item.createdAt)) : '刚刚',
          content: item.content || '',
          likes: 0,
          isLiked: false,
          replies: []
        }));

        this.resolveAvatarUrls(comments).then((resolved) => {
          this.setData({ comments: resolved });
        });
      },
      fail: () => {}
    });
  },

  // 预览图片
  onPreviewImage(e) {
    const urls = e.currentTarget.dataset.urls;
    const current = e.currentTarget.dataset.current;
    
    wx.previewImage({
      urls: urls,
      current: current
    });
  },

  // 点击链接
  onLinkTap() {
    wx.showToast({
      title: '链接功能开发中',
      icon: 'none'
    });
  },

  // 点赞动态
  async onLikeTap() {
    const profile = await this.ensureProfile();
    if (!profile) return;

    const post = this.data.post;
    post.isLiked = !post.isLiked;
    post.likes += post.isLiked ? 1 : -1;

    this.setData({
      post: post
    });

    if (post.isLiked) {
      wx.vibrateShort({
        type: 'light'
      });
    }
  },

  // 聚焦评论输入框
  async onFocusComment() {
    this.setData({
      focusComment: true,
      replyTo: '',
      replyToId: null
    });
  },

  // 分享
  onShare() {
    wx.showShareMenu({
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline']
    });
  },

  // 评论点赞
  async onCommentLike(e) {
    const profile = await this.ensureProfile();
    if (!profile) return;

    const commentId = e.currentTarget.dataset.id;
    const comments = this.data.comments;
    const index = comments.findIndex(c => c.id === commentId);
    
    if (index !== -1) {
      comments[index].isLiked = !comments[index].isLiked;
      comments[index].likes += comments[index].isLiked ? 1 : -1;
      
      this.setData({
        comments: comments
      });

      if (comments[index].isLiked) {
        wx.vibrateShort({
          type: 'light'
        });
      }
    }
  },

  // 回复评论
  onReply(e) {
    const commentId = e.currentTarget.dataset.id;
    const username = e.currentTarget.dataset.username;
    
    this.setData({
      replyTo: username,
      replyToId: commentId,
      focusComment: true
    });
  },

  // 输入评论
  onCommentInput(e) {
    this.setData({
      commentContent: e.detail.value
    });
  },

  // 发送评论
  async onSendComment() {
    if (!this.data.commentContent.trim()) {
      return;
    }

    const profile = await this.ensureProfile();
    if (!profile) return;

    const content = this.data.replyTo
      ? `回复 ${this.data.replyTo}: ${this.data.commentContent.trim()}`
      : this.data.commentContent.trim();

    wx.showLoading({
      title: '发送中...'
    });

    wx.cloud.callFunction({
      name: 'comments',
      data: {
        action: 'add',
        postId: String(this.data.postId),
        content,
        nickname: profile.nickname || '岛民',
        avatarUrl: profile.avatarUrl || '',
        avatarFileId: profile.avatarFileId || '',
        replyTo: this.data.replyTo || '',
        replyToId: this.data.replyToId || ''
      },
      config: {
        env: getApp().globalData.envId
      },
      success: (res) => {
        wx.hideLoading();

        if (res.result && res.result.code === 0 && res.result.data) {
          const newItem = {
            id: res.result.data.id || `${Date.now()}`,
            username: res.result.data.user || profile.nickname || '岛民',
            avatar: res.result.data.avatarUrl || profile.avatarUrl || this.data.userAvatar,
            avatarFileId: res.result.data.avatarFileId || profile.avatarFileId || '',
            time: '刚刚',
            content: res.result.data.content || content,
            likes: 0,
            isLiked: false,
            replies: []
          };
          const merged = [newItem, ...this.data.comments];
          this.resolveAvatarUrls(merged).then((resolved) => {
            this.setData({
              comments: resolved,
              commentContent: '',
              replyTo: '',
              replyToId: null,
              focusComment: false
            });
          });

          wx.showToast({
            title: '评论成功',
            icon: 'success'
          });
        } else {
          const msg = res && res.result && res.result.message
            ? String(res.result.message)
            : '评论失败，请稍后再试';
          wx.showToast({
            title: msg,
            icon: 'none'
          });
        }
      },
      fail: (err) => {
        wx.hideLoading();
        wx.showToast({
          title: '评论失败，请稍后再试',
          icon: 'none'
        });
        console.error('评论失败:', err);
      }
    });
  },

  // 分享到朋友圈
  onShareAppMessage() {
    return {
      title: this.data.post.content.substring(0, 30) + '...',
      path: `/pages/detail/detail?id=${this.data.postId}`,
      imageUrl: this.data.post.images && this.data.post.images.length > 0 
        ? this.data.post.images[0] 
        : ''
    };
  }
});

