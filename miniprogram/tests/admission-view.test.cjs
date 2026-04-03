const test = require('node:test');
const assert = require('node:assert/strict');

const {
  buildAdmissionViewModel
} = require('../utils/admission-view');

test('single match becomes a primary admission card', () => {
  const model = buildAdmissionViewModel({
    phone: '13812348000',
    matchResult: 'single',
    matches: [
      {
        source: 'ticket',
        ticketType: 'VIP',
        name: '刘润',
        seatNo: 'A01',
        remark: '凭页面核验入场'
      }
    ]
  });

  assert.equal(model.state, 'single');
  assert.equal(model.primaryCard.title, 'VIP');
  assert.equal(model.phoneLabel, '138****8000');
});

test('multiple matches become a selectable list', () => {
  const model = buildAdmissionViewModel({
    phone: '13812348000',
    matchResult: 'multiple',
    matches: [
      {
        source: 'ticket',
        ticketType: 'VIP',
        name: '刘润',
        seatNo: 'A01'
      },
      {
        source: 'whitelist',
        ticketType: '嘉宾',
        name: '刘润',
        seatNo: 'B02'
      }
    ]
  });

  assert.equal(model.state, 'multiple');
  assert.equal(model.cards.length, 2);
});

test('empty result exposes fallback hint', () => {
  const model = buildAdmissionViewModel({
    phone: '13812348000',
    matchResult: 'none',
    matches: [],
    fallback: {
      label: '联系会务组',
      hint: '请联系现场服务台'
    }
  });

  assert.equal(model.state, 'empty');
  assert.equal(model.fallback.label, '联系会务组');
});

test('conference runtime errors on cloud lookup are masked with a stable message', async (t) => {
  global.getApp = () => ({
    globalData: {
      envId: 'test-env'
    }
  });
  global.wx = {
    cloud: {
      callFunction: async () => {
        throw new Error('sdk exploded');
      }
    }
  };

  delete require.cache[require.resolve('../utils/conference')];

  t.after(() => {
    delete global.getApp;
    delete global.wx;
    delete require.cache[require.resolve('../utils/conference')];
  });

  const { lookupAdmission } = require('../utils/conference');

  await assert.rejects(
    () => lookupAdmission({ phoneCode: 'mock-code' }),
    { message: '大会服务暂不可用' }
  );
});

test('conference 500 responses on cloud lookup are masked with a stable message', async (t) => {
  global.getApp = () => ({
    globalData: {
      envId: 'test-env'
    }
  });
  global.wx = {
    cloud: {
      callFunction: async () => ({
        result: {
          code: 500,
          message: 'guide query failed'
        }
      })
    }
  };

  delete require.cache[require.resolve('../utils/conference')];

  t.after(() => {
    delete global.getApp;
    delete global.wx;
    delete require.cache[require.resolve('../utils/conference')];
  });

  const { lookupAdmission } = require('../utils/conference');

  await assert.rejects(
    () => lookupAdmission({ phoneCode: 'mock-code' }),
    { message: '大会服务暂不可用' }
  );
});
