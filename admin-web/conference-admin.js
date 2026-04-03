(function () {
  const bridge = window.adminConsoleBridge || null;
  const parser = window.ConferenceImportParser || null;

  if (!bridge || !parser) {
    return;
  }

  const state = {
    consoleData: null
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

  const resetGuideForm = () => {
    $('conferenceGuideId').value = '';
    $('conferenceGuideModuleKey').value = '';
    $('conferenceGuideTitle').value = '';
    $('conferenceGuideContent').value = '';
    $('conferenceGuideSort').value = '0';
    $('conferenceGuideStatus').value = 'draft';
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
      const title = item.title || item.moduleKey || item.welfareKey || item._id || '';
      const meta = [];
      if (item.moduleKey) meta.push(`moduleKey: ${item.moduleKey}`);
      if (item.welfareKey) meta.push(`welfareKey: ${item.welfareKey}`);
      meta.push(`sort: ${Number(item.sort || 0)}`);
      if (item.status) meta.push(`status: ${item.status}`);
      if (Object.prototype.hasOwnProperty.call(item, 'isOpen')) meta.push(`isOpen: ${item.isOpen ? 'true' : 'false'}`);
      if (item.actionType) meta.push(`actionType: ${item.actionType}`);

      return `
        <div class="conference-console-item">
          <div class="conference-console-item__main">
            <strong>${escapeHtml(title)}</strong>
            <div class="muted">${escapeHtml(meta.join(' | '))}</div>
            ${item.content ? `<div>${escapeHtml(item.content)}</div>` : ''}
            ${item.description ? `<div>${escapeHtml(item.description)}</div>` : ''}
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

  const populateGuideForm = (id) => {
    const list = state.consoleData && Array.isArray(state.consoleData.guides) ? state.consoleData.guides : [];
    const item = list.find((entry) => String(entry._id || '') === String(id || ''));
    if (!item) return;
    $('conferenceGuideId').value = item._id || '';
    $('conferenceGuideModuleKey').value = item.moduleKey || '';
    $('conferenceGuideTitle').value = item.title || '';
    $('conferenceGuideContent').value = item.content || '';
    $('conferenceGuideSort').value = String(Number(item.sort || 0));
    $('conferenceGuideStatus').value = item.status || 'draft';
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
      const data = await bridge.adminCall('getConferenceConsoleData');
      state.consoleData = data || {};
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
      await bridge.adminCall('saveConferenceHomeConfig', { homeConfig: getHomePayload() });
      setStatus('conferenceHomeStatus', '首页配置已保存', false);
      await loadConferenceConsole();
    } catch (error) {
      setStatus('conferenceHomeStatus', error.message || '保存失败', true);
    }
  }

  async function saveGuide() {
    setStatus('conferenceGuideStatusText', '保存中...', false);
    try {
      await bridge.adminCall('saveConferenceGuide', {
        _id: $('conferenceGuideId').value.trim(),
        moduleKey: $('conferenceGuideModuleKey').value.trim(),
        title: $('conferenceGuideTitle').value.trim(),
        content: $('conferenceGuideContent').value.trim(),
        sort: $('conferenceGuideSort').value.trim(),
        status: $('conferenceGuideStatus').value
      });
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

  const bindEvents = () => {
    $('conferenceRefreshBtn').addEventListener('click', loadConferenceConsole);
    $('conferenceSaveHomeBtn').addEventListener('click', saveHomeConfig);
    $('conferenceSaveGuideBtn').addEventListener('click', saveGuide);
    $('conferenceResetGuideBtn').addEventListener('click', resetGuideForm);
    $('conferenceSaveAnnouncementBtn').addEventListener('click', saveAnnouncement);
    $('conferenceResetAnnouncementBtn').addEventListener('click', resetAnnouncementForm);
    $('conferenceSaveWelfareBtn').addEventListener('click', saveWelfare);
    $('conferenceResetWelfareBtn').addEventListener('click', resetWelfareForm);
    $('conferenceImportTicketsBtn').addEventListener('click', () => importRows('ticket'));
    $('conferenceImportWhitelistBtn').addEventListener('click', () => importRows('whitelist'));
    $('conferenceSearchBtn').addEventListener('click', searchLogs);
    $('conferenceConsole').addEventListener('click', handleConsoleClick);

    window.addEventListener('admin-auth-changed', (event) => {
      if (event && event.detail && event.detail.loggedIn) {
        loadConferenceConsole();
        return;
      }
      setStatus('conferenceConsoleStatus', '', false);
    });

    window.addEventListener('load', loadConferenceConsole);
  };

  bindEvents();

  window.conferenceAdminConsole = {
    readTextFile,
    loadConferenceConsole,
    importRows,
    saveHomeConfig,
    saveAnnouncement,
    saveWelfare,
    searchLogs
  };
}());
