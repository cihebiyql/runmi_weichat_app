const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');

const conferenceModulePath = '../utils/conference';
const localConferenceModulePath = '../utils/local-conference';
const privateAdmissionModulePath = '../data/private/conference/admission-private';

const DEMO_SINGLE_RECORD = {
  phone: '13800001234',
  seatNo: '2排08座'
};

const LABELS = {
  fallbackLabel: '\u5982\u9700\u4eba\u5de5\u534f\u52a9',
  guideTitle: '\u5927\u4f1a\u6307\u5357',
  guideSubtitle: '以下内容按 FAQ 原文顺序展示',
  guideFirstText: '2026年中大课常见问答FAQ',
  guideLastText: '如有任何其他问题，还请联系专属服务“年中大课·小师妹”：',
  guideImage2: '/assets/faq/faq-image-2.png',
  guideImageCount: 7,
  guidePreviewImageCount: 5,
  guidePreviewImages: [
    '/assets/faq/faq-image-1.png',
    '/assets/faq/faq-image-2.png',
    '/assets/faq/faq-image-3.png',
    '/assets/faq/faq-image-4.png',
    '/assets/faq/faq-image-5.png'
  ],
  welfareTitle: '\u8fdb\u5316\u5c9b\u798f\u5229',
  welfareFirstTitle: '\u4f1a\u540e\u8d44\u6599',
  invalidPhoneMessage: '\u8bf7\u8f93\u5165 11 \u4f4d\u62a5\u540d\u624b\u673a\u53f7',
  missingWelfareMessage: '\u798f\u5229\u4fe1\u606f\u4e0d\u5b58\u5728',
  pendingWelfareMessage: '\u5373\u5c06\u5f00\u653e',
  previewToastMessage: '\u8054\u7cfb\u5c0f\u5e08\u59b9',
  phoneCodeManualLookupMessage: '\u5f53\u524d\u4e3a\u672c\u5730\u6f14\u793a\u73af\u5883\uff0c\u8bf7\u6539\u7528\u624b\u52a8\u8f93\u5165\u62a5\u540d\u624b\u673a\u53f7\u67e5\u8be2'
};

function clearConferenceModules() {
  delete require.cache[require.resolve(conferenceModulePath)];

  try {
    delete require.cache[require.resolve(localConferenceModulePath)];
  } catch (error) {
    if (!error || error.code !== 'MODULE_NOT_FOUND') {
      throw error;
    }
  }

  try {
    delete require.cache[require.resolve(privateAdmissionModulePath)];
  } catch (error) {
    if (!error || error.code !== 'MODULE_NOT_FOUND') {
      throw error;
    }
  }
}

function loadConference(t, globals = {}) {
  clearConferenceModules();

  if (Object.prototype.hasOwnProperty.call(globals, 'wx')) {
    global.wx = globals.wx;
  } else {
    delete global.wx;
  }

  if (Object.prototype.hasOwnProperty.call(globals, 'getApp')) {
    global.getApp = globals.getApp;
  } else {
    delete global.getApp;
  }

  t.after(() => {
    delete global.wx;
    delete global.getApp;
    clearConferenceModules();
  });

  return require(conferenceModulePath);
}

function mockMissingPrivateFixture(t) {
  const originalLoad = Module._load;

  Module._load = function mockPrivateFixtureAsMissing(request, parent, isMain) {
    if (request === privateAdmissionModulePath) {
      const error = new Error('module is not defined in current runtime');
      error.type = 'missing-module';
      throw error;
    }

    return originalLoad.call(this, request, parent, isMain);
  };

  t.after(() => {
    Module._load = originalLoad;
    clearConferenceModules();
  });
}

test('local conference provider loads without untracked admission fixtures or node fs/path modules', async (t) => {
  clearConferenceModules();
  mockMissingPrivateFixture(t);

  const originalLoad = Module._load;

  Module._load = function mockNodeBuiltinLoad(request, parent, isMain) {
    if (
      request === 'node:fs'
      || request === 'node:path'
    ) {
      throw new Error(`unexpected builtin load: ${request}`);
    }

    return originalLoad.call(this, request, parent, isMain);
  };

  t.after(() => {
    Module._load = originalLoad;
    clearConferenceModules();
  });

  const localConference = require(localConferenceModulePath);
  const result = await localConference.lookupAdmission({ manualPhone: DEMO_SINGLE_RECORD.phone });

  assert.equal(result.matchResult, 'single');
  assert.equal(result.matches[0].seatNo, DEMO_SINGLE_RECORD.seatNo);
});

test('lookupAdmission falls back to demo records when the optional private fixture is missing with a non-Node error shape', async (t) => {
  clearConferenceModules();
  mockMissingPrivateFixture(t);

  const localConference = require(localConferenceModulePath);
  const result = await localConference.lookupAdmission({ manualPhone: DEMO_SINGLE_RECORD.phone });

  assert.equal(result.matchResult, 'single');
  assert.equal(result.matches[0].seatNo, DEMO_SINGLE_RECORD.seatNo);
});

test('lookupAdmission uses local static records for manual phone lookup when wx.cloud is unavailable', async (t) => {
  mockMissingPrivateFixture(t);

  const { lookupAdmission } = loadConference(t);
  const result = await lookupAdmission({ manualPhone: DEMO_SINGLE_RECORD.phone });

  assert.equal(result.matchResult, 'single');
  assert.equal(result.matches[0].seatNo, DEMO_SINGLE_RECORD.seatNo);
});

test('lookupAdmission keeps manual phone lookups on the cloud path outside devtools when wx.cloud is available', async (t) => {
  const callLog = [];
  const { lookupAdmission } = loadConference(t, {
    getApp: () => ({
      globalData: {
        envId: 'test-env'
      }
    }),
    wx: {
      getDeviceInfo: () => ({
        platform: 'ios'
      }),
      cloud: {
        callFunction: async (payload) => {
          callLog.push(payload);
          return {
            result: {
              code: 0,
              data: {
                matchResult: 'single',
                matches: [
                  {
                    seatNo: '云函数返回'
                  }
                ]
              }
            }
          };
        }
      }
    }
  });

  const result = await lookupAdmission({ manualPhone: DEMO_SINGLE_RECORD.phone });

  assert.deepEqual(result, {
    matchResult: 'single',
    matches: [
      {
        seatNo: '云函数返回'
      }
    ]
  });
  assert.equal(callLog.length, 1);
  assert.equal(callLog[0].data.action, 'lookupAdmission');
  assert.equal(callLog[0].data.manualPhone, DEMO_SINGLE_RECORD.phone);
});

test('getAdmissionSnapshot returns the local empty-state payload', async (t) => {
  const { getAdmissionSnapshot } = loadConference(t);
  const result = await getAdmissionSnapshot();

  assert.equal(result.matchResult, 'none');
  assert.equal(result.fallback.label, LABELS.fallbackLabel);
});

test('getGuideData and getWelfareData return local static content', async (t) => {
  const { getGuideData, getWelfareData } = loadConference(t);
  const guide = await getGuideData();
  const welfare = await getWelfareData();

  assert.equal(guide.title, LABELS.guideTitle);
  assert.equal(guide.subtitle, LABELS.guideSubtitle);
  assert.equal(guide.mapCard.cardType, 'map');
  assert.equal(guide.mapCard.venueName, '上海影城·杜比剧场');
  assert.ok(guide.faqCards.length > 5);
  assert.equal(Array.isArray(guide.blocks), true);
  assert.equal(guide.blocks.length, 65);
  assert.equal(guide.blocks.filter((block) => block.type === 'image').length, LABELS.guideImageCount);
  assert.deepEqual(guide.previewImages, LABELS.guidePreviewImages);
  assert.equal(guide.blocks[0].type, 'text');
  assert.equal(guide.blocks[0].text, LABELS.guideFirstText);
  assert.equal(guide.blocks[12].type, 'image');
  assert.equal(guide.blocks[12].previewSrc, '/assets/faq/faq-image-1.png');
  assert.equal(guide.blocks[18].previewSrc, LABELS.guideImage2);
  assert.equal(guide.blocks[29].previewSrc, LABELS.guideImage2);
  assert.equal(guide.blocks[64].previewSrc, LABELS.guideImage2);
  assert.equal(guide.blocks[63].text, LABELS.guideLastText);
  assert.equal(guide.venueMap.venueName, '上海影城·杜比剧场');
  assert.equal(welfare.title, LABELS.welfareTitle);
  assert.equal(welfare.items.length, 4);
});

test('guide FAQ preview images point to committed local assets', () => {
  const assetPaths = LABELS.guidePreviewImages.map((previewImage) =>
    path.join(__dirname, '..', previewImage.replace(/^\//, ''))
  );

  assetPaths.forEach((assetPath) => {
    assert.equal(fs.existsSync(assetPath), true, assetPath);
  });
});

test('local static content is returned as a deep copy', async (t) => {
  const { getGuideData, getWelfareData } = loadConference(t);
  const firstGuide = await getGuideData();
  const firstWelfare = await getWelfareData();

  firstGuide.blocks[0].text = 'changed';
  firstGuide.faqCards[0].title = 'changed';
  firstWelfare.items[0].title = 'changed';

  const secondGuide = await getGuideData();
  const secondWelfare = await getWelfareData();

  assert.equal(secondGuide.blocks[0].text, LABELS.guideFirstText);
  assert.notEqual(secondGuide.faqCards[0].title, 'changed');
  assert.equal(secondWelfare.items[0].title, LABELS.welfareFirstTitle);
});

test('getGuideData prefers cloud data when the response contains guide cards', async (t) => {
  const callLog = [];
  const { getGuideData } = loadConference(t, {
    getApp: () => ({
      globalData: {
        envId: 'test-env'
      }
    }),
    wx: {
      getDeviceInfo: () => ({
        platform: 'ios'
      }),
      cloud: {
        callFunction: async (payload) => {
          callLog.push(payload);
          return {
            result: {
              code: 0,
              data: {
                title: 'Cloud Guide',
                subtitle: 'Cloud subtitle',
                cards: [
                  {
                    cardKey: 'faq-a',
                    cardType: 'faq',
                    title: 'Cloud FAQ',
                    content: 'Cloud answer',
                    sort: 10,
                    status: 'published'
                  }
                ]
              }
            }
          };
        }
      }
    }
  });

  const guide = await getGuideData();

  assert.equal(callLog.length, 1);
  assert.equal(callLog[0].data.action, 'getGuideData');
  assert.equal(guide.title, 'Cloud Guide');
  assert.equal(guide.faqCards.length, 1);
  assert.equal(guide.faqCards[0].title, 'Cloud FAQ');
  assert.ok(guide.blocks.length > 0);
});

test('getGuideData falls back to local content when cloud guide data is missing or invalid', async (t) => {
  const cloudResponses = [
    {
      result: {
        code: 0,
        data: {
          title: 'Empty remote payload'
        }
      }
    },
    {
      result: {
        code: 0,
        data: {
          title: 'Invalid remote payload',
          cards: [null]
        }
      }
    },
    {
      result: {
        code: 0,
        data: {
          title: 'Draft-only remote payload',
          cards: [
            {
              cardKey: 'draft-card',
              cardType: 'faq',
              title: 'Draft card',
              content: 'draft',
              status: 'draft'
            }
          ]
        }
      }
    }
  ];
  const { getGuideData } = loadConference(t, {
    getApp: () => ({
      globalData: {
        envId: 'test-env'
      }
    }),
    wx: {
      getDeviceInfo: () => ({
        platform: 'ios'
      }),
      cloud: {
        callFunction: async () => {
          if (cloudResponses.length > 0) {
            return cloudResponses.shift();
          }
          throw new Error('network down');
        }
      }
    }
  });

  const firstGuide = await getGuideData();
  const secondGuide = await getGuideData();
  const thirdGuide = await getGuideData();
  const fourthGuide = await getGuideData();

  assert.equal(firstGuide.blocks[0].text, LABELS.guideFirstText);
  assert.equal(secondGuide.blocks[0].text, LABELS.guideFirstText);
  assert.equal(thirdGuide.blocks[0].text, LABELS.guideFirstText);
  assert.equal(fourthGuide.blocks[0].text, LABELS.guideFirstText);
  assert.ok(firstGuide.faqCards.length > 5);
  assert.ok(secondGuide.faqCards.length > 5);
  assert.ok(thirdGuide.faqCards.length > 5);
  assert.ok(fourthGuide.faqCards.length > 5);
});

test('lookupAdmission returns manual-entry guidance for phoneCode lookups in devtools local mode', async (t) => {
  const callLog = [];
  const { lookupAdmission } = loadConference(t, {
    wx: {
      getDeviceInfo: () => ({
        platform: 'devtools'
      }),
      cloud: {
        callFunction: async (payload) => {
          callLog.push(payload);
          return {
            result: {
              code: 0,
              data: {
                matchResult: 'single',
                matches: []
              }
            }
          };
        }
      }
    }
  });

  await assert.rejects(
    () => lookupAdmission({ phoneCode: 'mock-code' }),
    { message: LABELS.phoneCodeManualLookupMessage }
  );

  assert.equal(callLog.length, 0);
});

test('lookupAdmission returns manual-entry guidance when cloud capabilities are unavailable', async (t) => {
  const { lookupAdmission } = loadConference(t);

  await assert.rejects(
    () => lookupAdmission({ phoneCode: 'mock-code' }),
    { message: LABELS.phoneCodeManualLookupMessage }
  );
});

test('lookupAdmission keeps the cloud function path for phoneCode lookups outside devtools local mode', async (t) => {
  const cloudPayload = {
    matchResult: 'single',
    matches: [
      {
        seatNo: '\u4e91\u51fd\u6570\u8fd4\u56de'
      }
    ]
  };
  const callLog = [];
  const { lookupAdmission } = loadConference(t, {
    getApp: () => ({
      globalData: {
        envId: 'test-env'
      }
    }),
    wx: {
      getDeviceInfo: () => ({
        platform: 'ios'
      }),
      cloud: {
        callFunction: async (payload) => {
          callLog.push(payload);
          return {
            result: {
              code: 0,
              data: cloudPayload
            }
          };
        }
      }
    }
  });

  const result = await lookupAdmission({ phoneCode: 'mock-code' });

  assert.deepEqual(result, cloudPayload);
  assert.equal(callLog.length, 1);
  assert.equal(callLog[0].data.action, 'lookupAdmission');
  assert.equal(callLog[0].data.phoneCode, 'mock-code');
});

test('lookupAdmission validates manual phone numbers locally', async (t) => {
  const { lookupAdmission } = loadConference(t);

  await assert.rejects(
    () => lookupAdmission({ manualPhone: '12345' }),
    { message: LABELS.invalidPhoneMessage }
  );
});

test('claimWelfare throws when the welfare item does not exist', async (t) => {
  const { claimWelfare } = loadConference(t);

  await assert.rejects(
    () => claimWelfare({ welfareKey: 'missing-item' }),
    { message: LABELS.missingWelfareMessage }
  );
});

test('claimWelfare returns the pending message for closed welfare items', async (t) => {
  const { claimWelfare } = loadConference(t);

  await assert.rejects(
    () => claimWelfare({ welfareKey: 'post-materials' }),
    { message: LABELS.pendingWelfareMessage }
  );
});

test('claimWelfare returns a preview payload for open welfare items', async (t) => {
  const { claimWelfare } = loadConference(t);
  const result = await claimWelfare({ welfareKey: 'wechat-service' });

  assert.deepEqual(result, {
    welfareKey: 'wechat-service',
    claimStatus: 'preview',
    toastMessage: LABELS.previewToastMessage
  });
});
