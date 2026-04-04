const ENV_ID = 'cloud1-2g03b7kc5ac8bbb8';
const STORAGE_BASE_URL = 'https://636c-cloud1-2g03b7kc5ac8bbb8-1402150671.tcb.qcloud.la';
const DEFAULT_TABBAR = {
  firstText: '朋友圈',
  secondText: '知识红包',
  secondType: 'page',
  secondUrl: '',
  secondAppId: '',
  secondPath: '',
  secondPagePath: '/pages/liurun/liurun'
};

DEFAULT_TABBAR.firstText = '朋友圈';
DEFAULT_TABBAR.secondText = '知识红包';

let cloudApp = null;
let adminToken = localStorage.getItem('ADMIN_TOKEN') || '';
let currentCoverConfig = { imageFileId: '', imageUrl: '' };
let currentRedPacketConfig = { imageFileId: '', imageUrl: '' };
let postMap = new Map();
let postEditStateMap = new Map();
let currentAdminView = 'control';
let adminViewRoutingBound = false;

const $ = (id) => document.getElementById(id);
const show = (el) => el && el.classList.remove('hidden');
const hide = (el) => el && el.classList.add('hidden');
const setText = (el, text) => {
  if (!el) return;
  el.textContent = text || '';
};

const getAdminViewRouting = () => window.adminViewRouting || null;

const ui = {
  loginPanel: $('loginPanel'),
  adminPanel: $('adminPanel'),
  tabs: Array.from(document.querySelectorAll('#adminViewTabs [data-view]')),
  controlView: $('controlView'),
  momentsView: $('momentsView'),
  conferenceView: $('conferenceView'),
  loginStatus: $('loginStatus'),
  logoutBtn: $('logoutBtn'),
  postList: $('postList'),
  loginError: $('loginError'),
  postStatus: $('postStatus'),
  tabbarStatus: $('tabbarStatus'),
  coverStatus: $('coverStatus'),
  redPacketStatus: $('redPacketStatus'),
  passwordStatus: $('passwordStatus')
};

const escapeHtml = (value) => String(value || '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/\"/g, '&quot;')
  .replace(/'/g, '&#39;');

const getSdk = () => window.tcb || window.cloudbase || null;

const normalizeAdminViewHash = (hash) => {
  const helper = getAdminViewRouting();
  if (helper && typeof helper.normalizeAdminViewHash === 'function') {
    return helper.normalizeAdminViewHash(hash);
  }
  const raw = String(hash || '').trim().toLowerCase();
  const match = raw.match(/^#\/([a-z0-9_-]+)$/);
  const view = match ? match[1] : 'control';
  return ['control', 'moments', 'conference'].includes(view) ? view : 'control';
};

const toAdminViewHash = (view) => {
  const helper = getAdminViewRouting();
  if (helper && typeof helper.toAdminViewHash === 'function') {
    return helper.toAdminViewHash(view);
  }
  return `#/${normalizeAdminViewHash(`#/${view}`)}`;
};

const applyAdminView = (view, options = {}) => {
  const { notify = true } = options;
  currentAdminView = ['control', 'moments', 'conference'].includes(view) ? view : 'control';

  ui.tabs.forEach((button) => {
    button.classList.toggle('is-active', button.dataset.view === currentAdminView);
  });

  if (ui.controlView) {
    ui.controlView.classList.toggle('hidden', currentAdminView !== 'control');
  }
  if (ui.momentsView) {
    ui.momentsView.classList.toggle('hidden', currentAdminView !== 'moments');
  }
  if (ui.conferenceView) {
    ui.conferenceView.classList.toggle('hidden', currentAdminView !== 'conference');
  }

  if (notify) {
    window.dispatchEvent(new CustomEvent('admin-view-changed', { detail: { view: currentAdminView } }));
  }
};

const syncAdminViewFromLocation = (options = {}) => {
  const nextView = normalizeAdminViewHash(window.location.hash);
  const normalizedHash = toAdminViewHash(nextView);
  if (window.location.hash !== normalizedHash) {
    window.location.hash = normalizedHash;
    return;
  }
  applyAdminView(nextView, options);
};

const bindAdminViewRouting = () => {
  if (adminViewRoutingBound) return;
  adminViewRoutingBound = true;

  ui.tabs.forEach((button) => {
    button.addEventListener('click', () => {
      const nextHash = toAdminViewHash(button.dataset.view || 'moments');
      if (window.location.hash === nextHash) {
        applyAdminView(normalizeAdminViewHash(nextHash));
        return;
      }
      window.location.hash = nextHash;
    });
  });

  window.addEventListener('hashchange', () => {
    syncAdminViewFromLocation();
  });
};

const normalizeDateText = (input) => {
  const raw = String(input || '').trim();
  if (!raw) return '';
  return raw.replace('T', ' ').slice(0, 16);
};

const formatDateTime = (input) => {
  if (!input) return '';
  if (typeof input === 'string') {
    const parsed = new Date(input);
    if (Number.isNaN(parsed.getTime())) return input;
    return parsed.toLocaleString('zh-CN', { hour12: false });
  }
  if (typeof input === 'number') {
    const parsed = new Date(input);
    if (Number.isNaN(parsed.getTime())) return '';
    return parsed.toLocaleString('zh-CN', { hour12: false });
  }
  if (typeof input === 'object' && typeof input.$date === 'number') {
    return formatDateTime(input.$date);
  }
  if (typeof input === 'object' && typeof input.toDate === 'function') {
    return formatDateTime(input.toDate());
  }
  return '';
};

const formatFileSize = (size = 0) => {
  if (!size) return '0 B';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
};

const toSafeFileName = (name = '') => String(name || '')
  .replace(/[^\w.\-]+/g, '_')
  .replace(/_+/g, '_')
  .slice(-80) || `file_${Date.now()}`;

const fileIdToPublicUrl = (fileId = '') => {
  const raw = String(fileId || '').trim();
  if (!raw) return '';
  if (!raw.startsWith('cloud://')) return raw;
  const path = raw.replace(/^cloud:\/\/[^/]+\//, '');
  if (!path) return '';
  return `${STORAGE_BASE_URL}/${path}`;
};

const ensureCloudReady = async () => {
  if (cloudApp) return cloudApp;
  const sdk = getSdk();
  if (!sdk) throw new Error('CloudBase SDK 未加载，请刷新页面后重试');

  cloudApp = sdk.init({ env: ENV_ID });
  const auth = cloudApp.auth();

  const anonymousLogin = async () => {
    if (auth && typeof auth.anonymousAuthProvider === 'function') {
      const provider = auth.anonymousAuthProvider();
      if (provider && typeof provider.signIn === 'function') {
        return provider.signIn();
      }
    }
    if (auth && typeof auth.signInAnonymously === 'function') {
      return auth.signInAnonymously();
    }
    throw new Error('当前 SDK 不支持匿名登录');
  };

  try {
    const state = await auth.getLoginState();
    if (!state) await anonymousLogin();
  } catch (error) {
    await anonymousLogin();
  }

  return cloudApp;
};

const adminCall = async (action, payload = {}, options = {}) => {
  const { requireAuth = true } = options;
  if (requireAuth && !adminToken) {
    throw new Error('请先登录后台');
  }

  const app = await ensureCloudReady();
  const res = await app.callFunction({
    name: 'admin',
    data: {
      action,
      payload,
      adminToken: requireAuth ? adminToken : ''
    }
  });

  const result = res.result || {};
  if (result.code !== 0) {
    if (requireAuth && result.code === 403) {
      handleLogout();
    }
    throw new Error(result.message || '操作失败');
  }

  return result.data;
};

const showLoggedIn = (username = '') => {
  setText(ui.loginStatus, username ? `已登录：${username}` : '已登录');
  hide(ui.loginPanel);
  show(ui.adminPanel);
  show(ui.logoutBtn);
  applyAdminView(normalizeAdminViewHash(window.location.hash), { notify: false });
  window.dispatchEvent(new CustomEvent('admin-auth-changed', { detail: { loggedIn: true, username } }));
};

const showLoggedOut = () => {
  setText(ui.loginStatus, '');
  setText(ui.loginError, '');
  show(ui.loginPanel);
  hide(ui.adminPanel);
  hide(ui.logoutBtn);
  window.dispatchEvent(new CustomEvent('admin-auth-changed', { detail: { loggedIn: false } }));
};

const handleLogout = () => {
  adminToken = '';
  localStorage.removeItem('ADMIN_TOKEN');
  showLoggedOut();
};

const handleLogin = async () => {
  const username = $('username').value.trim();
  const password = $('password').value.trim();
  setText(ui.loginError, '');

  if (!username || !password) {
    setText(ui.loginError, '请输入账号和密码');
    return;
  }

  try {
    const data = await adminCall('login', { username, password }, { requireAuth: false });
    if (!data || !data.token) {
      throw new Error('登录失败，请检查账号密码');
    }
    adminToken = data.token;
    localStorage.setItem('ADMIN_TOKEN', adminToken);
    showLoggedIn(username);

    if (data.isDefault) {
      alert('你当前在使用默认密码，请尽快在“账户安全”中修改。');
    }

    await loadConfig();
    await loadPosts();
  } catch (error) {
    setText(ui.loginError, error.message || '登录失败，请稍后重试');
  }
};

const updateSelectedFileHints = () => {
  const imageFiles = Array.from($('postImageFiles').files || []);
  const videoFile = ($('postVideoFile').files || [])[0] || null;

  setText(
    $('postImageFileList'),
    imageFiles.length
      ? `已选择 ${imageFiles.length} 张图：${imageFiles.map((f) => `${f.name} (${formatFileSize(f.size)})`).join('，')}`
      : ''
  );

  setText(
    $('postVideoFileList'),
    videoFile ? `已选择视频：${videoFile.name} (${formatFileSize(videoFile.size)})` : ''
  );
};

const updateRedPacketSelectedFileHint = () => {
  const file = ($('redPacketImageFile').files || [])[0] || null;
  setText(
    $('redPacketImageFileList'),
    file ? `已选择：${file.name} (${formatFileSize(file.size)})` : ''
  );
};

const updateCoverSelectedFileHint = () => {
  const file = ($('coverImageFile').files || [])[0] || null;
  setText(
    $('coverImageFileList'),
    file ? `已选择：${file.name} (${formatFileSize(file.size)})` : ''
  );
};

const toggleTabbarTargetFields = () => {
  const type = $('tabSecondType').value;
  document.querySelectorAll('.tab-target').forEach((el) => el.classList.add('hidden'));
  document.querySelectorAll(`.tab-target-${type}`).forEach((el) => el.classList.remove('hidden'));
};

const applyTabbarConfig = (tabBar = {}) => {
  const merged = { ...DEFAULT_TABBAR, ...(tabBar || {}) };
  $('tabFirstText').value = merged.firstText;
  $('tabSecondText').value = merged.secondText;
  $('tabSecondType').value = merged.secondType;
  $('tabSecondUrl').value = merged.secondUrl || '';
  $('tabSecondAppId').value = merged.secondAppId || '';
  $('tabSecondPath').value = merged.secondPath || '';
  $('tabSecondPagePath').value = merged.secondPagePath || '/pages/liurun/liurun';
  toggleTabbarTargetFields();
};

const applyCoverConfig = (cover = {}) => {
  currentCoverConfig = {
    imageFileId: String(cover.imageFileId || '').trim(),
    imageUrl: String(cover.imageUrl || '').trim()
  };
  const previewUrl = currentCoverConfig.imageUrl || fileIdToPublicUrl(currentCoverConfig.imageFileId);
  const wrap = $('coverPreviewWrap');
  const img = $('coverPreview');

  if (previewUrl) {
    img.src = previewUrl;
    show(wrap);
  } else {
    img.removeAttribute('src');
    hide(wrap);
  }
};

const applyRedPacketConfig = (redPacket = {}) => {
  currentRedPacketConfig = {
    imageFileId: String(redPacket.imageFileId || '').trim(),
    imageUrl: String(redPacket.imageUrl || '').trim()
  };
  const previewUrl = currentRedPacketConfig.imageUrl || fileIdToPublicUrl(currentRedPacketConfig.imageFileId);
  const wrap = $('redPacketPreviewWrap');
  const img = $('redPacketPreview');

  if (previewUrl) {
    img.src = previewUrl;
    show(wrap);
  } else {
    img.removeAttribute('src');
    hide(wrap);
  }
};

const collectTabbarPayload = () => ({
  tabBar: {
    firstText: $('tabFirstText').value.trim() || DEFAULT_TABBAR.firstText,
    secondText: $('tabSecondText').value.trim() || DEFAULT_TABBAR.secondText,
    secondType: $('tabSecondType').value,
    secondUrl: $('tabSecondUrl').value.trim(),
    secondAppId: $('tabSecondAppId').value.trim(),
    secondPath: $('tabSecondPath').value.trim(),
    secondPagePath: $('tabSecondPagePath').value.trim() || DEFAULT_TABBAR.secondPagePath
  }
});

const loadConfig = async () => {
  const config = await adminCall('getConfig');
  applyTabbarConfig(config && config.tabBar ? config.tabBar : {});
  applyCoverConfig(config && config.cover ? config.cover : {});
  applyRedPacketConfig(config && config.redPacket ? config.redPacket : {});
  $('coverImageFile').value = '';
  $('redPacketImageFile').value = '';
  updateCoverSelectedFileHint();
  updateRedPacketSelectedFileHint();
};

const saveTabbarConfig = async () => {
  setText(ui.tabbarStatus, '保存中...');
  try {
    await adminCall('updateConfig', collectTabbarPayload());
    setText(ui.tabbarStatus, '工具栏配置已保存');
    setTimeout(() => setText(ui.tabbarStatus, ''), 1800);
  } catch (error) {
    setText(ui.tabbarStatus, error.message || '工具栏配置保存失败');
  }
};

const uploadSingleFile = async (file, folder) => {
  if (!file) throw new Error('未选择文件');

  const app = await ensureCloudReady();
  const random = Math.random().toString(16).slice(2, 10);
  const cloudPath = `${folder}/${Date.now()}_${random}_${toSafeFileName(file.name || 'file')}`;

  const res = await app.uploadFile({
    cloudPath,
    filePath: file
  });

  const fileId = res.fileID || res.fileId || '';
  if (!fileId) throw new Error('上传成功但未返回 fileID');
  return fileId;
};

const saveCoverConfig = async () => {
  setText(ui.coverStatus, '');
  const file = ($('coverImageFile').files || [])[0] || null;
  if (!file) {
    setText(ui.coverStatus, '请先选择背景图');
    return;
  }

  try {
    setText(ui.coverStatus, '上传背景图中...');
    const imageFileId = await uploadSingleFile(file, 'cover');
    const imageUrl = fileIdToPublicUrl(imageFileId);
    await adminCall('updateConfig', { cover: { imageFileId, imageUrl } });
    applyCoverConfig({ imageFileId, imageUrl });
    $('coverImageFile').value = '';
    updateCoverSelectedFileHint();
    setText(ui.coverStatus, '背景图保存成功');
    setTimeout(() => setText(ui.coverStatus, ''), 1800);
  } catch (error) {
    setText(ui.coverStatus, error.message || '背景图保存失败');
  }
};

const saveRedPacketConfig = async () => {
  setText(ui.redPacketStatus, '');
  const file = ($('redPacketImageFile').files || [])[0] || null;
  if (!file) {
    setText(ui.redPacketStatus, '请先选择知识红包图片');
    return;
  }

  try {
    setText(ui.redPacketStatus, '上传知识红包图片中...');
    const imageFileId = await uploadSingleFile(file, 'redpacket');
    const imageUrl = fileIdToPublicUrl(imageFileId);
    await adminCall('updateConfig', { redPacket: { imageFileId, imageUrl } });
    applyRedPacketConfig({ imageFileId, imageUrl });
    $('redPacketImageFile').value = '';
    updateRedPacketSelectedFileHint();
    setText(ui.redPacketStatus, '知识红包图片保存成功');
    setTimeout(() => setText(ui.redPacketStatus, ''), 1800);
  } catch (error) {
    setText(ui.redPacketStatus, error.message || '知识红包图片保存失败');
  }
};

const uploadPostMedia = async () => {
  const imageFiles = Array.from($('postImageFiles').files || []);
  const videoFile = ($('postVideoFile').files || [])[0] || null;

  const imageFileIds = [];
  for (const file of imageFiles) {
    imageFileIds.push(await uploadSingleFile(file, 'moments'));
  }

  let videoFileId = '';
  if (videoFile) {
    videoFileId = await uploadSingleFile(videoFile, 'moments-video');
  }

  return { imageFileIds, videoFileId };
};

const createPost = async () => {
  const content = $('postContent').value.trim();
  const authorName = $('postAuthor').value.trim() || '刘润';
  const location = $('postLocation').value.trim() || '进化岛商业社群';
  const date = normalizeDateText($('postDate').value);

  setText(ui.postStatus, '');

  try {
    setText(ui.postStatus, '上传媒体中...');
    const { imageFileIds, videoFileId } = await uploadPostMedia();

    if (!content && imageFileIds.length === 0 && !videoFileId) {
      setText(ui.postStatus, '文案、图片、视频至少填写一项');
      return;
    }

    setText(ui.postStatus, '发布中...');
    await adminCall('createPost', {
      content,
      authorName,
      location,
      date,
      imageFileIds,
      imageEntries: imageFileIds.map((fileId, index) => ({ fileId, order: index })),
      videoFileId
    });

    $('postContent').value = '';
    $('postImageFiles').value = '';
    $('postVideoFile').value = '';
    updateSelectedFileHints();

    setText(ui.postStatus, '发布成功');
    setTimeout(() => setText(ui.postStatus, ''), 1800);
    await loadPosts();
  } catch (error) {
    setText(ui.postStatus, error.message || '发布失败，请稍后重试');
  }
};

const extractImageUrls = (post) => {
  if (!post) return [];
  if (Array.isArray(post.imageUrls) && post.imageUrls.length) {
    return post.imageUrls.map((item) => String(item || '').trim()).filter(Boolean);
  }
  const raw = [];
  if (Array.isArray(post.imageFileIds)) raw.push(...post.imageFileIds);
  if (Array.isArray(post.images)) raw.push(...post.images);
  if (Array.isArray(post.imageEntries)) {
    post.imageEntries.forEach((item) => {
      if (!item) return;
      if (typeof item === 'string') {
        raw.push(item);
      } else if (typeof item === 'object') {
        raw.push(item.fileId || item.fileID || item.cloudId || item.src || item.url || item.path || '');
      }
    });
  }
  return raw.map((item) => fileIdToPublicUrl(item)).filter(Boolean);
};

const getPostId = (post) => String((post && post._id) || (post && post.id) || '').trim();

const renderPostCard = (post) => {
  const postId = getPostId(post);
  const isPinned = Boolean(post && post.isPinned);
  const content = escapeHtml(post && post.content ? post.content : '');
  const dateText = escapeHtml(post && post.date ? post.date : formatDateTime(post && post.createdAt));
  const location = escapeHtml(post && post.location ? post.location : '进化岛商业社群');
  const likeCount = Number(post && post.likeCount) || (Array.isArray(post && post.likes) ? post.likes.length : 0);
  const commentCount = Number(post && post.commentCount) || 0;
  const viewCount = Number(post && post.viewCount) || 0;
  const videoUrlRaw = String((post && post.videoUrl) || (post && post.videoFileId) || (post && post.video) || '').trim();
  const videoUrl = fileIdToPublicUrl(videoUrlRaw);
  const imageUrls = extractImageUrls(post);

  const imagesHtml = imageUrls.length
    ? `<div class="image-grid">${imageUrls.map((url) => `<img src="${escapeHtml(url)}" alt="图片" loading="lazy" />`).join('')}</div>`
    : '';

  const videoHtml = videoUrl
    ? `<div class="video-wrap"><video controls src="${escapeHtml(videoUrl)}"></video></div>`
    : '';

  return `
    <article class="post-card" data-post-id="${postId}">
      <div class="post-meta">
        <span>${dateText || '--'} · ${location || '--'}</span>
        ${isPinned ? '<span class="post-pin">置顶</span>' : ''}
      </div>
      <div class="post-content">${content || '（无文案）'}</div>
      ${imagesHtml}
      ${videoHtml}
      <div class="post-stats">
        <span>浏览 ${viewCount}</span>
        <span>点赞 ${likeCount}</span>
        <span>评论 ${commentCount}</span>
      </div>
      <div class="post-actions">
        <button data-action="toggle-pin" data-id="${postId}" data-pinned="${isPinned ? '1' : '0'}">${isPinned ? '取消置顶' : '置顶'}</button>
        <button data-action="toggle-edit" data-id="${postId}">编辑文案/图片</button>
        <button data-action="toggle-comments" data-id="${postId}">管理评论</button>
        <button data-action="toggle-likes" data-id="${postId}">管理点赞</button>
        <button data-action="clear-likes" data-id="${postId}">清空点赞</button>
        <button class="danger" data-action="delete-post" data-id="${postId}">删除帖子</button>
      </div>

      <div id="edit-${postId}" class="post-edit hidden">
        <label for="edit-content-${postId}">文案</label>
        <textarea id="edit-content-${postId}" rows="5"></textarea>

        <label for="edit-images-${postId}">替换图片（可多选，选择后会覆盖原图）</label>
        <input id="edit-images-${postId}" type="file" accept="image/*" multiple />
      <div id="edit-images-hint-${postId}" class="file-list muted"></div>

        <div id="edit-image-manager-${postId}" class="edit-image-manager hidden">
          <div class="edit-image-manager-title">当前图片（可删单张、调整顺序）</div>
          <div id="edit-image-list-${postId}" class="edit-image-list"></div>
        </div>

        <label class="post-edit-clear" for="edit-append-${postId}">
          <input id="edit-append-${postId}" type="checkbox" checked />
          <span>保留原图并追加新图</span>
        </label>

        <label class="post-edit-clear" for="edit-clear-${postId}">
          <input id="edit-clear-${postId}" type="checkbox" />
          <span>清空该帖图片</span>
        </label>

        <div id="edit-status-${postId}" class="muted"></div>
        <div class="post-edit-actions">
          <button class="primary" data-action="save-edit" data-id="${postId}">保存</button>
          <button class="ghost" data-action="cancel-edit" data-id="${postId}">取消</button>
        </div>
      </div>

      <div id="comments-${postId}" class="comment-list hidden" data-loaded="0"></div>
      <div id="likes-${postId}" class="like-list hidden" data-loaded="0"></div>
    </article>
  `;
};

const loadPosts = async () => {
  setText(ui.postStatus, '');
  ui.postList.innerHTML = '<p class="muted">加载中...</p>';

  try {
    const list = await adminCall('listPosts', { limit: 100 });
    const posts = Array.isArray(list) ? list : [];

    postMap = new Map();
    postEditStateMap = new Map();
    posts.forEach((post) => {
      const postId = getPostId(post);
      if (postId) postMap.set(postId, post);
    });

    if (!posts.length) {
      ui.postList.innerHTML = '<p class="muted">暂无帖子</p>';
      return;
    }

    ui.postList.innerHTML = posts.map((post) => renderPostCard(post)).join('');
  } catch (error) {
    ui.postList.innerHTML = `<p class="error">${escapeHtml(error.message || '加载帖子失败')}</p>`;
  }
};

const getPostById = (postId) => postMap.get(String(postId || '').trim()) || null;

const getPostEditElements = (postId) => ({
  panel: $(`edit-${postId}`),
  contentInput: $(`edit-content-${postId}`),
  imageInput: $(`edit-images-${postId}`),
  imageHint: $(`edit-images-hint-${postId}`),
  imageManager: $(`edit-image-manager-${postId}`),
  imageList: $(`edit-image-list-${postId}`),
  appendCheckbox: $(`edit-append-${postId}`),
  clearCheckbox: $(`edit-clear-${postId}`),
  status: $(`edit-status-${postId}`)
});

const setPostEditStatus = (postId, text) => {
  const { status } = getPostEditElements(postId);
  setText(status, text || '');
};

const normalizeImageSource = (item) => {
  if (!item) return '';
  if (typeof item === 'string') return item.trim();
  if (typeof item === 'object') {
    return String(
      item.value ||
      item.fileId ||
      item.fileID ||
      item.cloudId ||
      item.url ||
      item.src ||
      item.path ||
      ''
    ).trim();
  }
  return '';
};

const uniqueImageSources = (list = []) => {
  const seen = new Set();
  const result = [];
  list.forEach((item) => {
    const value = normalizeImageSource(item);
    if (!value || seen.has(value)) return;
    seen.add(value);
    result.push(value);
  });
  return result;
};

const isSameStringArray = (a = [], b = []) => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (String(a[i] || '') !== String(b[i] || '')) return false;
  }
  return true;
};

const collectExistingImageFileIds = (post) => {
  const list = [];
  if (Array.isArray(post && post.imageEntries)) list.push(...post.imageEntries);
  if (Array.isArray(post && post.imageFileIds)) list.push(...post.imageFileIds);
  if (Array.isArray(post && post.images)) list.push(...post.images);
  return uniqueImageSources(list);
};

const getPostEditState = (postId) => postEditStateMap.get(String(postId || '').trim()) || null;

const setPostEditState = (postId, state = {}) => {
  const key = String(postId || '').trim();
  if (!key) return null;
  const next = {
    imageFileIds: uniqueImageSources(Array.isArray(state.imageFileIds) ? state.imageFileIds : [])
  };
  postEditStateMap.set(key, next);
  return next;
};

const ensurePostEditState = (postId, post) => {
  const cached = getPostEditState(postId);
  if (cached) return cached;
  return setPostEditState(postId, { imageFileIds: collectExistingImageFileIds(post) });
};

const getPostEditImageSources = (postId, post) => {
  const state = ensurePostEditState(postId, post);
  return Array.isArray(state && state.imageFileIds) ? state.imageFileIds.slice() : [];
};

const buildPostImagePayload = (sources = []) => {
  const ordered = uniqueImageSources(sources);
  return {
    imageFileIds: ordered.filter((item) => String(item || '').startsWith('cloud://')),
    images: ordered.filter((item) => !String(item || '').startsWith('cloud://')),
    imageEntries: ordered.map((value, index) => ({ value, order: index }))
  };
};

const renderPostEditImageList = (postId) => {
  const { imageManager, imageList } = getPostEditElements(postId);
  if (!imageManager || !imageList) return;

  const imageFileIds = getPostEditImageSources(postId);

  show(imageManager);

  if (imageFileIds.length === 0) {
    imageList.innerHTML = '<p class="muted">当前无图片</p>';
    return;
  }

  imageList.innerHTML = imageFileIds.map((fileId, index) => {
    const imageUrl = escapeHtml(fileIdToPublicUrl(fileId));
    const fileIdText = escapeHtml(fileId);
    const upDisabled = index === 0 ? 'disabled' : '';
    const downDisabled = index === imageFileIds.length - 1 ? 'disabled' : '';

    return `
      <div class="edit-image-item">
        <img src="${imageUrl}" alt="图片${index + 1}" loading="lazy" />
        <div class="edit-image-meta">
          <div class="edit-image-index">第 ${index + 1} 张</div>
          <div class="edit-image-id">${fileIdText}</div>
        </div>
        <div class="edit-image-actions">
          <button type="button" data-action="move-edit-image" data-id="${postId}" data-index="${index}" data-step="-1" ${upDisabled}>上移</button>
          <button type="button" data-action="move-edit-image" data-id="${postId}" data-index="${index}" data-step="1" ${downDisabled}>下移</button>
          <button type="button" class="danger" data-action="remove-edit-image" data-id="${postId}" data-index="${index}">删除</button>
        </div>
      </div>
    `;
  }).join('');
};

const movePostEditImage = (postId, index, step) => {
  const state = getPostEditState(postId);
  if (!state || !Array.isArray(state.imageFileIds)) return;
  const list = state.imageFileIds.slice();
  if (list.length <= 1) return;

  const from = Number(index);
  const delta = Number(step);
  const to = from + delta;
  if (!Number.isInteger(from) || !Number.isInteger(delta)) return;
  if (from < 0 || from >= list.length) return;
  if (to < 0 || to >= list.length) return;

  const [item] = list.splice(from, 1);
  list.splice(to, 0, item);
  setPostEditState(postId, { imageFileIds: list });
  renderPostEditImageList(postId);
  updatePostEditSelectedFileHint(postId);
};

const removePostEditImage = (postId, index) => {
  const state = getPostEditState(postId);
  if (!state || !Array.isArray(state.imageFileIds)) return;
  const list = state.imageFileIds.slice();
  const targetIndex = Number(index);
  if (!Number.isInteger(targetIndex)) return;
  if (targetIndex < 0 || targetIndex >= list.length) return;
  list.splice(targetIndex, 1);
  setPostEditState(postId, { imageFileIds: list });
  renderPostEditImageList(postId);
  updatePostEditSelectedFileHint(postId);
};

const updatePostEditSelectedFileHint = (postId) => {
  const post = getPostById(postId);
  const {
    imageInput,
    imageHint,
    appendCheckbox,
    clearCheckbox
  } = getPostEditElements(postId);
  if (!imageHint) return;

  const retainedImages = getPostEditImageSources(postId, post);
  const retainedCount = retainedImages.length;
  const selected = Array.from((imageInput && imageInput.files) || []);
  const clearExistingImages = Boolean(clearCheckbox && clearCheckbox.checked);

  if (clearExistingImages && selected.length === 0) {
    setText(imageHint, '保存后将清空该帖所有图片');
    return;
  }

  if (selected.length > 0) {
    const appendImages = Boolean(appendCheckbox && appendCheckbox.checked) && !clearExistingImages;
    const modeText = appendImages ? '追加' : '替换';
    const retainedText = appendImages && retainedCount > 0 ? `，保留 ${retainedCount} 张旧图` : '';
    setText(
      imageHint,
      `已选 ${selected.length} 张新图（${modeText}模式${retainedText}）：${selected.map((file) => `${file.name} (${formatFileSize(file.size)})`).join('、')}`
    );
    return;
  }

  setText(imageHint, retainedCount ? `当前保留 ${retainedCount} 张图` : '当前无图片');
};

const togglePostEdit = (postId, forceVisible) => {
  const post = getPostById(postId);
  const {
    panel,
    contentInput,
    imageInput,
    appendCheckbox,
    clearCheckbox
  } = getPostEditElements(postId);

  if (!panel || !post) return;

  const shouldShow = typeof forceVisible === 'boolean'
    ? forceVisible
    : panel.classList.contains('hidden');

  if (!shouldShow) {
    setPostEditStatus(postId, '');
    hide(panel);
    return;
  }

  if (contentInput) {
    contentInput.value = String(post.content || '');
  }
  if (imageInput) {
    imageInput.value = '';
  }
  if (appendCheckbox) {
    appendCheckbox.checked = true;
  }
  if (clearCheckbox) {
    clearCheckbox.checked = false;
  }

  setPostEditState(postId, { imageFileIds: collectExistingImageFileIds(post) });
  renderPostEditImageList(postId);
  setPostEditStatus(postId, '');
  updatePostEditSelectedFileHint(postId);
  show(panel);
};

const savePostEdit = async (postId) => {
  const post = getPostById(postId);
  if (!post) {
    throw new Error('帖子不存在或已刷新');
  }

  const {
    contentInput,
    imageInput,
    appendCheckbox,
    clearCheckbox
  } = getPostEditElements(postId);

  const nextContent = String((contentInput && contentInput.value) || '').trim();
  const oldContent = String(post.content || '').trim();
  const selectedFiles = Array.from((imageInput && imageInput.files) || []);
  const appendImages = Boolean(appendCheckbox && appendCheckbox.checked);
  const clearImages = Boolean(clearCheckbox && clearCheckbox.checked);
  const hasVideo = Boolean(post.videoFileId || post.videoUrl || post.video);

  const existingImageFileIds = collectExistingImageFileIds(post);
  const retainedImageSources = clearImages ? [] : getPostEditImageSources(postId, post);
  const rawStoredImages = []
    .concat(Array.isArray(post.imageFileIds) ? post.imageFileIds : [])
    .concat(Array.isArray(post.images) ? post.images : [])
    .concat(Array.isArray(post.imageEntries) ? post.imageEntries.map((item) => (
      (item && typeof item === 'object')
        ? (item.fileId || item.fileID || item.cloudId || item.value || item.url || item.src || item.path || '')
        : item
    )) : [])
    .map((item) => String(item || '').trim())
    .filter(Boolean);
  const hasDuplicateStoredImages = new Set(rawStoredImages).size < rawStoredImages.length;
  let nextImageSources = retainedImageSources.slice();

  setPostEditStatus(postId, '保存中...');

  if (selectedFiles.length > 0) {
    setPostEditStatus(postId, '上传新图片中...');
    const uploadedImageFileIds = [];
    for (const file of selectedFiles) {
      uploadedImageFileIds.push(await uploadSingleFile(file, 'moments'));
    }
    nextImageSources = appendImages && !clearImages
      ? uniqueImageSources(retainedImageSources.concat(uploadedImageFileIds))
      : uploadedImageFileIds;
  }

  if (!nextContent && nextImageSources.length == 0 && !hasVideo) {
    setPostEditStatus(postId, '文案和图片不能同时清空');
    return;
  }

  const imageChanged = hasDuplicateStoredImages || !isSameStringArray(nextImageSources, existingImageFileIds);
  if (nextContent === oldContent && !imageChanged) {
    setPostEditStatus(postId, '没有改动，无需保存');
    return;
  }

  const payload = {
    postId,
    content: nextContent,
    ...buildPostImagePayload(nextImageSources)
  };

  await adminCall('updatePost', payload);
  setPostEditStatus(postId, '保存成功');
  await loadPosts();
};

const togglePin = async (postId, pinned) => {
  await adminCall('setPin', { postId, pinned });
  await loadPosts();
};

const clearLikes = async (postId) => {
  if (!window.confirm('确认清空该帖所有点赞吗？')) return;
  await adminCall('clearLikes', { postId });
  await loadPosts();
};

const deletePost = async (postId) => {
  if (!window.confirm('确认删除这条朋友圈吗？删除后不可恢复。')) return;
  await adminCall('deletePost', { postId });
  await loadPosts();
};

const renderCommentList = (postId, list = []) => {
  const container = $(`comments-${postId}`);
  if (!container) return;

  if (!Array.isArray(list) || list.length === 0) {
    container.innerHTML = '<p class="muted">暂无评论</p>';
    return;
  }

  container.innerHTML = list.map((item) => {
    const commentId = String(item && item._id ? item._id : '');
    const nickname = escapeHtml(item && (item.nickname || item.user) ? (item.nickname || item.user) : '微信用户');
    const content = escapeHtml(item && item.content ? item.content : '');
    const time = escapeHtml(formatDateTime(item && item.createdAt));
    const isPublic = item && item.isPublic !== false;

    return `
      <div class="comment-item">
        <div class="comment-main">
          <strong>${nickname}</strong>
          <span class="comment-time">${time || ''}</span>
          <div>${content || '（空评论）'}</div>
        </div>
        <div class="comment-actions">
          <button data-action="toggle-comment-public" data-id="${commentId}" data-post="${postId}" data-public="${isPublic ? '1' : '0'}">${isPublic ? '设为私密' : '设为公开'}</button>
          <button class="danger" data-action="delete-comment" data-id="${commentId}" data-post="${postId}">删除</button>
        </div>
      </div>
    `;
  }).join('');
};

const renderLikeList = (postId, list = []) => {
  const container = $(`likes-${postId}`);
  if (!container) return;

  if (!Array.isArray(list) || list.length === 0) {
    container.innerHTML = '<p class="muted">暂无点赞</p>';
    return;
  }

  container.innerHTML = list.map((item) => {
    const rawNickname = String(item && item.nickname ? item.nickname : '微信用户');
    const nickname = escapeHtml(rawNickname);
    const openidRaw = String(item && item.openid ? item.openid : '');
    const openid = escapeHtml(openidRaw);
    const encodedNickname = encodeURIComponent(rawNickname);
    const isPublic = item && item.isPublic !== false;

    return `
      <div class="like-item">
        <div class="comment-main">
          <strong>${nickname}</strong>
          ${openid ? `<div class="comment-time">${openid}</div>` : ''}
        </div>
        <div class="like-actions">
          <button data-action="toggle-like-public" data-post="${postId}" data-openid="${openidRaw}" data-name="${encodedNickname}" data-public="${isPublic ? '1' : '0'}">${isPublic ? '设为私密' : '设为公开'}</button>
        </div>
      </div>
    `;
  }).join('');
};

const toggleComments = async (postId, options = {}) => {
  const { forceOpen = false, forceReload = false } = options;
  const container = $(`comments-${postId}`);
  if (!container) return;

  const isHidden = container.classList.contains('hidden');
  if (!isHidden && !forceOpen && !forceReload) {
    hide(container);
    return;
  }

  show(container);

  if (forceReload) {
    container.dataset.loaded = '0';
  }
  if (container.dataset.loaded === '1' && !forceReload) {
    return;
  }

  container.innerHTML = '<p class="muted">评论加载中...</p>';
  try {
    const list = await adminCall('listComments', { postId });
    renderCommentList(postId, list);
    container.dataset.loaded = '1';
  } catch (error) {
    container.innerHTML = `<p class="error">${escapeHtml(error.message || '评论加载失败')}</p>`;
    container.dataset.loaded = '0';
  }
};

const toggleLikes = async (postId, options = {}) => {
  const { forceOpen = false, forceReload = false } = options;
  const container = $(`likes-${postId}`);
  if (!container) return;

  const isHidden = container.classList.contains('hidden');
  if (!isHidden && !forceOpen && !forceReload) {
    hide(container);
    return;
  }

  show(container);

  if (forceReload) {
    container.dataset.loaded = '0';
  }
  if (container.dataset.loaded === '1' && !forceReload) {
    return;
  }

  container.innerHTML = '<p class="muted">点赞加载中...</p>';
  try {
    const list = await adminCall('listLikes', { postId });
    renderLikeList(postId, list);
    container.dataset.loaded = '1';
  } catch (error) {
    container.innerHTML = `<p class="error">${escapeHtml(error.message || '点赞加载失败')}</p>`;
    container.dataset.loaded = '0';
  }
};

const setCommentPublic = async (commentId, postId, isPublic) => {
  await adminCall('setCommentPublic', { commentId, isPublic });
  await toggleComments(postId, { forceOpen: true, forceReload: true });
};

const setLikePublic = async (postId, openid, nickname, isPublic) => {
  await adminCall('setLikePublic', { postId, openid, nickname, isPublic });
  await toggleLikes(postId, { forceOpen: true, forceReload: true });
};

const deleteComment = async (commentId, postId) => {
  await adminCall('deleteComment', { commentId, postId });
  await loadPosts();
  await toggleComments(postId, { forceOpen: true, forceReload: true });
};

const changePassword = async () => {
  const oldPassword = $('oldPassword').value.trim();
  const newPassword = $('newPassword').value.trim();

  if (!oldPassword || !newPassword) {
    setText(ui.passwordStatus, '请先输入旧密码和新密码');
    return;
  }
  if (newPassword.length < 6) {
    setText(ui.passwordStatus, '新密码至少 6 位');
    return;
  }

  try {
    await adminCall('changePassword', { oldPassword, newPassword });
    $('oldPassword').value = '';
    $('newPassword').value = '';
    setText(ui.passwordStatus, '密码修改成功');
    setTimeout(() => setText(ui.passwordStatus, ''), 1800);
  } catch (error) {
    setText(ui.passwordStatus, error.message || '密码修改失败');
  }
};

window.adminConsoleBridge = {
  adminCall,
  ensureCloudReady,
  uploadSingleFile,
  setText,
  show,
  hide,
  getCurrentAdminView: () => currentAdminView,
  setAdminView: (view) => {
    const nextHash = toAdminViewHash(view);
    if (window.location.hash === nextHash) {
      applyAdminView(normalizeAdminViewHash(nextHash));
      return;
    }
    window.location.hash = nextHash;
  }
};

$('loginBtn').addEventListener('click', handleLogin);
$('logoutBtn').addEventListener('click', handleLogout);
$('createPost').addEventListener('click', createPost);
$('saveTabbarConfig').addEventListener('click', saveTabbarConfig);
$('saveCoverConfig').addEventListener('click', saveCoverConfig);
$('saveRedPacketConfig').addEventListener('click', saveRedPacketConfig);
$('changePassword').addEventListener('click', changePassword);
$('refreshPosts').addEventListener('click', loadPosts);
$('tabSecondType').addEventListener('change', toggleTabbarTargetFields);
$('postImageFiles').addEventListener('change', updateSelectedFileHints);
$('postVideoFile').addEventListener('change', updateSelectedFileHints);
$('coverImageFile').addEventListener('change', updateCoverSelectedFileHint);
$('redPacketImageFile').addEventListener('change', updateRedPacketSelectedFileHint);

ui.postList.addEventListener('change', (event) => {
  const target = event.target;
  if (!target || !target.id) return;
  if (target.id.startsWith('edit-images-')) {
    const postId = target.id.slice('edit-images-'.length);
    updatePostEditSelectedFileHint(postId);
    return;
  }
  if (target.id.startsWith('edit-clear-')) {
    const postId = target.id.slice('edit-clear-'.length);
    const { appendCheckbox } = getPostEditElements(postId);
    if (target.checked && appendCheckbox) {
      appendCheckbox.checked = false;
    }
    updatePostEditSelectedFileHint(postId);
    return;
  }
  if (target.id.startsWith('edit-append-')) {
    const postId = target.id.slice('edit-append-'.length);
    const { clearCheckbox } = getPostEditElements(postId);
    if (target.checked && clearCheckbox) {
      clearCheckbox.checked = false;
    }
    updatePostEditSelectedFileHint(postId);
  }
});

ui.postList.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;

  const action = button.dataset.action || '';
  const postId = button.dataset.id || button.dataset.post || '';

  try {
    if (action === 'toggle-edit') {
      togglePostEdit(postId);
      return;
    }
    if (action === 'cancel-edit') {
      togglePostEdit(postId, false);
      return;
    }
    if (action === 'save-edit') {
      await savePostEdit(postId);
      return;
    }
    if (action === 'move-edit-image') {
      movePostEditImage(postId, button.dataset.index, button.dataset.step);
      return;
    }
    if (action === 'remove-edit-image') {
      removePostEditImage(postId, button.dataset.index);
      return;
    }
    if (action === 'toggle-pin') {
      const pinned = button.dataset.pinned === '1';
      await togglePin(postId, !pinned);
      return;
    }
    if (action === 'clear-likes') {
      await clearLikes(postId);
      return;
    }
    if (action === 'delete-post') {
      await deletePost(postId);
      return;
    }
    if (action === 'toggle-comments') {
      await toggleComments(postId);
      return;
    }
    if (action === 'toggle-likes') {
      await toggleLikes(postId);
      return;
    }
    if (action === 'delete-comment') {
      await deleteComment(button.dataset.id || '', button.dataset.post || '');
      return;
    }
    if (action === 'toggle-comment-public') {
      const isPublic = button.dataset.public !== '1';
      await setCommentPublic(button.dataset.id || '', button.dataset.post || '', isPublic);
      return;
    }
    if (action === 'toggle-like-public') {
      const isPublic = button.dataset.public !== '1';
      const nickname = decodeURIComponent(button.dataset.name || '');
      await setLikePublic(button.dataset.post || '', button.dataset.openid || '', nickname, isPublic);
    }
  } catch (error) {
    alert(error.message || '操作失败，请稍后重试');
  }
});

window.addEventListener('load', async () => {
  bindAdminViewRouting();
  syncAdminViewFromLocation({ notify: false });
  toggleTabbarTargetFields();
  updateSelectedFileHints();
  updateCoverSelectedFileHint();
  updateRedPacketSelectedFileHint();

  if (!adminToken) {
    showLoggedOut();
    return;
  }

  try {
    await ensureCloudReady();
    showLoggedIn();
    await loadConfig();
    await loadPosts();
  } catch (error) {
    handleLogout();
  }
});
