const GUIDE_CARD_TYPE_OPTIONS = new Set(['map', 'notice', 'faq', 'service_qr']);
const HOME_MODE_OPTIONS = new Set(['timeline', 'midyear']);

function trimGuideText(value) {
  return String(value || '').trim();
}

function inferGuideCardTypeFromKey(value) {
  const normalized = trimGuideText(value).toLowerCase();
  if (!normalized) {
    return 'faq';
  }
  if (normalized.startsWith('service_') || normalized.includes('qr')) {
    return 'service_qr';
  }
  if (normalized.includes('map')) {
    return 'map';
  }
  if (normalized.includes('notice') || normalized.includes('announcement')) {
    return 'notice';
  }
  return 'faq';
}

function normalizeGuideCardType(value, fallbackKey) {
  const normalized = trimGuideText(value);
  if (GUIDE_CARD_TYPE_OPTIONS.has(normalized)) {
    return normalized;
  }
  return inferGuideCardTypeFromKey(fallbackKey);
}

function serializeGuideFormPayload(values = {}) {
  const legacyModuleKey = trimGuideText(values.legacyModuleKey);
  const cardKey = trimGuideText(values.cardKey);
  const cardType = normalizeGuideCardType(values.cardType, cardKey || legacyModuleKey);
  const visibility = getGuideTypeFieldVisibility(cardType);
  const payload = {
    _id: trimGuideText(values.guideId),
    ...(legacyModuleKey ? { moduleKey: legacyModuleKey } : {}),
    cardKey,
    cardType,
    title: trimGuideText(values.title),
    summary: trimGuideText(values.summary),
    content: trimGuideText(values.content),
    sort: trimGuideText(values.sort),
    status: trimGuideText(values.status) || 'draft'
  };

  if (visibility.badge) {
    payload.badgeText = trimGuideText(values.badgeText);
  }

  if (visibility.media) {
    payload.imageUrl = trimGuideText(values.imageUrl);
  }

  if (visibility.faq) {
    payload.isPinned = values.isPinned === true;
    payload.isDefaultExpanded = values.isDefaultExpanded === true;
  }

  if (visibility.service) {
    payload.contactName = trimGuideText(values.contactName);
    payload.contactRole = trimGuideText(values.contactRole);
    payload.actionLabel = trimGuideText(values.actionLabel);
  }

  if (visibility.map) {
    payload.address = trimGuideText(values.address);
    payload.latitude = trimGuideText(values.latitude);
    payload.longitude = trimGuideText(values.longitude);
  }

  return payload;
}

function validateGuidePayload(payload = {}) {
  if (!trimGuideText(payload.cardKey)) {
    return 'cardKey required';
  }
  return '';
}

function buildGuideFormState(item = {}) {
  const legacyModuleKey = trimGuideText(item.moduleKey);
  const cardKey = trimGuideText(item.cardKey) || legacyModuleKey;

  return {
    guideId: trimGuideText(item._id),
    legacyModuleKey,
    cardKey,
    cardType: normalizeGuideCardType(item.cardType, cardKey || legacyModuleKey),
    title: trimGuideText(item.title),
    summary: trimGuideText(item.summary),
    content: trimGuideText(item.content),
    imageUrl: trimGuideText(item.imageUrl),
    sort: String(Number(item.sort || 0)),
    status: trimGuideText(item.status) || 'draft',
    badgeText: trimGuideText(item.badgeText),
    isPinned: item.isPinned === true,
    isDefaultExpanded: item.isDefaultExpanded === true,
    contactName: trimGuideText(item.contactName),
    contactRole: trimGuideText(item.contactRole),
    actionLabel: trimGuideText(item.actionLabel),
    address: trimGuideText(item.address),
    latitude: item.latitude == null ? '' : String(item.latitude),
    longitude: item.longitude == null ? '' : String(item.longitude)
  };
}

function getGuideTypeFieldVisibility(cardType) {
  const normalizedType = normalizeGuideCardType(cardType);

  return {
    badge: normalizedType === 'faq' || normalizedType === 'notice',
    media: normalizedType === 'faq' || normalizedType === 'service_qr',
    faq: normalizedType === 'faq',
    service: normalizedType === 'service_qr',
    map: normalizedType === 'map'
  };
}

function buildGuideListMeta(item = {}) {
  return [
    `cardType: ${normalizeGuideCardType(item.cardType, item.cardKey || item.moduleKey)}`,
    `cardKey: ${trimGuideText(item.cardKey) || trimGuideText(item.moduleKey)}`,
    `sort: ${Number(item.sort || 0)}`,
    `status: ${trimGuideText(item.status) || 'draft'}`,
    `isPinned: ${item.isPinned === true ? 'true' : 'false'}`,
    `isDefaultExpanded: ${item.isDefaultExpanded === true ? 'true' : 'false'}`
  ];
}

function normalizeHomeModeValue(value) {
  const normalized = trimGuideText(value);
  return HOME_MODE_OPTIONS.has(normalized) ? normalized : 'timeline';
}

function buildHomeModeUpdatePayload(value) {
  return {
    homeTab: normalizeHomeModeValue(value)
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    normalizeHomeModeValue,
    buildHomeModeUpdatePayload,
    serializeGuideFormPayload,
    buildGuideFormState,
    getGuideTypeFieldVisibility,
    buildGuideListMeta,
    validateGuidePayload
  };
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
(function () {
  const bridge = window.adminConsoleBridge || null;
  const parser = window.ConferenceImportParser || null;
  const dashboardView = window.operationDashboardView || null;

  if (!bridge || !parser) {
    return;
  }

  const state = {
    consoleData: null
  };
  const dashboardState = {
    rangeType: '7d'
  };
  const PHONE_RE = /^1\d{10}$/;

  const $ = (id) => document.getElementById(id);

  const escapeHtml = (value) => String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  const formatDateTime = (value) => {
    if (!value) return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'object' && typeof value.toDate === 'function') {
      return value.toDate().toLocaleString('zh-CN', { hour12: false });
    }
    if (typeof value === 'object' && typeof value.$date === 'number') {
      return new Date(value.$date).toLocaleString('zh-CN', { hour12: false });
    }
    return '';
  };

  const setStatus = (id, text, isError) => {
    const el = $(id);
    if (!el) return;
    bridge.setText(el, text || '');
    el.classList.toggle('error', Boolean(text) && Boolean(isError));
  };

  const setDashboardStatus = (text, isError) => {
    setStatus('operationDashboardStatus', text, isError);
  };

  const getCurrentAdminView = () => {
    if (bridge && typeof bridge.getCurrentAdminView === 'function') {
      return bridge.getCurrentAdminView();
    }
    return 'moments';
  };

  const isConferenceViewActive = () => getCurrentAdminView() === 'conference';

  const clearConferenceRuntimeStatus = () => {
    setStatus('conferenceConsoleStatus', '', false);
    setDashboardStatus('', false);
    bridge.setText($('operationDashboardLastUpdated'), '');
  };

  const loadConferenceViewData = async () => {
    if (!isConferenceViewActive()) {
      return;
    }
    await Promise.all([loadConferenceConsole(), loadOperationDashboard()]);
  };

  const normalizeSearchPhone = (value) => String(value || '').replace(/\D/g, '');

  function readTextFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('文件读取失败'));
      reader.readAsText(file, 'utf-8');
    });
  }

  const getHomePayload = () => ({
    headline: $('conferenceHeadline').value.trim(),
    noticeSummary: $('conferenceNoticeSummary').value.trim(),
    serviceContactName: $('conferenceServiceContactName').value.trim(),
    serviceContactHint: $('conferenceServiceContactHint').value.trim(),
    entryConfig: {
      admission: {
        title: $('conferenceAdmissionTitle').value.trim(),
        subtitle: $('conferenceAdmissionSubtitle').value.trim(),
        badge: $('conferenceAdmissionBadge').value.trim(),
        enabled: $('conferenceAdmissionEnabled').checked
      },
      guide: {
        title: $('conferenceGuideEntryTitle').value.trim(),
        subtitle: $('conferenceGuideEntrySubtitle').value.trim(),
        badge: $('conferenceGuideEntryBadge').value.trim(),
        enabled: $('conferenceGuideEntryEnabled').checked
      },
      welfare: {
        title: $('conferenceWelfareEntryTitle').value.trim(),
        subtitle: $('conferenceWelfareEntrySubtitle').value.trim(),
        badge: $('conferenceWelfareEntryBadge').value.trim(),
        enabled: $('conferenceWelfareEntryEnabled').checked
      }
    }
  });

  const fillHomeModeForm = (appConfig) => {
    $('conferenceHomeMode').value = normalizeHomeModeValue(appConfig && appConfig.homeTab);
  };

  const fillHomeForm = (homeConfig) => {
    const entryConfig = homeConfig && homeConfig.entryConfig ? homeConfig.entryConfig : {};
    const admission = entryConfig.admission || {};
    const guide = entryConfig.guide || {};
    const welfare = entryConfig.welfare || {};

    $('conferenceHeadline').value = homeConfig && homeConfig.headline ? homeConfig.headline : '';
    $('conferenceNoticeSummary').value = homeConfig && homeConfig.noticeSummary ? homeConfig.noticeSummary : '';
    $('conferenceServiceContactName').value = homeConfig && homeConfig.serviceContactName ? homeConfig.serviceContactName : '';
    $('conferenceServiceContactHint').value = homeConfig && homeConfig.serviceContactHint ? homeConfig.serviceContactHint : '';

    $('conferenceAdmissionTitle').value = admission.title || '';
    $('conferenceAdmissionSubtitle').value = admission.subtitle || '';
    $('conferenceAdmissionBadge').value = admission.badge || '';
    $('conferenceAdmissionEnabled').checked = admission.enabled !== false;

    $('conferenceGuideEntryTitle').value = guide.title || '';
    $('conferenceGuideEntrySubtitle').value = guide.subtitle || '';
    $('conferenceGuideEntryBadge').value = guide.badge || '';
    $('conferenceGuideEntryEnabled').checked = guide.enabled !== false;

    $('conferenceWelfareEntryTitle').value = welfare.title || '';
    $('conferenceWelfareEntrySubtitle').value = welfare.subtitle || '';
    $('conferenceWelfareEntryBadge').value = welfare.badge || '';
    $('conferenceWelfareEntryEnabled').checked = welfare.enabled !== false;
  };

  const readGuideFormValues = () => ({
    guideId: $('conferenceGuideId').value,
    legacyModuleKey: $('conferenceGuideLegacyModuleKey').value,
    cardKey: $('conferenceGuideCardKey').value,
    cardType: $('conferenceGuideCardType').value,
    title: $('conferenceGuideTitle').value,
    summary: $('conferenceGuideSummary').value,
    content: $('conferenceGuideContent').value,
    imageUrl: $('conferenceGuideImageUrl').value,
    sort: $('conferenceGuideSort').value,
    status: $('conferenceGuideStatus').value,
    badgeText: $('conferenceGuideBadgeText').value,
    isPinned: $('conferenceGuideIsPinned').checked,
    isDefaultExpanded: $('conferenceGuideIsDefaultExpanded').checked,
    contactName: $('conferenceGuideContactName').value,
    contactRole: $('conferenceGuideContactRole').value,
    actionLabel: $('conferenceGuideActionLabel').value,
    address: $('conferenceGuideAddress').value,
    latitude: $('conferenceGuideLatitude').value,
    longitude: $('conferenceGuideLongitude').value
  });

  const toggleGuideTypeFields = (cardType) => {
    const normalizedType = normalizeGuideCardType(
      cardType || $('conferenceGuideCardType').value,
      $('conferenceGuideCardKey').value || $('conferenceGuideLegacyModuleKey').value
    );
    const visibility = getGuideTypeFieldVisibility(normalizedType);
    const typeInput = $('conferenceGuideCardType');
    if (typeInput) {
      typeInput.value = normalizedType;
    }

    Array.from(document.querySelectorAll('[data-guide-field-group]')).forEach((element) => {
      const group = element.getAttribute('data-guide-field-group');
      const isVisible = group === 'common' ? true : Boolean(visibility[group]);
      element.classList.toggle('hidden', !isVisible);
    });

    return visibility;
  };

  const resetGuideForm = () => {
    $('conferenceGuideId').value = '';
    $('conferenceGuideLegacyModuleKey').value = '';
    $('conferenceGuideCardKey').value = '';
    $('conferenceGuideCardType').value = 'faq';
    $('conferenceGuideTitle').value = '';
    $('conferenceGuideSummary').value = '';
    $('conferenceGuideContent').value = '';
    $('conferenceGuideImageUrl').value = '';
    $('conferenceGuideSort').value = '0';
    $('conferenceGuideStatus').value = 'draft';
    $('conferenceGuideBadgeText').value = '';
    $('conferenceGuideIsPinned').checked = false;
    $('conferenceGuideIsDefaultExpanded').checked = false;
    $('conferenceGuideContactName').value = '';
    $('conferenceGuideContactRole').value = '';
    $('conferenceGuideActionLabel').value = '';
    $('conferenceGuideAddress').value = '';
    $('conferenceGuideLatitude').value = '';
    $('conferenceGuideLongitude').value = '';
    toggleGuideTypeFields('faq');
  };

  const resetAnnouncementForm = () => {
    $('conferenceAnnouncementId').value = '';
    $('conferenceAnnouncementTitle').value = '';
    $('conferenceAnnouncementContent').value = '';
    $('conferenceAnnouncementSort').value = '0';
    $('conferenceAnnouncementStatus').value = 'published';
  };

  const resetWelfareForm = () => {
    $('conferenceWelfareId').value = '';
    $('conferenceWelfareKey').value = '';
    $('conferenceWelfareTitle').value = '';
    $('conferenceWelfareDescription').value = '';
    $('conferenceWelfareActionType').value = '';
    $('conferenceWelfareActionValue').value = '';
    $('conferenceWelfareSort').value = '0';
    $('conferenceWelfareStatus').value = 'published';
    $('conferenceWelfareIsOpen').checked = true;
  };

  const renderList = (containerId, items, kind) => {
    const container = $(containerId);
    if (!container) return;
    if (!Array.isArray(items) || items.length === 0) {
      container.innerHTML = '<div class="muted">暂无记录</div>';
      return;
    }

    container.innerHTML = items.map((item) => {
      const title = item.title || item.cardKey || item.moduleKey || item.welfareKey || item._id || '';
      const meta = kind === 'guide' ? buildGuideListMeta(item) : [];
      if (kind !== 'guide' && item.moduleKey) meta.push(`moduleKey: ${item.moduleKey}`);
      if (item.welfareKey) meta.push(`welfareKey: ${item.welfareKey}`);
      if (kind !== 'guide') meta.push(`sort: ${Number(item.sort || 0)}`);
      if (kind !== 'guide' && item.status) meta.push(`status: ${item.status}`);
      if (Object.prototype.hasOwnProperty.call(item, 'isOpen')) meta.push(`isOpen: ${item.isOpen ? 'true' : 'false'}`);
      if (item.actionType) meta.push(`actionType: ${item.actionType}`);

      return `
        <div class="conference-console-item">
          <div class="conference-console-item__main">
            <strong>${escapeHtml(title)}</strong>
            <div class="muted">${escapeHtml(meta.join(' | '))}</div>
            ${kind === 'guide' && item.summary ? `<div>${escapeHtml(item.summary)}</div>` : ''}
            ${item.content ? `<div>${escapeHtml(item.content)}</div>` : ''}
            ${item.description ? `<div>${escapeHtml(item.description)}</div>` : ''}
            ${kind === 'guide' && item.contactRole ? `<div class="muted">${escapeHtml(item.contactRole)}</div>` : ''}
            ${kind === 'guide' && item.address ? `<div class="muted">${escapeHtml(item.address)}</div>` : ''}
            ${kind === 'guide' && item.imageUrl ? `<div class="muted">${escapeHtml(item.imageUrl)}</div>` : ''}
            ${item.actionValue ? `<div class="muted">${escapeHtml(item.actionValue)}</div>` : ''}
          </div>
          <div class="conference-console-item__actions">
            <button type="button" data-action="edit-${kind}" data-id="${escapeHtml(item._id || '')}">编辑</button>
            <button type="button" class="danger" data-action="delete-${kind}" data-id="${escapeHtml(item._id || '')}">删除</button>
          </div>
        </div>
      `;
    }).join('');
  };

  const renderImportBatches = (items) => {
    const container = $('conferenceImportBatchList');
    if (!container) return;
    if (!Array.isArray(items) || items.length === 0) {
      container.innerHTML = '<div class="muted">暂无导入批次</div>';
      return;
    }
    container.innerHTML = items.map((item) => `
      <div class="conference-console-item">
        <div class="conference-console-item__main">
          <strong>${escapeHtml(item.kind || '')}</strong>
          <div class="muted">batchId: ${escapeHtml(item.batchId || '')}</div>
          <div class="muted">total: ${Number(item.totalRows || 0)} | valid: ${Number(item.validRows || 0)} | invalid: ${Number(item.invalidRows || 0)}</div>
          <div class="muted">${escapeHtml(formatDateTime(item.updatedAt))}</div>
        </div>
      </div>
    `).join('');
  };

  const renderSearchResults = (claims, logs) => {
    const claimsWrap = $('conferenceClaimResults');
    const logsWrap = $('conferenceIdentityLogResults');

    claimsWrap.innerHTML = Array.isArray(claims) && claims.length > 0
      ? claims.map((item) => `
          <div class="conference-console-item">
            <div class="conference-console-item__main">
              <strong>${escapeHtml(item.welfareKey || '')}</strong>
              <div class="muted">phone: ${escapeHtml(item.phone || '')} | status: ${escapeHtml(item.claimStatus || '')}</div>
              <div class="muted">${escapeHtml(formatDateTime(item.claimedAt || item.updatedAt))}</div>
            </div>
          </div>
        `).join('')
      : '<div class="muted">未找到福利领取记录</div>';

    logsWrap.innerHTML = Array.isArray(logs) && logs.length > 0
      ? logs.map((item) => `
          <div class="conference-console-item">
            <div class="conference-console-item__main">
              <strong>${escapeHtml(item.phone || '')}</strong>
              <div class="muted">matchResult: ${escapeHtml(item.matchResult || '')} | source: ${escapeHtml(item.matchSource || '')}</div>
              <div class="muted">ticketCount: ${Number(item.ticketCount || 0)} | fallback: ${item.fallbackTriggered ? 'true' : 'false'}</div>
              <div class="muted">${escapeHtml(formatDateTime(item.createdAt))}</div>
            </div>
          </div>
        `).join('')
      : '<div class="muted">未找到身份核验记录</div>';
  };

  const readDashboardPayload = () => {
    if (dashboardState.rangeType === 'custom') {
      const startDate = $('operationDashboardStartDate').value;
      const endDate = $('operationDashboardEndDate').value;
      if (startDate && endDate) {
        return {
          rangeType: 'custom',
          startDate,
          endDate
        };
      }
    }

    return {
      rangeType: dashboardState.rangeType === '30d' ? '30d' : '7d'
    };
  };

  const renderOperationDashboard = (payload = {}) => {
    if (!dashboardView) return;

    $('operationDashboardLastUpdated').textContent = payload.updatedAt
      ? `最后更新：${payload.updatedAt}`
      : '最后更新：暂无数据';

    $('operationDashboardGlobalCards').innerHTML = dashboardView.renderMetricCards(
      payload.global && payload.global.summary ? payload.global.summary : {}
    );
    $('operationDashboardConferenceCards').innerHTML = dashboardView.renderMetricCards(
      payload.conference && payload.conference.summary ? payload.conference.summary : {}
    );
    $('operationDashboardConferenceFunnel').innerHTML = dashboardView.renderMetricCards(
      payload.conference && payload.conference.funnel ? payload.conference.funnel : {}
    );
    $('operationDashboardGlobalTrend').innerHTML = dashboardView.renderTrendTable(
      payload.global && Array.isArray(payload.global.trend) ? payload.global.trend : [],
      [
        ['app_visit_uv', '访问'],
        ['auth_profile_completed_uv', '登录']
      ]
    );
    $('operationDashboardConferenceTrend').innerHTML = dashboardView.renderTrendTable(
      payload.conference && Array.isArray(payload.conference.trend) ? payload.conference.trend : [],
      [
        ['conference_entry_click_uv', '入口'],
        ['conference_admission_page_uv', '入场'],
        ['conference_guide_page_uv', '指南'],
        ['conference_welfare_page_uv', '福利'],
        ['conference_trial_click_uv', '试学']
      ]
    );
    $('operationDashboardGlobalTrend').innerHTML = dashboardView.renderTrendTable(
      payload.global && Array.isArray(payload.global.trend) ? payload.global.trend : [],
      [
        ['app_visit_uv', '访问UV'],
        ['app_visit_count', '访问次数'],
        ['auth_profile_completed_uv', '登录UV'],
        ['auth_profile_completed_count', '登录次数']
      ]
    );
    $('operationDashboardConferenceTrend').innerHTML = dashboardView.renderTrendTable(
      payload.conference && Array.isArray(payload.conference.trend) ? payload.conference.trend : [],
      [
        ['conference_entry_click_uv', '入口UV'],
        ['conference_entry_click_count', '入口次数'],
        ['conference_admission_page_uv', '入场UV'],
        ['conference_admission_page_count', '入场次数'],
        ['conference_guide_page_uv', '指南UV'],
        ['conference_guide_page_count', '指南次数'],
        ['conference_welfare_page_uv', '福利UV'],
        ['conference_welfare_page_count', '福利次数'],
        ['conference_trial_click_uv', '试学UV'],
        ['conference_trial_click_count', '试学次数']
      ]
    );
    $('operationDashboardNotes').innerHTML = dashboardView.renderNotes(payload.notes || []);
  };

  const populateGuideForm = (id) => {
    const list = state.consoleData && Array.isArray(state.consoleData.guides) ? state.consoleData.guides : [];
    const item = list.find((entry) => String(entry._id || '') === String(id || ''));
    if (!item) return;
    const formState = buildGuideFormState(item);

    $('conferenceGuideId').value = formState.guideId;
    $('conferenceGuideLegacyModuleKey').value = formState.legacyModuleKey;
    $('conferenceGuideCardKey').value = formState.cardKey;
    $('conferenceGuideCardType').value = formState.cardType;
    $('conferenceGuideTitle').value = formState.title;
    $('conferenceGuideSummary').value = formState.summary;
    $('conferenceGuideContent').value = formState.content;
    $('conferenceGuideImageUrl').value = formState.imageUrl;
    $('conferenceGuideSort').value = formState.sort;
    $('conferenceGuideStatus').value = formState.status;
    $('conferenceGuideBadgeText').value = formState.badgeText;
    $('conferenceGuideIsPinned').checked = formState.isPinned;
    $('conferenceGuideIsDefaultExpanded').checked = formState.isDefaultExpanded;
    $('conferenceGuideContactName').value = formState.contactName;
    $('conferenceGuideContactRole').value = formState.contactRole;
    $('conferenceGuideActionLabel').value = formState.actionLabel;
    $('conferenceGuideAddress').value = formState.address;
    $('conferenceGuideLatitude').value = formState.latitude;
    $('conferenceGuideLongitude').value = formState.longitude;
    toggleGuideTypeFields(formState.cardType);
  };

  const populateAnnouncementForm = (id) => {
    const list = state.consoleData && Array.isArray(state.consoleData.announcements) ? state.consoleData.announcements : [];
    const item = list.find((entry) => String(entry._id || '') === String(id || ''));
    if (!item) return;
    $('conferenceAnnouncementId').value = item._id || '';
    $('conferenceAnnouncementTitle').value = item.title || '';
    $('conferenceAnnouncementContent').value = item.content || '';
    $('conferenceAnnouncementSort').value = String(Number(item.sort || 0));
    $('conferenceAnnouncementStatus').value = item.status || 'published';
  };

  const populateWelfareForm = (id) => {
    const list = state.consoleData && Array.isArray(state.consoleData.welfareItems) ? state.consoleData.welfareItems : [];
    const item = list.find((entry) => String(entry._id || '') === String(id || ''));
    if (!item) return;
    $('conferenceWelfareId').value = item._id || '';
    $('conferenceWelfareKey').value = item.welfareKey || '';
    $('conferenceWelfareTitle').value = item.title || '';
    $('conferenceWelfareDescription').value = item.description || '';
    $('conferenceWelfareActionType').value = item.actionType || '';
    $('conferenceWelfareActionValue').value = item.actionValue || '';
    $('conferenceWelfareSort').value = String(Number(item.sort || 0));
    $('conferenceWelfareStatus').value = item.status || 'published';
    $('conferenceWelfareIsOpen').checked = item.isOpen !== false;
  };

  async function loadConferenceConsole() {
    setStatus('conferenceConsoleStatus', '加载中...', false);
    try {
      const [data, appConfig] = await Promise.all([
        bridge.adminCall('getConferenceConsoleData'),
        bridge.adminCall('getConfig')
      ]);
      state.consoleData = data || {};
      fillHomeModeForm(appConfig || {});
      fillHomeForm(state.consoleData.homeConfig || {});
      renderList('conferenceGuideList', state.consoleData.guides || [], 'guide');
      renderList('conferenceAnnouncementList', state.consoleData.announcements || [], 'announcement');
      renderList('conferenceWelfareList', state.consoleData.welfareItems || [], 'welfare');
      renderImportBatches(state.consoleData.importBatches || []);
      setStatus('conferenceConsoleStatus', '已刷新', false);
      window.setTimeout(() => setStatus('conferenceConsoleStatus', '', false), 1500);
    } catch (error) {
      setStatus('conferenceConsoleStatus', error.message || '加载失败', true);
    }
  }

  async function loadOperationDashboard() {
    if (!dashboardView) return;

    setDashboardStatus('加载中...', false);
    try {
      const payload = await bridge.adminCall('getOperationDashboardData', readDashboardPayload());
      renderOperationDashboard(payload || {});
      setDashboardStatus('已刷新', false);
      window.setTimeout(() => setDashboardStatus('', false), 1500);
    } catch (error) {
      setDashboardStatus(error.message || '加载失败', true);
    }
  }

  async function importRows(kind) {
    const prefix = kind === 'ticket' ? 'conferenceTickets' : 'conferenceWhitelist';
    const file = (($(`${prefix}File`).files || [])[0]) || null;
    const rawText = $(`${prefix}Text`).value.trim();
    let sourceText = rawText;

    setStatus(`${prefix}Status`, '解析中...', false);

    try {
      if (file) {
        sourceText = await readTextFile(file);
      }
      const rows = parser.parseDelimitedText(sourceText);
      if (!Array.isArray(rows) || rows.length === 0) {
        throw new Error('请提供有效的 CSV 或 TSV 内容');
      }

      const action = kind === 'ticket' ? 'importConferenceTickets' : 'importConferenceWhitelist';
      const result = await bridge.adminCall(action, { rows });
      setStatus(`${prefix}Status`, `导入完成：${result.successRows || 0}/${result.totalRows || rows.length}`, false);
      await loadConferenceConsole();
    } catch (error) {
      setStatus(`${prefix}Status`, error.message || '导入失败', true);
    }
  }

  async function saveHomeConfig() {
    setStatus('conferenceHomeStatus', '保存中...', false);
    try {
      await bridge.adminCall('updateConfig', buildHomeModeUpdatePayload($('conferenceHomeMode').value));
      await bridge.adminCall('saveConferenceHomeConfig', { homeConfig: getHomePayload() });
      setStatus('conferenceHomeStatus', '首页配置已保存', false);
      await loadConferenceConsole();
    } catch (error) {
      setStatus('conferenceHomeStatus', error.message || '保存失败', true);
    }
  }

  async function saveGuide() {
    const payload = serializeGuideFormPayload(readGuideFormValues());
    const validationMessage = validateGuidePayload(payload);
    if (validationMessage) {
      setStatus('conferenceGuideStatusText', validationMessage, true);
      return;
    }

    setStatus('conferenceGuideStatusText', '保存中...', false);
    try {
      await bridge.adminCall('saveConferenceGuide', payload);
      setStatus('conferenceGuideStatusText', '指南已保存', false);
      resetGuideForm();
      await loadConferenceConsole();
    } catch (error) {
      setStatus('conferenceGuideStatusText', error.message || '保存失败', true);
    }
  }

  async function saveAnnouncement() {
    setStatus('conferenceAnnouncementStatusText', '保存中...', false);
    try {
      await bridge.adminCall('saveConferenceAnnouncement', {
        _id: $('conferenceAnnouncementId').value.trim(),
        title: $('conferenceAnnouncementTitle').value.trim(),
        content: $('conferenceAnnouncementContent').value.trim(),
        sort: $('conferenceAnnouncementSort').value.trim(),
        status: $('conferenceAnnouncementStatus').value
      });
      setStatus('conferenceAnnouncementStatusText', '公告已保存', false);
      resetAnnouncementForm();
      await loadConferenceConsole();
    } catch (error) {
      setStatus('conferenceAnnouncementStatusText', error.message || '保存失败', true);
    }
  }

  async function saveWelfare() {
    setStatus('conferenceWelfareStatusText', '保存中...', false);
    try {
      await bridge.adminCall('saveConferenceWelfare', {
        _id: $('conferenceWelfareId').value.trim(),
        welfareKey: $('conferenceWelfareKey').value.trim(),
        title: $('conferenceWelfareTitle').value.trim(),
        description: $('conferenceWelfareDescription').value.trim(),
        actionType: $('conferenceWelfareActionType').value.trim(),
        actionValue: $('conferenceWelfareActionValue').value.trim(),
        isOpen: $('conferenceWelfareIsOpen').checked,
        sort: $('conferenceWelfareSort').value.trim(),
        status: $('conferenceWelfareStatus').value
      });
      setStatus('conferenceWelfareStatusText', '福利已保存', false);
      resetWelfareForm();
      await loadConferenceConsole();
    } catch (error) {
      setStatus('conferenceWelfareStatusText', error.message || '保存失败', true);
    }
  }

  async function searchLogs() {
    const phone = normalizeSearchPhone($('conferenceSearchPhone').value);
    setStatus('conferenceSearchStatus', '查询中...', false);
    if (!PHONE_RE.test(phone)) {
      renderSearchResults([], []);
      setStatus('conferenceSearchStatus', '请输入有效手机号', true);
      return;
    }
    try {
      const [claims, logs] = await Promise.all([
        bridge.adminCall('searchConferenceClaims', { phone }),
        bridge.adminCall('searchConferenceIdentityLogs', { phone })
      ]);
      renderSearchResults(claims.rows || [], logs.rows || []);
      setStatus('conferenceSearchStatus', '查询完成', false);
    } catch (error) {
      setStatus('conferenceSearchStatus', error.message || '查询失败', true);
    }
  }

  const handleConsoleClick = async (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;

    const action = button.dataset.action;
    const id = button.dataset.id || '';

    if (action === 'edit-guide') {
      populateGuideForm(id);
      return;
    }
    if (action === 'edit-announcement') {
      populateAnnouncementForm(id);
      return;
    }
    if (action === 'edit-welfare') {
      populateWelfareForm(id);
      return;
    }

    try {
      if (action === 'delete-guide') {
        await bridge.adminCall('deleteConferenceGuide', { _id: id });
      }
      if (action === 'delete-announcement') {
        await bridge.adminCall('deleteConferenceAnnouncement', { _id: id });
      }
      if (action === 'delete-welfare') {
        await bridge.adminCall('deleteConferenceWelfare', { _id: id });
      }
      await loadConferenceConsole();
    } catch (error) {
      setStatus('conferenceConsoleStatus', error.message || '操作失败', true);
    }
  };

  const applyDashboardPreset = (rangeType) => {
    dashboardState.rangeType = rangeType;
    if (rangeType !== 'custom') {
      $('operationDashboardStartDate').value = '';
      $('operationDashboardEndDate').value = '';
    }
    loadOperationDashboard();
  };

  const handleDashboardDateChange = () => {
    dashboardState.rangeType = 'custom';
    const startDate = $('operationDashboardStartDate').value;
    const endDate = $('operationDashboardEndDate').value;
    if (startDate && endDate) {
      loadOperationDashboard();
    }
  };

  const bindEvents = () => {
    $('conferenceRefreshBtn').addEventListener('click', async () => {
      await loadConferenceViewData();
    });
    $('conferenceSaveHomeBtn').addEventListener('click', saveHomeConfig);
    $('conferenceSaveGuideBtn').addEventListener('click', saveGuide);
    $('conferenceResetGuideBtn').addEventListener('click', resetGuideForm);
    $('conferenceGuideCardType').addEventListener('change', (event) => {
      toggleGuideTypeFields(event && event.target ? event.target.value : '');
    });
    $('conferenceSaveAnnouncementBtn').addEventListener('click', saveAnnouncement);
    $('conferenceResetAnnouncementBtn').addEventListener('click', resetAnnouncementForm);
    $('conferenceSaveWelfareBtn').addEventListener('click', saveWelfare);
    $('conferenceResetWelfareBtn').addEventListener('click', resetWelfareForm);
    $('conferenceImportTicketsBtn').addEventListener('click', () => importRows('ticket'));
    $('conferenceImportWhitelistBtn').addEventListener('click', () => importRows('whitelist'));
    $('conferenceSearchBtn').addEventListener('click', searchLogs);
    $('conferenceConsole').addEventListener('click', handleConsoleClick);
    if (dashboardView) {
      $('operationDashboardRefreshBtn').addEventListener('click', loadOperationDashboard);
      $('operationDashboardPreset7d').addEventListener('click', () => applyDashboardPreset('7d'));
      $('operationDashboardPreset30d').addEventListener('click', () => applyDashboardPreset('30d'));
      $('operationDashboardStartDate').addEventListener('change', handleDashboardDateChange);
      $('operationDashboardEndDate').addEventListener('change', handleDashboardDateChange);
    }

    window.addEventListener('admin-auth-changed', async (event) => {
      if (event && event.detail && event.detail.loggedIn) {
        await loadConferenceViewData();
        return;
      }
      clearConferenceRuntimeStatus();
    });

    window.addEventListener('admin-view-changed', async (event) => {
      if (event && event.detail && event.detail.view === 'conference') {
        await loadConferenceViewData();
        return;
      }
      clearConferenceRuntimeStatus();
    });
  };

  bindEvents();
  toggleGuideTypeFields('faq');

  window.conferenceAdminConsole = {
    readTextFile,
    loadConferenceConsole,
    loadOperationDashboard,
    importRows,
    saveHomeConfig,
    saveGuide,
    saveAnnouncement,
    saveWelfare,
    searchLogs
  };
}());
}
