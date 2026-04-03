const MAX_IMAGES = 9;

Page({
  data: {
    content: '',
    localImages: [],
    uploading: false,
    loading: false,
    posts: [],
    expandedPostId: '',
    commentsMap: {},
    editing: false,
    editLoading: false,
    editSaving: false,
    editingPostId: '',
    editContent: '',
    editImages: [],
    dragging: false,
    draggingIndex: -1,
    dragOverIndex: -1,
    configLoading: false,
    configSaving: false,
    appConfig: {
      homeTab: 'timeline',
      modules: {
        timeline: true,
        chat: true,
        member: true
      },
      adminEntry: true,
      ai: {
        enabled: false,
        systemPrompt: '',
        apiBase: '',
        model: '',
        temperature: 0.7
      },
      member: {
        enabled: true
      }
    },
    homeTabOptions: [
      { value: 'timeline', label: '朋友圈' },
      { value: 'chat', label: 'AI' },
      { value: 'member', label: '会员' }
    ],
    homeTabIndex: 0
  },

  onLoad() {
    this.loadConfig();
    this.loadPosts();
  },

  buildDefaultConfig() {
    return {
      homeTab: 'timeline',
      modules: {
        timeline: true,
        chat: true,
        member: true
      },
      adminEntry: true,
      ai: {
        enabled: false,
        systemPrompt: '',
        apiBase: '',
        model: '',
        temperature: 0.7
      },
      member: {
        enabled: true
      }
    };
  },

  getHomeTabIndex(value) {
    const options = this.data.homeTabOptions || [];
    const index = options.findIndex(item => item.value === value);
    return index >= 0 ? index : 0;
  },

  async loadConfig(force = false) {
    if (this.data.configLoading) return;
    this.setData({ configLoading: true });
    try {
      const app = getApp();
      let config = null;
      if (app && app.loadAppConfig) {
        config = await app.loadAppConfig(force);
      } else {
        const envId = getApp().globalData.envId;
        const res = await wx.cloud.callFunction({
          name: 'config',
          data: { action: 'get' },
          config: { env: envId }
        });
        const result = res && res.result ? res.result : {};
        config = result.code === 0 ? result.data : null;
      }
      const safeConfig = config || this.buildDefaultConfig();
      const homeTabIndex = this.getHomeTabIndex(safeConfig.homeTab);
      this.setData({ appConfig: safeConfig, homeTabIndex });
    } catch (error) {
      this.setData({ appConfig: this.buildDefaultConfig() });
      wx.showToast({ title: '配置加载失败', icon: 'none' });
    } finally {
      this.setData({ configLoading: false });
    }
  },

  onReloadConfig() {
    this.loadConfig(true);
  },

  onHomeTabChange(e) {
    const index = Number(e.detail.value || 0);
    const option = (this.data.homeTabOptions || [])[index];
    if (!option) return;
    this.setData({
      homeTabIndex: index,
      appConfig: {
        ...this.data.appConfig,
        homeTab: option.value
      }
    });
  },

  onToggleModule(e) {
    const key = e.currentTarget.dataset.key;
    if (!key) return;
    const checked = Boolean(e.detail.value);
    this.setData({
      appConfig: {
        ...this.data.appConfig,
        modules: {
          ...this.data.appConfig.modules,
          [key]: checked
        }
      }
    });
  },

  onToggleAdminEntry(e) {
    const checked = Boolean(e.detail.value);
    this.setData({
      appConfig: {
        ...this.data.appConfig,
        adminEntry: checked
      }
    });
  },

  onToggleAiEnabled(e) {
    const checked = Boolean(e.detail.value);
    this.setData({
      appConfig: {
        ...this.data.appConfig,
        ai: {
          ...this.data.appConfig.ai,
          enabled: checked
        }
      }
    });
  },

  onAiInput(e) {
    const key = e.currentTarget.dataset.key;
    if (!key) return;
    let value = e.detail.value;
    if (key === 'temperature') {
      const num = parseFloat(value);
      value = Number.isNaN(num) ? 0.7 : num;
    }
    this.setData({
      appConfig: {
        ...this.data.appConfig,
        ai: {
          ...this.data.appConfig.ai,
          [key]: value
        }
      }
    });
  },

  async onSaveConfig() {
    if (this.data.configSaving) return;
    this.setData({ configSaving: true });
    try {
      const envId = getApp().globalData.envId;
      const payload = this.data.appConfig || this.buildDefaultConfig();
      const res = await wx.cloud.callFunction({
        name: 'config',
        data: {
          action: 'update',
          payload
        },
        config: { env: envId }
      });

      const result = res && res.result ? res.result : {};
      if (result.code === 0) {
        const homeTabIndex = this.getHomeTabIndex(result.data.homeTab);
        this.setData({ appConfig: result.data, homeTabIndex });
        const app = getApp();
        if (app && app.globalData) {
          app.globalData.appConfig = result.data;
          app.globalData.homeRedirected = false;
        }
        wx.showToast({ title: '配置已保存', icon: 'success' });
      } else if (result.code === 403) {
        wx.showToast({ title: '无权限保存', icon: 'none' });
      } else {
        wx.showToast({ title: '保存失败', icon: 'none' });
      }
    } catch (error) {
      wx.showToast({ title: '保存失败', icon: 'none' });
    } finally {
      this.setData({ configSaving: false });
    }
  },

  onContentInput(e) {
    this.setData({ content: e.detail.value });
  },

  onChooseImage() {
    const remaining = MAX_IMAGES - this.data.localImages.length;
    if (remaining <= 0) {
      wx.showToast({ title: '最多选择 9 张', icon: 'none' });
      return;
    }

    wx.chooseImage({
      count: remaining,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const paths = res.tempFilePaths || [];
        this.setData({ localImages: this.data.localImages.concat(paths) });
      }
    });
  },

  onRemoveImage(e) {
    const index = Number(e.currentTarget.dataset.index);
    if (Number.isNaN(index)) return;
    const next = this.data.localImages.filter((_, i) => i !== index);
    this.setData({ localImages: next });
  },

  async onSubmit() {
    if (this.data.uploading) return;
    const content = String(this.data.content || '').trim();
    const images = this.data.localImages;

    if (!content && images.length === 0) {
      wx.showToast({ title: '请填写内容或选择图片', icon: 'none' });
      return;
    }

    this.setData({ uploading: true });
    try {
      const imageFileIds = await this.uploadImages(images);

      const envId = getApp().globalData.envId;
      const res = await wx.cloud.callFunction({
        name: 'posts',
        data: {
          action: 'create',
          payload: {
            content,
            imageFileIds
          }
        },
        config: { env: envId }
      });

      if (res.result && res.result.code === 0) {
        wx.showToast({ title: '发布成功', icon: 'success' });
        this.setData({ content: '', localImages: [] });
        this.loadPosts();
      } else {
        const msg = res && res.result && res.result.message ? res.result.message : '发布失败';
        wx.showToast({ title: msg, icon: 'none' });
      }
    } catch (error) {
      wx.showToast({ title: '发布失败，请稍后重试', icon: 'none' });
    } finally {
      this.setData({ uploading: false });
    }
  },

  uploadImages(paths) {
    if (!paths || paths.length === 0) return Promise.resolve([]);
    const envId = getApp().globalData.envId;

    const tasks = paths.map((filePath, index) => new Promise((resolve, reject) => {
      const extMatch = filePath.match(/\.[a-zA-Z0-9]+$/);
      const ext = extMatch ? extMatch[0] : '.jpg';
      const cloudPath = `moments/${Date.now()}_${index}${ext}`;

      wx.cloud.uploadFile({
        cloudPath,
        filePath,
        config: { env: envId },
        success: (res) => resolve(res.fileID),
        fail: (err) => reject(err)
      });
    }));

    return Promise.all(tasks);
  },

  onRefresh() {
    this.loadPosts();
  },

  async loadPosts() {
    this.setData({ loading: true });
    try {
      const envId = getApp().globalData.envId;
      const res = await wx.cloud.callFunction({
        name: 'posts',
        data: {
          action: 'list',
          limit: 50
        },
        config: { env: envId }
      });

      const result = res.result || {};
      const list = Array.isArray(result.data) ? result.data : [];
      const posts = list.map((item) => this.normalizePost(item));

      this.setData({ posts, loading: false });
    } catch (error) {
      wx.showToast({ title: '加载失败', icon: 'none' });
      this.setData({ loading: false });
    }
  },

  normalizePost(doc) {
    const createdAt = this.normalizeDate(doc.createdAt);
    const likeNames = this.extractLikeNames(doc.likes || []);
    const imageEntries = Array.isArray(doc.imageEntries) ? doc.imageEntries : [];
    const imageCount = imageEntries.length
      || (Array.isArray(doc.images) ? doc.images.length : (Array.isArray(doc.imageFileIds) ? doc.imageFileIds.length : 0));
    const commentCount = Array.isArray(doc.comments) ? doc.comments.length : (Number(doc.commentCount) || 0);

    return {
      id: doc._id || doc.id || '',
      content: doc.content || '',
      displayTime: createdAt ? this.formatDateTime(createdAt) : '',
      imageCount,
      likeCount: likeNames.length,
      likeNames: likeNames.join('、'),
      commentCount,
      isPinned: Boolean(doc.isPinned)
    };
  },

  normalizeDate(rawDate) {
    if (!rawDate) return null;
    if (rawDate instanceof Date) return rawDate;
    if (typeof rawDate === 'number') {
      const numDate = new Date(rawDate);
      return Number.isNaN(numDate.getTime()) ? null : numDate;
    }
    if (typeof rawDate === 'object' && typeof rawDate.toDate === 'function') {
      return rawDate.toDate();
    }
    const parsed = new Date(rawDate);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  },

  formatDateTime(dateObj) {
    const year = dateObj.getFullYear();
    const month = dateObj.getMonth() + 1;
    const day = dateObj.getDate();
    const hour = String(dateObj.getHours()).padStart(2, '0');
    const minute = String(dateObj.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hour}:${minute}`;
  },

  extractLikeNames(likes) {
    if (!Array.isArray(likes)) return [];
    return likes.map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object') {
        return item.nickname || item.name || item.user || '';
      }
      return '';
    }).filter(Boolean);
  },

  async onToggleComments(e) {
    const postId = e.currentTarget.dataset.id;
    if (!postId) return;

    if (this.data.expandedPostId === postId) {
      this.setData({ expandedPostId: '' });
      return;
    }

    this.setData({ expandedPostId: postId });

    if (this.data.commentsMap[postId]) return;

    try {
      const envId = getApp().globalData.envId;
      const res = await wx.cloud.callFunction({
        name: 'comments',
        data: {
          action: 'list',
          postId: String(postId)
        },
        config: { env: envId }
      });

      const list = (res.result && res.result.code === 0 && Array.isArray(res.result.data))
        ? res.result.data
        : [];

      const formatted = list.map(item => ({
        id: item._id || item.id || '',
        user: item.user || '岛民',
        text: item.content || '',
        avatarUrl: item.avatarUrl || ''
      }));

      this.setData({
        commentsMap: {
          ...this.data.commentsMap,
          [postId]: formatted
        }
      });
    } catch (error) {
      wx.showToast({ title: '评论加载失败', icon: 'none' });
    }
  },

  async onEditPost(e) {
    const postId = e.currentTarget.dataset.id;
    if (!postId) return;

    this.setData({
      editing: true,
      editLoading: true,
      editingPostId: String(postId),
      editContent: '',
      editImages: []
    });

    try {
      const envId = getApp().globalData.envId;
      const res = await wx.cloud.callFunction({
        name: 'posts',
        data: {
          action: 'getById',
          postId: String(postId)
        },
        config: { env: envId }
      });

      const doc = res && res.result && res.result.code === 0 ? res.result.data : null;
      if (!doc) {
        wx.showToast({ title: '未找到动态', icon: 'none' });
        this.setData({ editing: false });
        return;
      }

      const editContent = doc.content || '';
      let editImages = this.buildEditImages(doc);
      editImages = await this.resolveEditImagePreviews(editImages);

      this.setData({
        editContent,
        editImages
      });
    } catch (error) {
      wx.showToast({ title: '加载失败', icon: 'none' });
    } finally {
      this.setData({ editLoading: false });
    }
  },

  onEditDragStart(e) {
    const index = Number(e.currentTarget.dataset.index);
    if (Number.isNaN(index)) return;
    this.setData({ dragging: true, draggingIndex: index, dragOverIndex: index });

    const query = wx.createSelectorQuery().in(this);
    query.selectAll('.edit-image-item').boundingClientRect();
    query.exec((res) => {
      this._editDragRects = Array.isArray(res && res[0]) ? res[0] : [];
    });
  },

  onEditDragMove(e) {
    if (!this.data.dragging) return;
    const touch = e.touches && e.touches[0];
    if (!touch || !this._editDragRects) return;
    const x = touch.clientX;
    const y = touch.clientY;
    const index = this._editDragRects.findIndex(rect => (
      x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
    ));
    if (index >= 0 && index !== this.data.dragOverIndex) {
      this.setData({ dragOverIndex: index });
    }
  },

  onEditDragEnd() {
    if (!this.data.dragging) return;
    const from = this.data.draggingIndex;
    const to = this.data.dragOverIndex;
    let list = this.data.editImages.slice();

    if (from >= 0 && to >= 0 && from !== to && from < list.length && to < list.length) {
      const moved = list.splice(from, 1)[0];
      list.splice(to, 0, moved);
    }

    this.setData({
      editImages: list,
      dragging: false,
      draggingIndex: -1,
      dragOverIndex: -1
    });
  },

  onEditReplaceImage(e) {
    if (this.data.editSaving) return;
    const index = Number(e.currentTarget.dataset.index);
    if (Number.isNaN(index)) return;

    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: async (res) => {
        const paths = res.tempFilePaths || [];
        if (paths.length === 0) return;
        try {
          const fileIds = await this.uploadImages(paths);
          const fileId = fileIds[0];
          if (!fileId) return;
          const envId = getApp().globalData.envId;
          let preview = fileId;
          try {
            const tempRes = await wx.cloud.getTempFileURL({
              fileList: [fileId],
              config: { env: envId }
            });
            const tempItem = tempRes.fileList && tempRes.fileList[0];
            if (tempItem && tempItem.tempFileURL) {
              preview = tempItem.tempFileURL;
            }
          } catch (error) {}

          const next = this.data.editImages.slice();
          next[index] = {
            type: 'file',
            value: fileId,
            preview
          };
          this.setData({ editImages: next });
        } catch (error) {
          wx.showToast({ title: '替换失败', icon: 'none' });
        }
      }
    });
  },

  buildEditImages(doc) {
    const entries = Array.isArray(doc.imageEntries) ? doc.imageEntries : [];
    const editImages = [];

    if (entries.length > 0) {
      entries.forEach((entry) => {
        if (entry && typeof entry === 'object') {
          const value = entry.value || '';
          if (!value) return;
          const type = entry.type || (String(value).startsWith('cloud://') ? 'file' : 'url');
          editImages.push({ type, value });
        } else if (typeof entry === 'string') {
          editImages.push({
            type: entry.startsWith('cloud://') ? 'file' : 'url',
            value: entry
          });
        }
      });
      return editImages;
    }

    const images = Array.isArray(doc.images) ? doc.images : [];
    images.forEach(url => {
      if (url) editImages.push({ type: 'url', value: url });
    });

    const fileIds = Array.isArray(doc.imageFileIds) ? doc.imageFileIds : [];
    fileIds.forEach(fileId => {
      if (fileId) editImages.push({ type: 'file', value: fileId });
    });

    return editImages;
  },

  async resolveEditImagePreviews(images) {
    const fileIds = images
      .filter(item => item.type === 'file' && String(item.value).startsWith('cloud://'))
      .map(item => item.value);

    let urlMap = {};
    if (fileIds.length > 0) {
      try {
        const envId = getApp().globalData.envId;
        const res = await wx.cloud.getTempFileURL({
          fileList: fileIds,
          config: { env: envId }
        });
        (res.fileList || []).forEach(item => {
          if (item.fileID && item.tempFileURL) {
            urlMap[item.fileID] = item.tempFileURL;
          }
        });
      } catch (error) {
        urlMap = {};
      }
    }

    return images.map(item => ({
      ...item,
      preview: item.type === 'file' ? (urlMap[item.value] || item.value) : item.value
    }));
  },

  onEditContentInput(e) {
    this.setData({ editContent: e.detail.value });
  },

  onEditAddImage() {
    if (this.data.editSaving) return;
    const remaining = MAX_IMAGES - this.data.editImages.length;
    if (remaining <= 0) {
      wx.showToast({ title: '最多选择 9 张', icon: 'none' });
      return;
    }

    wx.chooseImage({
      count: remaining,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: async (res) => {
        const paths = res.tempFilePaths || [];
        if (paths.length === 0) return;
        try {
          const fileIds = await this.uploadImages(paths);
          const envId = getApp().globalData.envId;
          let previewMap = {};
          try {
            const tempRes = await wx.cloud.getTempFileURL({
              fileList: fileIds,
              config: { env: envId }
            });
            (tempRes.fileList || []).forEach(item => {
              if (item.fileID && item.tempFileURL) {
                previewMap[item.fileID] = item.tempFileURL;
              }
            });
          } catch (error) {
            previewMap = {};
          }

          const newItems = fileIds.map(fileId => ({
            type: 'file',
            value: fileId,
            preview: previewMap[fileId] || fileId
          }));

          this.setData({ editImages: this.data.editImages.concat(newItems) });
        } catch (error) {
          wx.showToast({ title: '上传失败', icon: 'none' });
        }
      }
    });
  },

  onEditRemoveImage(e) {
    const index = Number(e.currentTarget.dataset.index);
    if (Number.isNaN(index)) return;
    const next = this.data.editImages.filter((_, i) => i !== index);
    this.setData({ editImages: next });
  },

  onEditMoveImage(e) {
    const index = Number(e.currentTarget.dataset.index);
    const direction = e.currentTarget.dataset.direction;
    if (Number.isNaN(index)) return;
    const list = this.data.editImages.slice();
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= list.length) return;
    const temp = list[index];
    list[index] = list[targetIndex];
    list[targetIndex] = temp;
    this.setData({ editImages: list });
  },

  async onSaveEdit() {
    if (this.data.editSaving) return;
    const postId = this.data.editingPostId;
    if (!postId) return;

    const content = String(this.data.editContent || '').trim();
    const editImages = this.data.editImages || [];
    if (!content && editImages.length === 0) {
      wx.showToast({ title: '内容或图片不能为空', icon: 'none' });
      return;
    }

    const imageEntries = editImages.map(item => ({
      type: item.type,
      value: item.value
    }));
    const images = imageEntries.filter(item => item.type === 'url').map(item => item.value);
    const imageFileIds = imageEntries.filter(item => item.type === 'file').map(item => item.value);

    this.setData({ editSaving: true });
    try {
      const envId = getApp().globalData.envId;
      const res = await wx.cloud.callFunction({
        name: 'posts',
        data: {
          action: 'update',
          postId: String(postId),
          payload: {
            content,
            imageEntries,
            images,
            imageFileIds
          }
        },
        config: { env: envId }
      });

      if (res.result && res.result.code === 0) {
        wx.showToast({ title: '已保存', icon: 'success' });
        this.setData({
          editing: false,
          editSaving: false,
          editingPostId: '',
          editContent: '',
          editImages: []
        });
        this.loadPosts();
      } else {
        wx.showToast({ title: '保存失败', icon: 'none' });
      }
    } catch (error) {
      wx.showToast({ title: '保存失败', icon: 'none' });
    } finally {
      this.setData({ editSaving: false });
    }
  },

  onCancelEdit() {
    this.setData({
      editing: false,
      editLoading: false,
      editSaving: false,
      editingPostId: '',
      editContent: '',
      editImages: [],
      dragging: false,
      draggingIndex: -1,
      dragOverIndex: -1
    });
  },

  onTogglePin(e) {
    const postId = e.currentTarget.dataset.id;
    if (!postId) return;
    const target = this.data.posts.find(item => item.id === postId);
    const nextPinned = !(target && target.isPinned);

    wx.showModal({
      title: nextPinned ? '置顶朋友圈' : '取消置顶',
      content: nextPinned ? '确定将该动态置顶吗？' : '确定取消置顶吗？',
      success: async (res) => {
        if (!res.confirm) return;
        try {
          const envId = getApp().globalData.envId;
          const response = await wx.cloud.callFunction({
            name: 'posts',
            data: {
              action: 'setPin',
              postId: String(postId),
              payload: { pinned: nextPinned }
            },
            config: { env: envId }
          });

          if (response.result && response.result.code === 0) {
            wx.showToast({ title: nextPinned ? '已置顶' : '已取消', icon: 'success' });
            this.loadPosts();
          } else {
            wx.showToast({ title: '操作失败', icon: 'none' });
          }
        } catch (error) {
          wx.showToast({ title: '操作失败', icon: 'none' });
        }
      }
    });
  },

  onClearLikes(e) {
    const postId = e.currentTarget.dataset.id;
    if (!postId) return;

    const target = this.data.posts.find(item => item.id === postId);
    if (target && Number(target.likeCount || 0) === 0) {
      wx.showToast({ title: '暂无点赞', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '清空点赞',
      content: '确定清空该动态的所有点赞吗？',
      success: async (res) => {
        if (!res.confirm) return;
        try {
          const envId = getApp().globalData.envId;
          const response = await wx.cloud.callFunction({
            name: 'posts',
            data: {
              action: 'clearLikes',
              postId: String(postId)
            },
            config: { env: envId }
          });

          if (response.result && response.result.code === 0) {
            const posts = this.data.posts.map(item => (
              item.id === postId ? { ...item, likeCount: 0, likeNames: '' } : item
            ));
            this.setData({ posts });
            wx.showToast({ title: '已清空', icon: 'success' });
          } else {
            wx.showToast({ title: '清空失败', icon: 'none' });
          }
        } catch (error) {
          wx.showToast({ title: '清空失败', icon: 'none' });
        }
      }
    });
  },

  onDeletePost(e) {
    const postId = e.currentTarget.dataset.id;
    if (!postId) return;

    wx.showModal({
      title: '删除朋友圈',
      content: '删除后不可恢复，确定删除吗？',
      success: async (res) => {
        if (!res.confirm) return;
        try {
          const envId = getApp().globalData.envId;
          const response = await wx.cloud.callFunction({
            name: 'posts',
            data: {
              action: 'delete',
              postId: String(postId)
            },
            config: { env: envId }
          });

          if (response.result && response.result.code === 0) {
            const posts = this.data.posts.filter(item => item.id !== postId);
            const commentsMap = { ...this.data.commentsMap };
            delete commentsMap[postId];
            const expandedPostId = this.data.expandedPostId === postId ? '' : this.data.expandedPostId;
            this.setData({ posts, commentsMap, expandedPostId });
            wx.showToast({ title: '已删除', icon: 'success' });
          } else {
            wx.showToast({ title: '删除失败', icon: 'none' });
          }
        } catch (error) {
          wx.showToast({ title: '删除失败', icon: 'none' });
        }
      }
    });
  },

  onDeleteComment(e) {
    const commentId = e.currentTarget.dataset.id;
    const postId = e.currentTarget.dataset.postId;
    if (!commentId || !postId) return;

    wx.showModal({
      title: '删除评论',
      content: '确定删除这条评论吗？',
      success: async (res) => {
        if (!res.confirm) return;
        try {
          const envId = getApp().globalData.envId;
          const response = await wx.cloud.callFunction({
            name: 'comments',
            data: {
              action: 'delete',
              postId: String(postId),
              commentId: String(commentId)
            },
            config: { env: envId }
          });

          if (response.result && response.result.code === 0) {
            const commentsMap = { ...this.data.commentsMap };
            const list = Array.isArray(commentsMap[postId]) ? commentsMap[postId] : [];
            commentsMap[postId] = list.filter(item => item.id !== commentId);

            const posts = this.data.posts.map(item => {
              if (item.id !== postId) return item;
              const nextCount = Math.max(0, Number(item.commentCount || 0) - 1);
              return { ...item, commentCount: nextCount };
            });

            this.setData({ commentsMap, posts });
            wx.showToast({ title: '已删除', icon: 'success' });
          } else {
            wx.showToast({ title: '删除失败', icon: 'none' });
          }
        } catch (error) {
          wx.showToast({ title: '删除失败', icon: 'none' });
        }
      }
    });
  }
});
