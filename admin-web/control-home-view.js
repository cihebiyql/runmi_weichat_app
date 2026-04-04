(function () {
  const bridge = window.adminConsoleBridge || null;
  const dashboardView = window.operationDashboardView || null;

  if (!bridge || !dashboardView) {
    return;
  }

  const $ = (id) => document.getElementById(id);

  const state = {
    loading: false
  };

  function setStatus(text, isError) {
    const statusEl = $('controlHomeModeStatus');
    if (!statusEl) return;
    bridge.setText(statusEl, text || '');
    statusEl.classList.toggle('error', Boolean(text) && Boolean(isError));
  }

  function setPrimaryStatus(text, isError) {
    const statusEl = $('controlPrimaryStatus');
    if (!statusEl) return;
    bridge.setText(statusEl, text || '');
    statusEl.classList.toggle('error', Boolean(text) && Boolean(isError));
  }

  function renderSummaryCards(targetId, summary) {
    const target = $(targetId);
    if (!target) return;
    target.innerHTML = dashboardView.renderMetricCards(summary || {});
  }

  async function loadControlHome() {
    if (state.loading) return;
    state.loading = true;
    setPrimaryStatus('正在刷新控制台...', false);

    try {
      const [config, dashboard] = await Promise.all([
        bridge.adminCall('getConfig'),
        bridge.adminCall('getOperationDashboardData', { rangeType: '7d' })
      ]);

      const homeTab = config && config.homeTab === 'midyear' ? 'midyear' : 'timeline';
      const modeInput = $('controlHomeMode');
      if (modeInput) {
        modeInput.value = homeTab;
      }

      renderSummaryCards('controlSummaryMetrics', dashboard && dashboard.global ? dashboard.global.summary : {});
      renderSummaryCards('controlConferenceMetrics', dashboard && dashboard.conference ? dashboard.conference.summary : {});
      setPrimaryStatus(`当前首页模式：${homeTab === 'midyear' ? '年中大课首页' : '朋友圈首页'}`, false);
    } catch (error) {
      setPrimaryStatus(error && error.message ? error.message : '控制台加载失败', true);
    } finally {
      state.loading = false;
    }
  }

  async function saveHomeMode() {
    const modeInput = $('controlHomeMode');
    const nextMode = modeInput && modeInput.value === 'midyear' ? 'midyear' : 'timeline';
    setStatus('保存中...', false);

    try {
      await bridge.adminCall('updateConfig', { homeTab: nextMode });
      setStatus('首页模式已保存', false);
      await loadControlHome();
    } catch (error) {
      setStatus(error && error.message ? error.message : '首页模式保存失败', true);
    }
  }

  function bindEvents() {
    const saveBtn = $('controlSaveHomeModeBtn');
    const momentsBtn = $('controlGoMoments');
    const conferenceBtn = $('controlGoConference');

    if (saveBtn) {
      saveBtn.addEventListener('click', saveHomeMode);
    }
    if (momentsBtn) {
      momentsBtn.addEventListener('click', () => bridge.setAdminView('moments'));
    }
    if (conferenceBtn) {
      conferenceBtn.addEventListener('click', () => bridge.setAdminView('conference'));
    }

    window.addEventListener('admin-auth-changed', async (event) => {
      if (event && event.detail && event.detail.loggedIn) {
        await loadControlHome();
        return;
      }
      setPrimaryStatus('', false);
      setStatus('', false);
    });

    window.addEventListener('admin-view-changed', async (event) => {
      if (event && event.detail && event.detail.view === 'control') {
        await loadControlHome();
      }
    });
  }

  bindEvents();

  window.controlHomeView = {
    loadControlHome,
    saveHomeMode
  };
}());
