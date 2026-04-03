# Local Static Content Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep the timeline homepage unchanged while making `admission`, `guide`, and `welfare` fully demoable in WeChat DevTools with local static data sourced from sanitized repo fixtures and an optional ignored private admission fixture.

**Architecture:** Add a miniprogram-side local conference provider that returns the same payload shapes the current pages already expect. Store sanitized static content under `miniprogram/data/conference/`, let `lookupAdmission({ manualPhone })` read an ignored private fixture when present and otherwise fall back to a repo-safe demo fixture, and keep page changes limited to grouped guide rendering plus static welfare CTA behavior.

**Tech Stack:** WeChat Mini Program native pages (`.js` / `.wxml` / `.wxss` / `.json`), CommonJS data modules, Node.js built-in test runner (`node --test`), `node --check`, PowerShell fixture generation for the user-provided CSV, WeChat DevTools manual smoke compile.

---

## File Map

- Create: `miniprogram/data/conference/admission-demo.js`
  - Repo-safe masked admission fixture plus fallback copy.
- Create: `miniprogram/data/conference/guide-content.js`
  - Structured guide payload with announcements, grouped sections, and service contact text.
- Create: `miniprogram/data/conference/welfare-content.js`
  - Static welfare cards and preview CTA copy.
- Create: `miniprogram/utils/local-admission.js`
  - Phone normalization, scientific-notation recovery, record cleanup, and lookup-result builder.
- Create: `miniprogram/utils/local-conference.js`
  - Local `getAdmissionSnapshot` / `lookupAdmission` / `getGuideData` / `getWelfareData` / `claimWelfare`.
- Create: `miniprogram/tests/local-admission.test.cjs`
  - Regression tests for phone normalization and single/multiple/empty lookup shapes.
- Create: `miniprogram/tests/conference-local.test.cjs`
  - Regression tests for miniprogram-side local provider wiring.
- Create: `scripts/build-midyear-admission-fixture.ps1`
  - Local-only CSV-to-private-fixture generator for the user’s real admission sheet.
- Modify: `.gitignore`
  - Ignore `miniprogram/data/private/` so real ticket data never enters git.
- Modify: `miniprogram/utils/conference.js`
  - Prefer local static provider for snapshot, manual admission lookup, guide, welfare, and welfare preview actions.
- Modify: `miniprogram/utils/guide-view.js`
  - Sort and filter grouped guide sections and their nested items.
- Modify: `miniprogram/pages/guide/guide.wxml`
  - Render each guide group as its own content block instead of flattening all sections under one heading.
- Modify: `miniprogram/tests/guide-view.test.cjs`
  - Lock grouped guide rendering and key PRD copy.
- Modify: `miniprogram/utils/welfare-view.js`
  - Respect per-card CTA labels like `联系小师妹` and `查看说明`.
- Modify: `miniprogram/pages/welfare/welfare.js`
  - Treat local welfare actions as preview/toast behavior instead of real claim completion.
- Modify: `miniprogram/tests/welfare-view.test.cjs`
  - Lock CTA copy and pending-state behavior.
- Modify: `miniprogram/tests/welfare-page.test.cjs`
  - Lock preview-action behavior and claiming-state reset.

### Task 1: Add Sanitized Static Content and Admission Fixture Utilities

**Files:**
- Create: `miniprogram/data/conference/admission-demo.js`
- Create: `miniprogram/data/conference/guide-content.js`
- Create: `miniprogram/data/conference/welfare-content.js`
- Create: `miniprogram/utils/local-admission.js`
- Create: `miniprogram/tests/local-admission.test.cjs`
- Create: `scripts/build-midyear-admission-fixture.ps1`
- Modify: `.gitignore`

- [ ] **Step 1: Write the failing admission utility test**

```js
const test = require('node:test');
const assert = require('node:assert/strict');

const {
  normalizeAdmissionPhone,
  buildAdmissionLookupResult
} = require('../utils/local-admission');
const {
  admissionDemoRecords,
  admissionFallback
} = require('../data/conference/admission-demo');

test('normalizeAdmissionPhone recovers scientific notation and trims country code noise', () => {
  assert.equal(normalizeAdmissionPhone('1.3800001234E+10'), '13800001234');
  assert.equal(normalizeAdmissionPhone('+86 139 0000 4567'), '13900004567');
  assert.equal(normalizeAdmissionPhone(' 138-0000-1234 '), '13800001234');
});

test('buildAdmissionLookupResult keeps duplicate matches for one phone number', () => {
  const payload = buildAdmissionLookupResult({
    phone: '13900004567',
    records: admissionDemoRecords,
    fallback: admissionFallback
  });

  assert.equal(payload.matchResult, 'multiple');
  assert.equal(payload.matches.length, 2);
  assert.equal(payload.matches[0].ticketType, '双人票（主票）');
  assert.equal(payload.matches[1].ticketType, '双人票（同行）');
});

test('buildAdmissionLookupResult returns stable fallback copy for misses', () => {
  const payload = buildAdmissionLookupResult({
    phone: '13700009999',
    records: admissionDemoRecords,
    fallback: admissionFallback
  });

  assert.equal(payload.matchResult, 'none');
  assert.equal(payload.matches.length, 0);
  assert.equal(payload.fallback.label, '如需人工协助');
  assert.equal(payload.fallback.hint, '请核对购票手机号，或联系年中大课小师妹处理');
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test miniprogram/tests/local-admission.test.cjs`

Expected: FAIL with `Cannot find module '../utils/local-admission'` because the local admission utility and demo fixture do not exist yet.

- [ ] **Step 3: Add the demo fixture, guide/welfare static payloads, local admission utility, private ignore rule, and CSV generator**

`.gitignore`

```gitignore
# Environment variables
.env.local

# Local-only conference fixtures
miniprogram/data/private/
```

`miniprogram/data/conference/admission-demo.js`

```js
const admissionFallback = {
  type: 'contact',
  label: '如需人工协助',
  hint: '请核对购票手机号，或联系年中大课小师妹处理'
};

const admissionDemoRecords = [
  {
    phone: '13800001234',
    name: '示例学员',
    ticketType: '单人票（早鸟）',
    seatNo: '2排08座',
    remark: '请凭页面信息到现场核验',
    source: 'ticket',
    channel: '视频号',
    signupAt: '2026-03-20 10:30:00'
  },
  {
    phone: '13900004567',
    name: '示例主票',
    ticketType: '双人票（主票）',
    seatNo: '5排12座',
    remark: '同手机号下存在多张票，请按名单核验',
    source: 'ticket',
    channel: '企微',
    signupAt: '2026-03-21 11:20:00'
  },
  {
    phone: '13900004567',
    name: '示例同行人',
    ticketType: '双人票（同行）',
    seatNo: '5排13座',
    remark: '同手机号下存在多张票，请按名单核验',
    source: 'ticket',
    channel: '企微',
    signupAt: '2026-03-21 11:20:00'
  }
];

module.exports = {
  admissionFallback,
  admissionDemoRecords
};
```

`miniprogram/data/conference/guide-content.js`

```js
module.exports = {
  title: '大会指南',
  announcements: [
    {
      moduleKey: 'event_date_location',
      title: '2026 年 5 月 16 日，上海影城·杜比厅',
      content: '请提前确认行程，预计活动开始前一周开放出票与座位查询。',
      sort: 10,
      status: 'published'
    },
    {
      moduleKey: 'qr_only',
      title: '购票二维码是唯一入场凭证',
      content: '官方不会主动拉群或加微信，请以小程序、订单通知和官方公告为准。',
      sort: 20,
      status: 'published'
    }
  ],
  sections: [
    {
      moduleKey: 'conference_info',
      title: '大会信息',
      sort: 10,
      status: 'published',
      items: [
        {
          title: '时间',
          content: '2026 年 5 月 16 日（周六）',
          sort: 10,
          status: 'published'
        },
        {
          title: '地点',
          content: '上海影城·杜比厅',
          sort: 20,
          status: 'published'
        },
        {
          title: '课程形式',
          content: '线下年中大课，聚焦全年中段经营与进化主题。',
          sort: 30,
          status: 'published'
        },
        {
          title: '与年度演讲的区别',
          content: '年中大课更偏深度课程与经营方法，年度演讲更偏年度观察与趋势总结。',
          sort: 40,
          status: 'published'
        },
        {
          title: '票种说明',
          content: '不同票种对应不同座区与权益，请以下单页面展示为准。',
          sort: 50,
          status: 'published'
        }
      ]
    },
    {
      moduleKey: 'admission_rules',
      title: '入场说明',
      sort: 20,
      status: 'published',
      items: [
        {
          title: '入场凭证',
          content: '购票二维码是唯一有效凭证，现场请直接出示二维码核验入场。',
          sort: 10,
          status: 'published'
        },
        {
          title: '出票与查座',
          content: '预计活动开始前一周开放出票与座位查询，请耐心等待官方通知。',
          sort: 20,
          status: 'published'
        },
        {
          title: '购票渠道差异',
          content: '不同下单渠道的查票入口不同，请以对应下单平台或小程序查询页为准。',
          sort: 30,
          status: 'published'
        },
        {
          title: '多张票与连座',
          content: '同手机号下如有多张票，将展示候选列表；连座与特殊安排以最终座位信息为准。',
          sort: 40,
          status: 'published'
        },
        {
          title: '转赠规则',
          content: '若平台支持转赠，请按官方通知规则处理，避免临近活动时重复变更。',
          sort: 50,
          status: 'published'
        }
      ]
    },
    {
      moduleKey: 'travel_stay',
      title: '交通住宿',
      sort: 30,
      status: 'published',
      items: [
        {
          title: '地铁建议',
          content: '建议优先选择地铁出行，预留安检与核验时间。',
          sort: 10,
          status: 'published'
        },
        {
          title: '机场与火车站',
          content: '请根据实际到达机场或火车站提前规划接驳时间，避免晚高峰影响。',
          sort: 20,
          status: 'published'
        },
        {
          title: '停车提醒',
          content: '会场周边停车位有限，建议优先公共交通或提前锁定停车方案。',
          sort: 30,
          status: 'published'
        },
        {
          title: '酒店参考',
          content: '可优先选择会场周边步行可达酒店，便于当天往返与物料携带。',
          sort: 40,
          status: 'published'
        }
      ]
    },
    {
      moduleKey: 'invoice_refund',
      title: '发票与退款',
      sort: 40,
      status: 'published',
      items: [
        {
          title: '退款规则',
          content: '退款以官方公布时间线为准，超过规则窗口或已核销订单通常不再支持退款。',
          sort: 10,
          status: 'published'
        },
        {
          title: '不可抗力说明',
          content: '如遇不可抗力，请以官方统一通知的改期、转场或退改安排为准。',
          sort: 20,
          status: 'published'
        },
        {
          title: '发票入口',
          content: '发票信息请按官方通知入口填写，避免重复提交。',
          sort: 30,
          status: 'published'
        },
        {
          title: '发票时间',
          content: '发票通常在活动结束后统一处理，请关注短信、订单页或官方通知。',
          sort: 40,
          status: 'published'
        }
      ]
    }
  ],
  serviceLinks: [
    {
      moduleKey: 'service_contact',
      title: '人工协助',
      content: '如遇座位、转赠、发票或现场核验问题，请联系年中大课小师妹或现场服务台。',
      sort: 10,
      status: 'published'
    }
  ]
};
```

`miniprogram/data/conference/welfare-content.js`

```js
module.exports = {
  title: '进化岛福利',
  items: [
    {
      welfareKey: 'materials',
      title: '会后资料',
      description: '课程 PPT 与整理资料将在会后统一开放，请先完成参会准备。',
      isOpen: false,
      claimed: false,
      sort: 10,
      status: 'published',
      pendingText: '即将开放',
      pendingToast: '会后资料将在课程结束后统一开放'
    },
    {
      welfareKey: 'wechat_service',
      title: '企微服务',
      description: '添加年中大课小师妹，获取座位、现场协助与后续通知。',
      isOpen: true,
      claimed: false,
      sort: 20,
      status: 'published',
      actionText: '联系小师妹',
      previewMessage: '请联系年中大课小师妹获取会务协助'
    },
    {
      welfareKey: 'trial_course',
      title: '试学入口',
      description: '可先查看试学说明，了解后续课程与进化岛服务内容。',
      isOpen: true,
      claimed: false,
      sort: 30,
      status: 'published',
      actionText: '查看说明',
      previewMessage: '试学入口将通过人工说明方式发放'
    },
    {
      welfareKey: 'follow_up',
      title: '后续承接',
      description: '会后如需继续了解课程、社群或合作安排，可联系人工承接。',
      isOpen: true,
      claimed: false,
      sort: 40,
      status: 'published',
      actionText: '联系小师妹',
      previewMessage: '请联系年中大课小师妹了解后续承接'
    }
  ]
};
```

`miniprogram/utils/local-admission.js`

```js
function normalizeText(input) {
  if (input === null || input === undefined) {
    return '';
  }
  return String(input).trim();
}

function normalizeAdmissionPhone(input) {
  const raw = normalizeText(input);
  if (!raw) {
    return '';
  }

  if (/^[+\-]?\d+(\.\d+)?e[+\-]?\d+$/i.test(raw)) {
    const numeric = Number(raw);
    if (Number.isFinite(numeric)) {
      const digits = Math.trunc(numeric).toString();
      if (/^1\d{10}$/.test(digits)) {
        return digits;
      }
    }
  }

  const digits = raw.replace(/[^\d]/g, '');
  if (/^86\d{11}$/.test(digits)) {
    return digits.slice(2);
  }
  if (/^1\d{10}$/.test(digits)) {
    return digits;
  }
  return '';
}

function normalizeAdmissionRecord(record = {}) {
  return {
    phone: normalizeAdmissionPhone(record.phone || record.mobile || record['手机号']),
    name: normalizeText(record.name || record['姓名']),
    ticketType: normalizeText(record.ticketType || record['票种']) || '入场资格',
    seatNo: normalizeText(record.seatNo || record['座位号']),
    remark: normalizeText(record.remark || record['备注']) || '请凭页面信息到现场核验',
    source: normalizeText(record.source) || 'ticket'
  };
}

function buildAdmissionLookupResult({ phone, records = [], fallback = {} }) {
  const normalizedPhone = normalizeAdmissionPhone(phone);
  const matches = (Array.isArray(records) ? records : [])
    .map(normalizeAdmissionRecord)
    .filter((item) => item.phone && item.phone === normalizedPhone)
    .map(({ phone: recordPhone, ...item }) => item);

  let matchResult = 'none';
  if (matches.length === 1) {
    matchResult = 'single';
  } else if (matches.length > 1) {
    matchResult = 'multiple';
  }

  return {
    phone: normalizedPhone,
    matchResult,
    matches,
    fallback: {
      type: fallback.type || 'contact',
      label: fallback.label || '如需人工协助',
      hint: fallback.hint || '请核对购票手机号，或联系年中大课小师妹处理'
    }
  };
}

module.exports = {
  normalizeAdmissionPhone,
  normalizeAdmissionRecord,
  buildAdmissionLookupResult
};
```

`scripts/build-midyear-admission-fixture.ps1`

```powershell
param(
  [Parameter(Mandatory = $true)]
  [string]$CsvPath,

  [string]$OutputPath = "miniprogram/data/private/conference/admission-private.js"
)

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$repoRoot = Split-Path -Parent $scriptDir
$targetPath = Join-Path $repoRoot $OutputPath
$targetDir = Split-Path -Parent $targetPath

New-Item -ItemType Directory -Path $targetDir -Force | Out-Null

$rows = Import-Csv -Path $CsvPath
$records = foreach ($row in $rows) {
  $name = [string]$row.'姓名'
  $phone = [string]$row.'手机号'
  $ticketType = [string]$row.'票种'
  $seatNo = [string]$row.'座位号'
  $remark = [string]$row.'备注'

  if ([string]::IsNullOrWhiteSpace($phone)) {
    continue
  }

  [pscustomobject]@{
    phone = $phone.Trim()
    name = $name.Trim()
    ticketType = if ([string]::IsNullOrWhiteSpace($ticketType)) { '入场资格' } else { $ticketType.Trim() }
    seatNo = $seatNo.Trim()
    remark = if ([string]::IsNullOrWhiteSpace($remark)) { '请凭页面信息到现场核验' } else { $remark.Trim() }
    source = 'ticket'
  }
}

$json = $records | ConvertTo-Json -Depth 5
$content = @"
module.exports = $json;
"@

Set-Content -Path $targetPath -Value $content -Encoding utf8
Write-Host "Private admission fixture written to $targetPath"
```

- [ ] **Step 4: Run the admission utility test to verify it passes**

Run: `node --test miniprogram/tests/local-admission.test.cjs`

Expected: PASS for all 3 tests, confirming scientific-notation cleanup, duplicate-match preservation, and stable empty fallback copy.

- [ ] **Step 5: Commit**

```bash
git add .gitignore miniprogram/data/conference/admission-demo.js miniprogram/data/conference/guide-content.js miniprogram/data/conference/welfare-content.js miniprogram/utils/local-admission.js miniprogram/tests/local-admission.test.cjs scripts/build-midyear-admission-fixture.ps1
git commit -m "feat: add local static conference fixtures"
```

### Task 2: Wire a Local Conference Provider into the Existing Miniprogram API

**Files:**
- Create: `miniprogram/utils/local-conference.js`
- Modify: `miniprogram/utils/conference.js`
- Create: `miniprogram/tests/conference-local.test.cjs`

- [ ] **Step 1: Write the failing local conference wiring test**

```js
const test = require('node:test');
const assert = require('node:assert/strict');

const conferencePath = require.resolve('../utils/conference');

function loadConferenceWithWx(wxValue) {
  delete require.cache[conferencePath];
  if (wxValue) {
    global.wx = wxValue;
  } else {
    delete global.wx;
  }
  return require('../utils/conference');
}

test('manual lookup uses local static data even when wx.cloud is unavailable', async (t) => {
  const conference = loadConferenceWithWx();

  t.after(() => {
    delete global.wx;
    delete require.cache[conferencePath];
  });

  const result = await conference.lookupAdmission({ manualPhone: '13800001234' });

  assert.equal(result.matchResult, 'single');
  assert.equal(result.matches[0].seatNo, '2排08座');
});

test('getAdmissionSnapshot returns local empty state with stable fallback', async (t) => {
  const conference = loadConferenceWithWx();

  t.after(() => {
    delete global.wx;
    delete require.cache[conferencePath];
  });

  const snapshot = await conference.getAdmissionSnapshot();

  assert.equal(snapshot.matchResult, 'none');
  assert.equal(snapshot.fallback.label, '如需人工协助');
});

test('guide and welfare data resolve from the local static source', async (t) => {
  const conference = loadConferenceWithWx();

  t.after(() => {
    delete global.wx;
    delete require.cache[conferencePath];
  });

  const [guide, welfare] = await Promise.all([
    conference.getGuideData(),
    conference.getWelfareData()
  ]);

  assert.equal(guide.title, '大会指南');
  assert.equal(guide.sections.length, 4);
  assert.equal(welfare.title, '进化岛福利');
  assert.equal(welfare.items.length, 4);
});

test('phoneCode lookup still falls back to cloud call when manual phone is absent', async (t) => {
  const conference = loadConferenceWithWx({
    cloud: {
      callFunction: async () => ({
        result: {
          code: 0,
          data: {
            phone: '13800009999',
            matchResult: 'single',
            matches: [
              {
                source: 'ticket',
                name: '云端用户',
                ticketType: '云端票',
                seatNo: 'A01',
                remark: '云端返回'
              }
            ],
            fallback: {
              type: 'contact',
              label: '如需人工协助',
              hint: '请联系现场服务台'
            }
          }
        }
      })
    }
  });

  t.after(() => {
    delete global.wx;
    delete require.cache[conferencePath];
  });

  const result = await conference.lookupAdmission({ phoneCode: 'mock-code' });

  assert.equal(result.matches[0].ticketType, '云端票');
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test miniprogram/tests/conference-local.test.cjs`

Expected: FAIL because `conference.js` still hard-depends on `wx.cloud.callFunction` for every action and there is no `local-conference` module yet.

- [ ] **Step 3: Implement the local provider and route existing miniprogram API calls through it**

`miniprogram/utils/local-conference.js`

```js
const {
  admissionFallback,
  admissionDemoRecords
} = require('../data/conference/admission-demo');
const guideContent = require('../data/conference/guide-content');
const welfareContent = require('../data/conference/welfare-content');
const {
  normalizeAdmissionPhone,
  buildAdmissionLookupResult
} = require('./local-admission');

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function loadPrivateAdmissionRecords() {
  try {
    const modulePath = require.resolve('../data/private/conference/admission-private');
    delete require.cache[modulePath];
    const privateRecords = require('../data/private/conference/admission-private');
    return Array.isArray(privateRecords) ? privateRecords : [];
  } catch (error) {
    return [];
  }
}

function getAdmissionRecords() {
  const privateRecords = loadPrivateAdmissionRecords();
  return privateRecords.length > 0 ? privateRecords : admissionDemoRecords;
}

async function getAdmissionSnapshot() {
  return buildAdmissionLookupResult({
    phone: '',
    records: [],
    fallback: admissionFallback
  });
}

async function lookupAdmission(payload = {}) {
  const phone = normalizeAdmissionPhone(payload.manualPhone);
  if (!phone) {
    throw new Error('请输入 11 位报名手机号');
  }

  return buildAdmissionLookupResult({
    phone,
    records: getAdmissionRecords(),
    fallback: admissionFallback
  });
}

async function getGuideData() {
  return clone(guideContent);
}

async function getWelfareData() {
  return clone(welfareContent);
}

async function claimWelfare(payload = {}) {
  const welfareKey = String(payload.welfareKey || '');
  const item = welfareContent.items.find(
    (current) => current && current.welfareKey === welfareKey && current.status !== 'draft'
  );

  if (!item) {
    throw new Error('福利信息不存在');
  }

  if (item.isOpen === false) {
    throw new Error(item.pendingToast || '该福利暂未开放');
  }

  return {
    welfareKey,
    claimStatus: 'preview',
    toastMessage: item.previewMessage || item.description
  };
}

module.exports = {
  getAdmissionSnapshot,
  lookupAdmission,
  getGuideData,
  getWelfareData,
  claimWelfare
};
```

`miniprogram/utils/conference.js`

```js
const localConference = require('./local-conference');

const DEFAULT_CONFERENCE_ERROR_MESSAGE = '大会服务暂不可用';

async function callConference(action, data = {}) {
  const app = typeof getApp === 'function' ? getApp() : null;
  const envId = app && app.globalData ? app.globalData.envId : '';
  let res;

  try {
    res = await wx.cloud.callFunction({
      name: 'conference',
      data: {
        action,
        ...data
      },
      config: envId ? { env: envId } : undefined
    });
  } catch (error) {
    throw new Error(DEFAULT_CONFERENCE_ERROR_MESSAGE);
  }

  const result = res && res.result;
  if (!result || typeof result !== 'object') {
    throw new Error(DEFAULT_CONFERENCE_ERROR_MESSAGE);
  }

  if (result.code === 0) {
    return result.data;
  }

  if (typeof result.code === 'number' && result.code > 0 && result.code < 500) {
    throw new Error(result.message || DEFAULT_CONFERENCE_ERROR_MESSAGE);
  }

  throw new Error(DEFAULT_CONFERENCE_ERROR_MESSAGE);
}

function hasManualPhone(payload = {}) {
  return Boolean(payload && typeof payload.manualPhone === 'string' && payload.manualPhone.trim());
}

function getAdmissionSnapshot() {
  return localConference.getAdmissionSnapshot();
}

function lookupAdmission(payload = {}) {
  if (hasManualPhone(payload)) {
    return localConference.lookupAdmission(payload);
  }
  return callConference('lookupAdmission', payload);
}

function getGuideData() {
  return localConference.getGuideData();
}

function getWelfareData() {
  return localConference.getWelfareData();
}

function claimWelfare(payload) {
  return localConference.claimWelfare(payload);
}

function getHomeData() {
  return callConference('getHomeData');
}

module.exports = {
  getAdmissionSnapshot,
  lookupAdmission,
  getGuideData,
  getWelfareData,
  claimWelfare,
  getHomeData
};
```

- [ ] **Step 4: Run the local provider wiring test to verify it passes**

Run: `node --test miniprogram/tests/conference-local.test.cjs`

Expected: PASS for manual admission lookup, snapshot empty state, static guide/welfare fetches, and cloud fallback for `phoneCode`.

- [ ] **Step 5: Commit**

```bash
git add miniprogram/utils/local-conference.js miniprogram/utils/conference.js miniprogram/tests/conference-local.test.cjs
git commit -m "feat: wire local static conference provider"
```

### Task 3: Render the PRD Guide as Grouped Event Details

**Files:**
- Modify: `miniprogram/utils/guide-view.js`
- Modify: `miniprogram/pages/guide/guide.wxml`
- Modify: `miniprogram/tests/guide-view.test.cjs`

- [ ] **Step 1: Write the failing grouped-guide regression test**

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  buildGuideViewModel
} = require('../utils/guide-view');
const guideContent = require('../data/conference/guide-content');

test('guide view model sorts published groups and nested items', () => {
  const model = buildGuideViewModel({
    sections: [
      {
        moduleKey: 'traffic',
        title: '交通住宿',
        sort: 30,
        status: 'published',
        items: [
          { title: '停车提醒', sort: 20, status: 'published' },
          { title: '地铁建议', sort: 10, status: 'published' },
          { title: '草稿项', sort: 30, status: 'draft' }
        ]
      },
      {
        moduleKey: 'conference',
        title: '大会信息',
        sort: 10,
        status: 'published',
        items: [
          { title: '地点', sort: 20, status: 'published' },
          { title: '时间', sort: 10, status: 'published' }
        ]
      },
      {
        moduleKey: 'draft_group',
        title: '草稿分组',
        sort: 20,
        status: 'draft',
        items: []
      }
    ]
  });

  assert.deepEqual(model.sections.map((item) => item.title), ['大会信息', '交通住宿']);
  assert.deepEqual(model.sections[0].items.map((item) => item.title), ['时间', '地点']);
  assert.deepEqual(model.sections[1].items.map((item) => item.title), ['地铁建议', '停车提醒']);
});

test('guide content ships the four required detail groups', () => {
  assert.deepEqual(
    guideContent.sections.map((item) => item.title),
    ['大会信息', '入场说明', '交通住宿', '发票与退款']
  );
});

test('guide template renders grouped sections instead of flattening everything under one block', () => {
  const template = fs.readFileSync(
    path.join(__dirname, '../pages/guide/guide.wxml'),
    'utf8'
  );

  assert.ok(template.includes('最新公告'));
  assert.ok(template.includes('现场服务'));
  assert.ok(template.includes('wx:for="{{viewModel.sections}}"'));
  assert.ok(template.includes('wx:for="{{section.items}}"'));
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test miniprogram/tests/guide-view.test.cjs`

Expected: FAIL because `guide-view.js` does not sort nested items and `guide.wxml` still renders all sections under a single hard-coded `大会信息` card.

- [ ] **Step 3: Update the view-model and template for grouped guide rendering**

`miniprogram/utils/guide-view.js`

```js
function sortPublishedList(list = []) {
  return list
    .filter((item) => item && item.status !== 'draft')
    .slice()
    .sort((left, right) => Number(left.sort || 0) - Number(right.sort || 0));
}

function normalizeSection(section = {}) {
  return {
    ...section,
    items: sortPublishedList(section.items || [])
  };
}

function buildGuideViewModel(payload = {}) {
  return {
    title: payload.title || '大会指南',
    sections: sortPublishedList(payload.sections || []).map(normalizeSection),
    announcements: sortPublishedList(payload.announcements || []),
    serviceLinks: sortPublishedList(payload.serviceLinks || [])
  };
}

module.exports = {
  buildGuideViewModel
};
```

`miniprogram/pages/guide/guide.wxml`

```xml
<view class="guide-page">
  <view class="hero-card">
    <text class="guide-title">{{viewModel.title}}</text>
    <text class="guide-content">日程、会场、交通、签到与现场服务</text>
  </view>

  <text wx:if="{{errorMessage}}" class="error-text">{{errorMessage}}</text>

  <view wx:if="{{viewModel.announcements.length}}" class="card">
    <text class="section-title">最新公告</text>
    <view
      wx:for="{{viewModel.announcements}}"
      wx:key="moduleKey"
      wx:for-item="announcement"
      class="announcement-item"
    >
      <text class="announcement-title">{{announcement.title}}</text>
      <text wx:if="{{announcement.content}}" class="announcement-content">{{announcement.content}}</text>
    </view>
  </view>

  <view
    wx:for="{{viewModel.sections}}"
    wx:key="moduleKey"
    wx:for-item="section"
    class="card"
  >
    <text class="section-title">{{section.title}}</text>
    <view
      wx:for="{{section.items}}"
      wx:key="title"
      wx:for-item="entry"
      class="guide-item"
    >
      <text class="announcement-title">{{entry.title}}</text>
      <text wx:if="{{entry.content}}" class="guide-content">{{entry.content}}</text>
    </view>
  </view>

  <view wx:if="{{viewModel.serviceLinks.length}}" class="card">
    <text class="section-title">现场服务</text>
    <view
      wx:for="{{viewModel.serviceLinks}}"
      wx:key="moduleKey"
      wx:for-item="service"
      class="guide-item"
    >
      <text class="announcement-title">{{service.title}}</text>
      <text wx:if="{{service.content}}" class="guide-content">{{service.content}}</text>
    </view>
  </view>
</view>
```

- [ ] **Step 4: Run the grouped-guide regression test to verify it passes**

Run: `node --test miniprogram/tests/guide-view.test.cjs`

Expected: PASS for nested sort behavior, four required PRD guide groups, and grouped template rendering.

- [ ] **Step 5: Commit**

```bash
git add miniprogram/utils/guide-view.js miniprogram/pages/guide/guide.wxml miniprogram/tests/guide-view.test.cjs
git commit -m "feat: render grouped midyear guide content"
```

### Task 4: Turn Welfare into a Static Preview Page with Real CTA Copy

**Files:**
- Modify: `miniprogram/utils/welfare-view.js`
- Modify: `miniprogram/pages/welfare/welfare.js`
- Modify: `miniprogram/tests/welfare-view.test.cjs`
- Modify: `miniprogram/tests/welfare-page.test.cjs`

- [ ] **Step 1: Write the failing welfare CTA and preview-action tests**

```js
const test = require('node:test');
const assert = require('node:assert/strict');

const { buildWelfareViewModel } = require('../utils/welfare-view');

test('open welfare card respects the configured CTA copy', () => {
  const model = buildWelfareViewModel({
    items: [
      {
        welfareKey: 'wechat_service',
        title: '企微服务',
        isOpen: true,
        claimed: false,
        actionText: '联系小师妹'
      }
    ]
  });

  assert.equal(model.items[0].buttonState, 'claim');
  assert.equal(model.items[0].buttonText, '联系小师妹');
  assert.equal(model.items[0].buttonDisabled, false);
});

test('closed welfare card keeps its custom pending text', () => {
  const model = buildWelfareViewModel({
    items: [
      {
        welfareKey: 'materials',
        title: '会后资料',
        isOpen: false,
        claimed: false,
        pendingText: '即将开放'
      }
    ]
  });

  assert.equal(model.items[0].buttonState, 'pending');
  assert.equal(model.items[0].buttonText, '即将开放');
});
```

```js
const test = require('node:test');
const assert = require('node:assert/strict');

const conferencePath = require.resolve('../utils/conference');
const welfarePagePath = require.resolve('../pages/welfare/welfare');

function createPageInstance(overrides = {}) {
  let pageOptions;

  delete require.cache[conferencePath];
  delete require.cache[welfarePagePath];

  require.cache[conferencePath] = {
    id: conferencePath,
    filename: conferencePath,
    loaded: true,
    exports: {
      getWelfareData: overrides.getWelfareData || (async () => ({ title: '进化岛福利', items: [] })),
      claimWelfare: overrides.claimWelfare || (async () => ({}))
    }
  };

  global.Page = (options) => {
    pageOptions = options;
  };

  require('../pages/welfare/welfare');

  delete global.Page;
  delete require.cache[conferencePath];
  delete require.cache[welfarePagePath];

  const page = {
    data: JSON.parse(JSON.stringify(pageOptions.data)),
    setData(patch) {
      Object.assign(this.data, patch);
    }
  };

  for (const [key, value] of Object.entries(pageOptions)) {
    if (key !== 'data') {
      page[key] = value;
    }
  }

  return page;
}

test('preview welfare action shows toast and keeps the card actionable', async () => {
  let toastArgs;
  let refreshCalls = 0;

  global.wx = {
    showToast(args) {
      toastArgs = args;
    }
  };

  const page = createPageInstance({
    getWelfareData: async () => {
      refreshCalls += 1;
      return {
        title: '进化岛福利',
        items: [
          {
            welfareKey: 'trial_course',
            title: '试学入口',
            isOpen: true,
            claimed: false,
            actionText: '查看说明'
          }
        ]
      };
    },
    claimWelfare: async ({ welfareKey }) => {
      assert.equal(welfareKey, 'trial_course');
      return {
        welfareKey,
        claimStatus: 'preview',
        toastMessage: '试学入口将通过人工说明方式发放'
      };
    }
  });

  await page.refresh();

  await page.onTapClaim({
    currentTarget: {
      dataset: {
        key: 'trial_course'
      }
    }
  });

  assert.equal(refreshCalls, 1);
  assert.equal(toastArgs.title, '试学入口将通过人工说明方式发放');
  assert.equal(page.data.viewModel.items[0].buttonText, '查看说明');
  assert.equal(page.data.viewModel.items[0].isClaiming, false);

  delete global.wx;
});
```

- [ ] **Step 2: Run the welfare tests to verify they fail**

Run: `node --test miniprogram/tests/welfare-view.test.cjs miniprogram/tests/welfare-page.test.cjs`

Expected: FAIL because open cards still hard-code `立即领取` and `welfare.js` refreshes after every claim instead of handling preview/toast responses.

- [ ] **Step 3: Implement custom CTA copy and preview-action behavior**

`miniprogram/utils/welfare-view.js`

```js
function buildWelfareViewModel(payload = {}) {
  const items = Array.isArray(payload.items)
    ? payload.items.filter((item) => item && item.status !== 'draft')
    : [];

  return {
    title: payload.title || '进化岛福利',
    items: items
      .sort((left, right) => {
        const leftSort = Number(left && left.sort) || 0;
        const rightSort = Number(right && right.sort) || 0;
        return leftSort - rightSort;
      })
      .map((item) => {
        const safeItem = item && typeof item === 'object' ? item : {};
        const claimed = Boolean(safeItem.claimed);
        const isOpen = safeItem.isOpen !== false;
        const buttonState = claimed ? 'claimed' : isOpen === false ? 'pending' : 'claim';
        const claimedText = safeItem.claimedText || '已领取';
        const pendingText = safeItem.pendingText || '即将开放';
        const actionText = safeItem.actionText || '立即领取';

        return {
          ...safeItem,
          buttonState,
          buttonDisabled: buttonState !== 'claim',
          buttonText: buttonState === 'claimed'
            ? claimedText
            : buttonState === 'pending'
              ? pendingText
              : actionText
        };
      })
  };
}

module.exports = {
  buildWelfareViewModel
};
```

`miniprogram/pages/welfare/welfare.js`

```js
const {
  getWelfareData,
  claimWelfare
} = require('../../utils/conference');
const {
  buildWelfareViewModel
} = require('../../utils/welfare-view');

function withClaimingState(viewModel, claimingKeyMap = {}) {
  const sourceItems = Array.isArray(viewModel && viewModel.items) ? viewModel.items : [];

  return {
    ...(viewModel || {}),
    items: sourceItems.map((item) => ({
      ...item,
      isClaiming: Boolean(item && item.welfareKey && claimingKeyMap[item.welfareKey])
    }))
  };
}

function showToast(message) {
  if (typeof wx !== 'undefined' && wx && typeof wx.showToast === 'function' && message) {
    wx.showToast({
      title: message,
      icon: 'none'
    });
  }
}

Page({
  data: {
    loading: true,
    errorMessage: '',
    claimingKeyMap: {},
    viewModel: {
      title: '进化岛福利',
      items: []
    }
  },

  onLoad() {
    this.refresh();
  },

  async refresh() {
    this.setData({
      loading: true
    });

    try {
      const data = await getWelfareData();
      this.setData({
        loading: false,
        errorMessage: '',
        viewModel: withClaimingState(
          buildWelfareViewModel(data),
          this.data.claimingKeyMap
        )
      });
    } catch (error) {
      this.setData({
        loading: false,
        errorMessage: (error && error.message) || '领取页加载失败'
      });
    }
  },

  async onTapClaim(event) {
    const welfareKey = event && event.currentTarget && event.currentTarget.dataset
      ? event.currentTarget.dataset.key
      : '';
    const claimingKeyMap = {
      ...(this.data.claimingKeyMap || {})
    };
    const currentItem = Array.isArray(this.data.viewModel && this.data.viewModel.items)
      ? this.data.viewModel.items.find((item) => item && item.welfareKey === welfareKey)
      : null;

    if (!welfareKey || claimingKeyMap[welfareKey] || (currentItem && currentItem.buttonDisabled)) {
      return;
    }

    claimingKeyMap[welfareKey] = true;
    this.setData({
      claimingKeyMap,
      viewModel: withClaimingState(this.data.viewModel, claimingKeyMap)
    });

    try {
      const result = await claimWelfare({ welfareKey });

      if (result && result.claimStatus === 'claimed') {
        await this.refresh();
      } else {
        showToast(result && result.toastMessage ? result.toastMessage : '');
      }
    } catch (error) {
      showToast((error && error.message) || '领取失败');
    } finally {
      const nextClaimingKeyMap = {
        ...(this.data.claimingKeyMap || {})
      };

      delete nextClaimingKeyMap[welfareKey];
      this.setData({
        claimingKeyMap: nextClaimingKeyMap,
        viewModel: withClaimingState(this.data.viewModel, nextClaimingKeyMap)
      });
    }
  }
});
```

- [ ] **Step 4: Run the welfare tests to verify they pass**

Run: `node --test miniprogram/tests/welfare-view.test.cjs miniprogram/tests/welfare-page.test.cjs`

Expected: PASS for custom CTA text, pending text preservation, preview-action toast behavior, and claiming-state reset.

- [ ] **Step 5: Commit**

```bash
git add miniprogram/utils/welfare-view.js miniprogram/pages/welfare/welfare.js miniprogram/tests/welfare-view.test.cjs miniprogram/tests/welfare-page.test.cjs
git commit -m "feat: add static welfare preview behavior"
```

### Task 5: Verify the Full Local Static Flow and Generate the Real Private Admission Fixture

**Files:**
- Test: `miniprogram/tests/local-admission.test.cjs`
- Test: `miniprogram/tests/conference-local.test.cjs`
- Test: `miniprogram/tests/guide-view.test.cjs`
- Test: `miniprogram/tests/welfare-view.test.cjs`
- Test: `miniprogram/tests/welfare-page.test.cjs`
- Test: `miniprogram/tests/midyear-hub-view.test.cjs`
- Test: `miniprogram/tests/midyear-hub-page.test.cjs`
- Test: `miniprogram/tests/timeline-midyear-entry.test.cjs`

- [ ] **Step 1: Run the focused regression suite**

Run:

```bash
node --test miniprogram/tests/local-admission.test.cjs miniprogram/tests/conference-local.test.cjs miniprogram/tests/guide-view.test.cjs miniprogram/tests/welfare-view.test.cjs miniprogram/tests/welfare-page.test.cjs miniprogram/tests/midyear-hub-view.test.cjs miniprogram/tests/midyear-hub-page.test.cjs miniprogram/tests/timeline-midyear-entry.test.cjs
```

Expected: PASS for all targeted local-static and existing entry-flow regressions.

- [ ] **Step 2: Run syntax checks on the changed miniprogram JavaScript files**

Run:

```bash
node --check miniprogram/utils/local-admission.js
node --check miniprogram/utils/local-conference.js
node --check miniprogram/utils/conference.js
node --check miniprogram/pages/welfare/welfare.js
```

Expected: No syntax errors from any `node --check` command.

- [ ] **Step 3: Generate the ignored private fixture from the user-provided CSV**

Run:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/build-midyear-admission-fixture.ps1 -CsvPath "C:\Users\ciheb\Desktop\runmi_work\商务\小程序年中大课\2026进化的力量·年中大课座位及门票销售记录_对外-报名观众信息查询-持续更新中.csv"
```

Expected: `Private admission fixture written to C:\Users\ciheb\.config\superpowers\worktrees\小程序开发\liurun-midyear-course-upgrade\miniprogram\data\private\conference\admission-private.js`

- [ ] **Step 4: Smoke-test in WeChat DevTools against the worktree project**

Run / verify manually:

1. Open `C:\Users\ciheb\.config\superpowers\worktrees\小程序开发\liurun-midyear-course-upgrade` in WeChat DevTools.
2. Compile once and confirm the homepage is still the timeline / 朋友圈 page.
3. Tap the `刘润年中大课` entry card and confirm `midyear-hub` still routes to `我的入场` / `大会指南` / `进化岛福利`.
4. In `我的入场`, manually input one known phone from the generated private fixture and confirm:
   - one phone returns one card,
   - one phone with duplicate records returns a candidate list,
   - a missing phone returns the人工协助 fallback.
5. In `大会指南`, confirm the page shows:
   - `最新公告`,
   - `大会信息`,
   - `入场说明`,
   - `交通住宿`,
   - `发票与退款`,
   - `现场服务`.
6. In `进化岛福利`, confirm four cards render with the expected CTA copy:
   - `会后资料` -> `即将开放`
   - `企微服务` -> `联系小师妹`
   - `试学入口` -> `查看说明`
   - `后续承接` -> `联系小师妹`

Expected: All four screens compile cleanly and match the approved PRD/static-content design without modifying the timeline feed itself.

- [ ] **Step 5: Commit the integrated local-static upgrade**

```bash
git add .gitignore miniprogram/data/conference/admission-demo.js miniprogram/data/conference/guide-content.js miniprogram/data/conference/welfare-content.js miniprogram/utils/local-admission.js miniprogram/utils/local-conference.js miniprogram/utils/conference.js miniprogram/utils/guide-view.js miniprogram/utils/welfare-view.js miniprogram/pages/guide/guide.wxml miniprogram/pages/welfare/welfare.js miniprogram/tests/local-admission.test.cjs miniprogram/tests/conference-local.test.cjs miniprogram/tests/guide-view.test.cjs miniprogram/tests/welfare-view.test.cjs miniprogram/tests/welfare-page.test.cjs scripts/build-midyear-admission-fixture.ps1
git commit -m "feat: add local static content for midyear course"
```
