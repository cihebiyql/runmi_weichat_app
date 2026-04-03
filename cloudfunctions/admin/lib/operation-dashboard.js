const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;
const SHANGHAI_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});

const GLOBAL_CARD_DEFS = [
  ['app_visit_uv', '小程序访问人数', 'event'],
  ['auth_profile_completed_uv', '登录人数', 'event']
];

const CONFERENCE_CARD_DEFS = [
  ['conference_matched_user_uv', '匹配票务人数', 'business'],
  ['conference_multi_ticket_user_uv', '多票用户人数', 'business'],
  ['conference_whitelist_user_uv', '白名单用户人数', 'business'],
  ['conference_trial_click_uv', '试用领取点击人数', 'event'],
  ['conference_xiaoe_jump_uv', '小鹅通跳转人数', 'event'],
  ['conference_claim_success_uv', '领取成功人数', 'business'],
  ['conference_wecom_click_uv', '企微点击人数', 'event'],
  ['conference_material_access_uv', '资料访问人数', 'event']
];

const FUNNEL_CARD_DEFS = [
  ['conference_entry_click_uv', '年中大课入口点击人数', 'event'],
  ['conference_admission_page_uv', '我的入场访问人数', 'event'],
  ['conference_guide_page_uv', '大会指南访问人数', 'event'],
  ['conference_welfare_page_uv', '进化岛福利访问人数', 'event']
];

function toShanghaiDateKey(input) {
  if (!input) return '';
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    return input;
  }
  if (typeof input === 'object' && typeof input.toDate === 'function') {
    return toShanghaiDateKey(input.toDate());
  }
  if (typeof input === 'object' && typeof input.$date === 'number') {
    return toShanghaiDateKey(new Date(input.$date));
  }
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  const parts = SHANGHAI_DATE_FORMATTER.formatToParts(date).reduce((accumulator, part) => {
    if (part.type !== 'literal') {
      accumulator[part.type] = part.value;
    }
    return accumulator;
  }, {});
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function shiftDateKey(dateKey, days) {
  const date = new Date(`${dateKey}T00:00:00+08:00`);
  date.setUTCDate(date.getUTCDate() + days);
  return toShanghaiDateKey(date);
}

function buildDateKeys(startDate, endDate) {
  const dateKeys = [];
  let cursor = startDate;
  while (cursor <= endDate) {
    dateKeys.push(cursor);
    cursor = shiftDateKey(cursor, 1);
  }
  return dateKeys;
}

function buildDashboardRange(payload = {}, now = new Date()) {
  const rangeType = String(payload.rangeType || '7d').trim() || '7d';
  const today = toShanghaiDateKey(now);

  if (rangeType === 'custom') {
    const startDate = String(payload.startDate || '').trim();
    const endDate = String(payload.endDate || '').trim();
    if (!startDate || !endDate || startDate > endDate) {
      const error = new Error('invalid custom range');
      error.code = 400;
      throw error;
    }
    return {
      rangeType,
      startDate,
      endDate,
      dateKeys: buildDateKeys(startDate, endDate)
    };
  }

  const days = rangeType === '30d' ? 30 : 7;
  const startDate = shiftDateKey(today, -(days - 1));
  return {
    rangeType: rangeType === '30d' ? '30d' : '7d',
    startDate,
    endDate: today,
    dateKeys: buildDateKeys(startDate, today)
  };
}

function createEmptyTrend(range, metricKeys = []) {
  return range.dateKeys.map((date) => {
    const row = { date };
    metricKeys.forEach((metricKey) => {
      row[metricKey] = 0;
    });
    return row;
  });
}

function distinctCount(rows, identityField, predicate) {
  const seen = new Set();
  rows.forEach((row) => {
    if (!predicate(row)) return;
    const identity = String((row && row[identityField]) || '').trim();
    if (!identity) return;
    seen.add(identity);
  });
  return seen.size;
}

function mergeTrendMetrics(baseRows, dailyRows, scope, metricKeys) {
  const index = new Map(baseRows.map((row) => [row.date, { ...row }]));

  dailyRows
    .filter((row) => row && row.scope === scope)
    .forEach((row) => {
      const target = index.get(row.date);
      const metrics = row && row.metrics ? row.metrics : {};
      if (!target) return;
      metricKeys.forEach((metricKey) => {
        target[metricKey] = Number(metrics[metricKey]) || 0;
      });
    });

  return Array.from(index.values());
}

function mergeBusinessTrend(baseRows, rows, dateField, specs) {
  const nextRows = baseRows.map((row) => ({ ...row }));

  nextRows.forEach((trendRow) => {
    specs.forEach(([metricKey, identityField, predicate]) => {
      trendRow[metricKey] = distinctCount(rows, identityField, (row) => {
        return toShanghaiDateKey(row && row[dateField]) === trendRow.date && predicate(row);
      });
    });
  });

  return nextRows;
}

function buildCardMap(definitions, values) {
  return definitions.reduce((accumulator, [metricKey, label, source]) => {
    accumulator[metricKey] = {
      key: metricKey,
      label,
      source,
      value: Number(values[metricKey]) || 0
    };
    return accumulator;
  }, {});
}

function latestTimestamp(rows, fields = ['updatedAt', 'createdAt', 'claimedAt', 'eventAt']) {
  let latest = '';
  rows.forEach((row) => {
    fields.forEach((field) => {
      const dateKey = toShanghaiDateKey(row && row[field]);
      if (dateKey && dateKey > latest) {
        latest = dateKey;
      }
    });
  });
  return latest;
}

function buildOperationDashboardData({ range, eventRows = [], dailyRows = [], identityRows = [], claimRows = [] }) {
  const conferenceEventMetricKeys = [
    ...CONFERENCE_CARD_DEFS.map(([metricKey]) => metricKey),
    ...FUNNEL_CARD_DEFS.map(([metricKey]) => metricKey)
  ];

  const globalSummaryValues = {
    app_visit_uv: distinctCount(eventRows, 'openid', (row) => row.eventKey === 'app_visit' && row.scope === 'global'),
    auth_profile_completed_uv: distinctCount(
      eventRows,
      'openid',
      (row) => row.eventKey === 'auth_profile_completed' && row.scope === 'global'
    )
  };

  const conferenceSummaryValues = {
    conference_matched_user_uv: distinctCount(identityRows, 'phone', (row) => Number(row && row.ticketCount) > 0),
    conference_multi_ticket_user_uv: distinctCount(identityRows, 'phone', (row) => Number(row && row.ticketCount) > 1),
    conference_whitelist_user_uv: distinctCount(
      identityRows,
      'phone',
      (row) => /whitelist/i.test(String((row && row.matchSource) || ''))
    ),
    conference_trial_click_uv: distinctCount(
      eventRows,
      'openid',
      (row) => row.eventKey === 'conference_trial_click' && row.scope === 'conference'
    ),
    conference_xiaoe_jump_uv: distinctCount(
      eventRows,
      'openid',
      (row) => row.eventKey === 'conference_xiaoe_jump' && row.scope === 'conference'
    ),
    conference_claim_success_uv: distinctCount(
      claimRows,
      'openid',
      (row) => String((row && row.claimStatus) || '') === 'claimed'
    ),
    conference_wecom_click_uv: distinctCount(
      eventRows,
      'openid',
      (row) => row.eventKey === 'conference_wecom_click' && row.scope === 'conference'
    ),
    conference_material_access_uv: distinctCount(
      eventRows,
      'openid',
      (row) => row.eventKey === 'conference_material_access' && row.scope === 'conference'
    )
  };

  const funnelValues = {
    conference_entry_click_uv: distinctCount(
      eventRows,
      'openid',
      (row) => row.eventKey === 'conference_entry_click' && row.scope === 'conference'
    ),
    conference_admission_page_uv: distinctCount(
      eventRows,
      'openid',
      (row) => row.eventKey === 'conference_admission_page_show' && row.scope === 'conference'
    ),
    conference_guide_page_uv: distinctCount(
      eventRows,
      'openid',
      (row) => row.eventKey === 'conference_guide_page_show' && row.scope === 'conference'
    ),
    conference_welfare_page_uv: distinctCount(
      eventRows,
      'openid',
      (row) => row.eventKey === 'conference_welfare_page_show' && row.scope === 'conference'
    )
  };

  const globalTrend = mergeTrendMetrics(
    createEmptyTrend(range, GLOBAL_CARD_DEFS.map(([metricKey]) => metricKey)),
    dailyRows,
    'global',
    GLOBAL_CARD_DEFS.map(([metricKey]) => metricKey)
  );

  const conferenceTrendWithEvents = mergeTrendMetrics(
    createEmptyTrend(range, conferenceEventMetricKeys),
    dailyRows,
    'conference',
    conferenceEventMetricKeys
  );

  const conferenceTrend = mergeBusinessTrend(
    mergeBusinessTrend(
      conferenceTrendWithEvents,
      identityRows,
      'createdAt',
      [
        ['conference_matched_user_uv', 'phone', (row) => Number(row && row.ticketCount) > 0],
        ['conference_multi_ticket_user_uv', 'phone', (row) => Number(row && row.ticketCount) > 1],
        [
          'conference_whitelist_user_uv',
          'phone',
          (row) => /whitelist/i.test(String((row && row.matchSource) || ''))
        ]
      ]
    ),
    claimRows,
    'claimedAt',
    [
      ['conference_claim_success_uv', 'openid', (row) => String((row && row.claimStatus) || '') === 'claimed']
    ]
  );

  return {
    range,
    updatedAt: latestTimestamp([...dailyRows, ...identityRows, ...claimRows, ...eventRows]),
    global: {
      summary: buildCardMap(GLOBAL_CARD_DEFS, globalSummaryValues),
      trend: globalTrend
    },
    conference: {
      summary: buildCardMap(CONFERENCE_CARD_DEFS, conferenceSummaryValues),
      funnel: buildCardMap(FUNNEL_CARD_DEFS, funnelValues),
      trend: conferenceTrend
    },
    notes: [
      '统计起始日：2026-04-02',
      '行为型指标来自 operation_analytics_events / operation_analytics_daily',
      '票务匹配与领取成功直接读取 conference_identity_logs / conference_welfare_claims',
      '累计 UV 在所选时间范围内重新去重，趋势图按天补零输出',
      '小鹅通跳转、企微点击、资料访问在入口未配置前可能长期为 0'
    ]
  };
}

module.exports = {
  buildDashboardRange,
  buildOperationDashboardData
};
