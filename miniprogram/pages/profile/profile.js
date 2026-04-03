Page({
  data: {
    userInfo: {
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400',
      username: '岛民',
      bio: '热爱生活 | 旅行摄影 | 美食探店',
      tags: ['咖啡爱好者', '旅行达人', '摄影师'],
      stats: {
        posts: 0,
        following: 0,
        followers: 0,
        likes: 0
      }
    },
    menuItems: [
      {
        id: 'favorites',
        title: '我的收藏',
        icon: 'https://img.icons8.com/ios-filled/50/FF6B9D/like--v1.png'
      },
      {
        id: 'history',
        title: '浏览历史',
        icon: 'https://img.icons8.com/ios-filled/50/FF6B9D/clock--v1.png'
      },
      {
        id: 'drafts',
        title: '草稿箱',
        icon: 'https://img.icons8.com/ios-filled/50/FF6B9D/edit--v1.png',
        badge: '3'
      },
      {
        id: 'settings',
        title: '设置',
        icon: 'https://img.icons8.com/ios-filled/50/FF6B9D/settings--v1.png'
      }
    ],
    filterTabs: [
      { id: 'all', label: '全部' },
      { id: 'images', label: '图片' },
      { id: 'links', label: '链接' }
    ],
    currentFilter: 'all',
    myPosts: []
  },

  onLoad() {
    this.initProfile();
  },

  async getOpenId() {
    const cached = wx.getStorageSync('openid');
    if (cached) return cached;

    const res = await wx.cloud.callFunction({
      name: 'getOpenId',
      config: {
        env: getApp().globalData.envId
      }
    });

    const openid = res && res.result && res.result.openid;
    if (!openid) {
      throw new Error('获取用户身份失败');
    }

    wx.setStorageSync('openid', openid);
    return openid;
  },

  async ensureUserDoc() {
    const envId = getApp().globalData.envId;
    const profile = wx.getStorageSync('commentUserProfile') || {};

    const res = await wx.cloud.callFunction({
      name: 'users',
      data: {
        action: 'getOrCreate',
        profile: {
          nickname: profile.nickname || '',
          avatarUrl: profile.avatarUrl || ''
        }
      },
      config: {
        env: envId
      }
    });

    if (res.result && res.result.code === 0 && res.result.data) {
      return res.result.data;
    }

    throw new Error(res.result && res.result.message ? res.result.message : '获取用户失败');
  },

  async initProfile() {
    try {
      const userDoc = await this.ensureUserDoc();

      this.setData({
        userInfo: {
          avatar: userDoc.avatar || this.data.userInfo.avatar,
          username: userDoc.username || this.data.userInfo.username,
          bio: userDoc.bio || this.data.userInfo.bio,
          tags: Array.isArray(userDoc.tags) ? userDoc.tags : this.data.userInfo.tags,
          stats: userDoc.stats || this.data.userInfo.stats
        }
      });

      await this.loadMyPosts();
    } catch (error) {
      console.error('加载用户信息失败:', error);
    }
  },

  async resolvePostCovers(posts) {
    const fileIdList = [];
    posts.forEach((post) => {
      if (!post.cover && post.imageFileIds && post.imageFileIds.length > 0) {
        fileIdList.push(post.imageFileIds[0]);
      }
    });

    if (fileIdList.length === 0) return posts;

    try {
      const envId = getApp().globalData.envId;
      const res = await wx.cloud.getTempFileURL({
        fileList: fileIdList,
        config: {
          env: envId
        }
      });

      const urls = (res.fileList || [])
        .map(item => item.tempFileURL)
        .filter(Boolean);

      let pointer = 0;

      posts.forEach((post) => {
        if (!post.cover && post.imageFileIds && post.imageFileIds.length > 0) {
          post.cover = urls[pointer] || '';
          pointer += 1;
        }
      });
    } catch (error) {
      console.warn('封面加载失败:', error);
    }

    return posts;
  },

  async loadMyPosts() {
    const envId = getApp().globalData.envId;
    const res = await wx.cloud.callFunction({
      name: 'posts',
      data: {
        action: 'listByOpenid',
        limit: 50
      },
      config: {
        env: envId
      }
    });

    const posts = (res.result && res.result.code === 0 && Array.isArray(res.result.data))
      ? res.result.data
      : [];

    const mappedPosts = posts.map(item => {
      const images = Array.isArray(item.images) ? item.images : [];
      const likes = Array.isArray(item.likes) ? item.likes.length : 0;

      return {
        id: item._id,
        cover: images[0] || '',
        imageFileIds: Array.isArray(item.imageFileIds) ? item.imageFileIds : [],
        likes,
        comments: item.commentCount || 0
      };
    });

    const resolvedPosts = await this.resolvePostCovers(mappedPosts);

    const totalLikes = resolvedPosts.reduce((sum, item) => sum + (item.likes || 0), 0);

    this.setData({
      myPosts: resolvedPosts,
      userInfo: {
        ...this.data.userInfo,
        stats: {
          ...this.data.userInfo.stats,
          posts: resolvedPosts.length,
          likes: totalLikes
        }
      }
    });
  },

  // 编辑资料
  onEditProfile() {
    wx.showToast({
      title: '编辑功能开发中',
      icon: 'none'
    });
  },

  // 点击统计数据
  onStatTap(e) {
    const type = e.currentTarget.dataset.type;
    wx.showToast({
      title: `查看${type}`,
      icon: 'none'
    });
  },

  // 点击菜单项
  onMenuTap(e) {
    const id = e.currentTarget.dataset.id;
    
    switch(id) {
      case 'favorites':
        wx.showToast({
          title: '我的收藏',
          icon: 'none'
        });
        break;
      case 'history':
        wx.showToast({
          title: '浏览历史',
          icon: 'none'
        });
        break;
      case 'drafts':
        wx.showToast({
          title: '草稿箱',
          icon: 'none'
        });
        break;
      case 'settings':
        wx.showToast({
          title: '设置',
          icon: 'none'
        });
        break;
    }
  },

  // 切换筛选
  onFilterChange(e) {
    const id = e.currentTarget.dataset.id;
    this.setData({
      currentFilter: id
    });

    wx.showLoading({
      title: '加载中...'
    });

    setTimeout(() => {
      wx.hideLoading();
    }, 500);
  },

  // 点击动态
  onPostTap(e) {
    const postId = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/detail/detail?id=${postId}`
    });
  },

  // 去发布
  onGoPublish() {
    wx.switchTab({
      url: '/pages/publish/publish'
    });
  },

  // 分享用户主页
  onShareAppMessage() {
    return {
      title: `${this.data.userInfo.username}的主页`,
      path: '/pages/profile/profile',
      imageUrl: this.data.userInfo.avatar
    };
  }
});

