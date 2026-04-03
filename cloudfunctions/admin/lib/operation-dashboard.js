const SHANGHAI_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});

const GLOBAL_CARD_DEFS = [
  {
    key: 'app_visit_uv',
    label: '小程序访问人数',
    source: 'event',
    scope: 'global',
    eventKey: 'app_visit',
    countKey: 'app_visit_count'
  },
  {
    key: 'auth_profile_completed_uv',
    label: '登录人数',
    source: 'event',
    scope: 'global',
    eventKey: 'auth_profile_completed',
    countKey: 'auth_profile_completed_count'
  }
];

const CONFERENCE_CARD_DEFS = [
  {
    key: 'conference_matched_user_uv',
    label: '匹配票务人数',
    source: 'business'
  },
  {
    key: 'conference_multi_ticket_user_uv',
    label: '多票用户人数',
    source: 'business'
  },
  {
    key: 'conference_whitelist_user_uv',
    label: '白名单用户人数',
    source: 'business'
  },
  {
    key: 'conference_trial_click_uv',
    label: '试学领取点击人数',
    source: 'event',
    scope: 'conference',
    eventKey: 'conference_trial_click',
    countKey: 'conference_trial_click_count'
  },
  {
    key: 'conference_xiaoe_jump_uv',
    label: '小鹅通跳转人数',
    source: 'event',
    scope: 'conference',
    eventKey: 'conference_xiaoe_jump',
    countKey: 'conference_xiaoe_jump_count'
  },
  {
    key: 'conference_claim_success_uv',
    label: '领取成功人数',
    source: 'business'
  },
  {
    key: 'conference_wecom_click_uv',
    label: '企微点击人数',
    source: 'event',
    scope: 'conference',
    eventKey: 'conference_wecom_click',
    countKey: 'conference_wecom_click_count'
  },
  {
    key: 'conference_material_access_uv',
    label: '资料访问人数',
    source: 'event',
    scope: 'conference',
    eventKey: 'conference_material_access',
    countKey: 'conference_material_access_count'
  }
];

const FUNNEL_CARD_DEFS = [
  {
    key: 'conference_entry_click_uv',
    label: '年中大课入口点击人数',
    source: 'event',
    scope: 'conference',
    eventKey: 'conference_entry_click',
    countKey: 'conference_entry_click_count'
  },
  {
    key: 'conference_admission_page_uv',
    label: '我的入场访问人数',
    source: 'event',
    scope: 'conference',
    eventKey: 'conference_admission_page_show',
    countKey: 'conference_admission_page_count'
  },
  {
    key: 'conference_guide_page_uv',
    label: '大会指南访问人数',
    source: 'event',
    scope: 'conference',
    eventKey: 'conference_guide_page_show',
    countKey: 'conference_guide_page_count'
  },
  {
    key: 'conference_welfare_page_uv',
    label: '进化岛福利访问人数',
    source: 'event',
    scope: 'conference',
    eventKey: 'conference_welfare_page_show',
    countKey: 'conference_welfare_page_count'
  }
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

function countRows(rows, predicate) {
  let total = 0;
  rows.forEach((row) => {
    if (predicate(row)) {
      total += 1;
    }
  });
  return total;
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

function eventRowDateKey(row) {
  return toShanghaiDateKey(row && (row.eventDate || row.eventAt || row.createdAt));
}

function mergeEventCountTrend(baseRows, eventRows, definitions) {
  const nextRows = baseRows.map((row) => ({ ...row }));

  nextRows.forEach((trendRow) => {
    definitions.forEach((definition) => {
      if (!definition.countKey || !definition.eventKey) return;
      trendRow[definition.countKey] = countRows(eventRows, (row) => {
        return eventRowDateKey(row) === trendRow.date
          && row.eventKey === definition.eventKey
          && row.scope === definition.scope;
      });
    });
  });

  return nextRows;
}

function buildCardMap(definitions, values, counts = {}) {
  return definitions.reduce((accumulator, definition) => {
    const card = {
      key: definition.key,
      label: definition.label,
      source: definition.source,
      value: Number(values[definition.key]) || 0
    };
    if (Object.prototype.hasOwnProperty.call(counts, definition.key)) {
      card.count = Number(counts[definition.key]) || 0;
    }
    accumulator[definition.key] = card;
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

function buildEventSummary(rows, definitions) {
  const values = {};
  const counts = {};

  definitions.forEach((definition) => {
    values[definition.key] = distinctCount(rows, 'openid', (row) => {
      return row.eventKey === definition.eventKey && row.scope === definition.scope;
    });
    counts[definition.key] = countRows(rows, (row) => {
      return row.eventKey === definition.eventKey && row.scope === definition.scope;
    });
  });

  return { values, counts };
}

function metricKeysForTrend(definitions) {
  return definitions.flatMap((definition) => {
    if (definition.countKey) {
      return [definition.key, definition.countKey];
    }
    return [definition.key];
  });
}

function buildOperationDashboardData({ range, eventRows = [], dailyRows = [], identityRows = [], claimRows = [] }) {
  const globalEventSummary = buildEventSummary(eventRows, GLOBAL_CARD_DEFS);
  const conferenceEventDefinitions = [
    ...CONFERENCE_CARD_DEFS.filter((definition) => definition.source === 'event'),
    ...FUNNEL_CARD_DEFS
  ];
  const conferenceEventSummary = buildEventSummary(eventRows, conferenceEventDefinitions);

  const conferenceSummaryValues = {
    conference_matched_user_uv: distinctCount(identityRows, 'phone', (row) => Number(row && row.ticketCount) > 0),
    conference_multi_ticket_user_uv: distinctCount(identityRows, 'phone', (row) => Number(row && row.ticketCount) > 1),
    conference_whitelist_user_uv: distinctCount(
      identityRows,
      'phone',
      (row) => /whitelist/i.test(String((row && row.matchSource) || ''))
    ),
    conference_trial_click_uv: conferenceEventSummary.values.conference_trial_click_uv,
    conference_xiaoe_jump_uv: conferenceEventSummary.values.conference_xiaoe_jump_uv,
    conference_claim_success_uv: distinctCount(
      claimRows,
      'openid',
      (row) => String((row && row.claimStatus) || '') === 'claimed'
    ),
    conference_wecom_click_uv: conferenceEventSummary.values.conference_wecom_click_uv,
    conference_material_access_uv: conferenceEventSummary.values.conference_material_access_uv
  };

  const funnelValues = {
    conference_entry_click_uv: conferenceEventSummary.values.conference_entry_click_uv,
    conference_admission_page_uv: conferenceEventSummary.values.conference_admission_page_uv,
    conference_guide_page_uv: conferenceEventSummary.values.conference_guide_page_uv,
    conference_welfare_page_uv: conferenceEventSummary.values.conference_welfare_page_uv
  };

  let globalTrend = mergeTrendMetrics(
    createEmptyTrend(range, metricKeysForTrend(GLOBAL_CARD_DEFS)),
    dailyRows,
    'global',
    GLOBAL_CARD_DEFS.map((definition) => definition.key)
  );
  globalTrend = mergeEventCountTrend(globalTrend, eventRows, GLOBAL_CARD_DEFS);

  let conferenceTrend = mergeTrendMetrics(
    createEmptyTrend(range, metricKeysForTrend([...CONFERENCE_CARD_DEFS, ...FUNNEL_CARD_DEFS])),
    dailyRows,
    'conference',
    conferenceEventDefinitions.map((definition) => definition.key)
  );
  conferenceTrend = mergeEventCountTrend(conferenceTrend, eventRows, conferenceEventDefinitions);
  conferenceTrend = mergeBusinessTrend(
    conferenceTrend,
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
  );
  conferenceTrend = mergeBusinessTrend(
    conferenceTrend,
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
      summary: buildCardMap(GLOBAL_CARD_DEFS, globalEventSummary.values, globalEventSummary.counts),
      trend: globalTrend
    },
    conference: {
      summary: buildCardMap(
        CONFERENCE_CARD_DEFS,
        conferenceSummaryValues,
        conferenceEventSummary.counts
      ),
      funnel: buildCardMap(FUNNEL_CARD_DEFS, funnelValues, conferenceEventSummary.counts),
      trend: conferenceTrend
    },
    notes: [
      '统计起始日：2026-04-02',
      '行为型指标来自 operation_analytics_events / operation_analytics_daily',
      '票务匹配与领取成功直接读取 conference_identity_logs / conference_welfare_claims',
      '累计 UV 在所选时间范围内重新去重，趋势图按天补零输出',
      '事件型卡片同时展示人数与次数，业务事实型指标仅展示人数'
    ]
  };
}

module.exports = {
  buildDashboardRange,
  buildOperationDashboardData
};
