(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.operationDashboardView = api;
}(typeof globalThis !== 'undefined' ? globalThis : window, function factory() {
  function escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderMetricCards(summary = {}) {
    const cards = Object.values(summary || {});
    if (cards.length === 0) {
      return '<div class="dashboard-empty">暂无数据</div>';
    }

    return cards.map((card) => {
      const hasCount = Object.prototype.hasOwnProperty.call(card || {}, 'count');
      return `
        <div class="dashboard-card">
          <div class="dashboard-card__label">${escapeHtml(card.label)}</div>
          <div class="dashboard-card__value">${escapeHtml(card.value)}</div>
          ${hasCount ? `<div class="dashboard-card__meta">次数 ${escapeHtml(card.count)}</div>` : ''}
        </div>
      `;
    }).join('');
  }

  function renderTrendTable(rows = [], columns = []) {
    if (!Array.isArray(rows) || rows.length === 0) {
      return '<div class="dashboard-empty">暂无趋势数据</div>';
    }

    const columnCount = columns.length + 1;
    const rowStyle = ` style="grid-template-columns: repeat(${columnCount}, minmax(0, 1fr));"`;
    const head = `
      <div class="dashboard-trend-row dashboard-trend-row--head"${rowStyle}>
        <div>日期</div>
        ${columns.map(([, label]) => `<div>${escapeHtml(label)}</div>`).join('')}
      </div>
    `;

    const body = rows.map((row) => `
      <div class="dashboard-trend-row"${rowStyle}>
        <div>${escapeHtml(row.date)}</div>
        ${columns.map(([key]) => `<div>${escapeHtml(row[key] || 0)}</div>`).join('')}
      </div>
    `).join('');

    return `<div class="dashboard-trend-table">${head}${body}</div>`;
  }

  function renderNotes(notes = []) {
    if (!Array.isArray(notes) || notes.length === 0) {
      return '<div class="dashboard-empty">暂无口径说明</div>';
    }

    return `<ul class="dashboard-note-list">${notes.map((note) => `<li>${escapeHtml(note)}</li>`).join('')}</ul>`;
  }

  return {
    renderMetricCards,
    renderTrendTable,
    renderNotes
  };
}));
