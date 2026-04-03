Page({
  data: {
    content: '',
    images: [],
    link: '',
    location: '',
    selectedVisibility: 'public',
    visibilityOptions: [
      {
        id: 'public',
        label: '公开',
        icon: 'https://img.icons8.com/ios/50/999999/worldwide-location--v1.png'
      },
      {
        id: 'friends',
        label: '仅好友可见',
        icon: 'https://img.icons8.com/ios/50/999999/group--v1.png'
      },
      {
        id: 'private',
        label: '仅自己可见',
        icon: 'https://img.icons8.com/ios/50/999999/lock--v1.png'
      }
    ],
    showLinkInput: false,
    canPublish: false
  },

  onLoad() {
    console.log('Publish page loaded');
  },

  // 输入内容
  onContentInput(e) {
    const content = e.detail.value;
    this.setData({
      content: content,
      canPublish: this.checkCanPublish(content, this.data.images)
    });
  },

  // 检查是否可以发布
  checkCanPublish(content, images) {
    return content.trim().length > 0 || images.length > 0;
  },

  // 选择图片
  onChooseImage() {
    const maxCount = 9 - this.data.images.length;
    
    wx.chooseImage({
      count: maxCount,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const images = [...this.data.images, ...res.tempFilePaths];
        this.setData({
          images: images,
          canPublish: this.checkCanPublish(this.data.content, images)
        });
      }
    });
  },

  // 删除图片
  onDeleteImage(e) {
    const index = e.currentTarget.dataset.index;
    const images = this.data.images;
    images.splice(index, 1);
    
    this.setData({
      images: images,
      canPublish: this.checkCanPublish(this.data.content, images)
    });
  },

  // 显示链接输入
  onShowLinkInput() {
    this.setData({
      showLinkInput: true,
      link: ''
    });
  },

  // 输入链接
  onLinkInput(e) {
    this.setData({
      link: e.detail.value
    });
  },

  // 移除链接
  onRemoveLink() {
    this.setData({
      link: '',
      showLinkInput: false
    });
  },

  // 选择可见性
  onSelectVisibility(e) {
    const id = e.currentTarget.dataset.id;
    this.setData({
      selectedVisibility: id
    });
  },

  // 选择位置
  onChooseLocation() {
    wx.chooseLocation({
      success: (res) => {
        this.setData({
          location: res.name || res.address
        });
      },
      fail: (err) => {
        if (err.errMsg.indexOf('auth deny') !== -1) {
          wx.showModal({
            title: '提示',
            content: '需要授权位置信息',
            success: (res) => {
              if (res.confirm) {
                wx.openSetting();
              }
            }
          });
        }
      }
    });
  },

  // 移除位置
  onRemoveLocation() {
    this.setData({
      location: ''
    });
  },

  // 取消发布
  onCancel() {
    if (this.data.content || this.data.images.length > 0) {
      wx.showModal({
        title: '确认离开?',
        content: '当前内容还未发布,离开后将不会保存',
        confirmColor: '#FF6B9D',
        success: (res) => {
          if (res.confirm) {
            wx.navigateBack();
          }
        }
      });
    } else {
      wx.navigateBack();
    }
  },

  getStoredProfile() {
    const profile = wx.getStorageSync('commentUserProfile');
    if (profile && profile.nickname) {
      return profile;
    }
    return { nickname: '岛民', avatarUrl: '' };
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

  async ensureUserDoc(profile) {
    const envId = getApp().globalData.envId;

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

  async uploadImages(images) {
    if (!images || images.length === 0) {
      return { fileIds: [], imageUrls: [] };
    }

    const envId = getApp().globalData.envId;

    const uploadTasks = images.map((path, index) => {
      const suffix = path.split('.').pop() || 'jpg';
      const cloudPath = `posts/${Date.now()}_${index}.${suffix}`;
      return wx.cloud.uploadFile({
        cloudPath,
        filePath: path,
        config: {
          env: envId
        }
      }).then(res => res.fileID);
    });

    const fileIds = await Promise.all(uploadTasks);
    const tempRes = await wx.cloud.getTempFileURL({
      fileList: fileIds,
      config: {
        env: envId
      }
    });
    const imageUrls = (tempRes.fileList || [])
      .map(item => item.tempFileURL)
      .filter(Boolean);

    return { fileIds, imageUrls };
  },

  // 发布动态
  async onPublish() {
    if (!this.data.canPublish) {
      return;
    }

    wx.showLoading({
      title: '发布中...'
    });

    try {
      const envId = getApp().globalData.envId;
      const profile = this.getStoredProfile();

      await this.ensureUserDoc(profile);

      const uploadResult = await this.uploadImages(this.data.images);
      const { fileIds, imageUrls } = uploadResult;

      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth() + 1;
      const day = now.getDate();

      const postData = {
        content: String(this.data.content || '').trim(),
        images: imageUrls,
        imageFileIds: fileIds,
        link: String(this.data.link || '').trim(),
        location: this.data.location || '',
        visibility: this.data.selectedVisibility,
        year: String(year),
        date: `${year}年${month}月${day}日`,
        authorName: profile.nickname || '岛民',
        authorAvatar: profile.avatarUrl || '',
        likes: [],
        commentCount: 0
      };

      const postRes = await wx.cloud.callFunction({
        name: 'posts',
        data: {
          action: 'create',
          payload: postData
        },
        config: {
          env: envId
        }
      });

      if (!postRes.result || postRes.result.code !== 0) {
        throw new Error(postRes.result && postRes.result.message ? postRes.result.message : '发布失败');
      }

      wx.hideLoading();
      wx.showToast({
        title: '发布成功',
        icon: 'success',
        duration: 2000,
        success: () => {
          setTimeout(() => {
            wx.switchTab({
              url: '/pages/timeline/timeline'
            });
          }, 1200);
        }
      });

      this.setData({
        content: '',
        images: [],
        link: '',
        location: '',
        showLinkInput: false,
        canPublish: false
      });
    } catch (error) {
      console.error('发布失败:', error);
      wx.hideLoading();
      wx.showToast({
        title: '发布失败，请稍后再试',
        icon: 'none'
      });
    }
  }
});

