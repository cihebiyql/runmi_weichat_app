const cloud = require('wx-server-sdk');

cloud.init({ env: 'cloud1-2g03b7kc5ac8bbb8' });

const db = cloud.database({ env: 'cloud1-2g03b7kc5ac8bbb8' });
const MSG_SEC_RISKY_MESSAGE = '昵称含违规信息，请修改后再试';
const MSG_SEC_UNAVAILABLE_MESSAGE = '保存失败，请稍后再试';

const getErrorCode = (input) => {
  if (!input || typeof input !== 'object') return NaN;
  const raw = input.errCode ?? input.errcode ?? input.code;
  const parsed = Number(raw);
  return Number.isNaN(parsed) ? NaN : parsed;
};

const isRiskyResult = (result) => {
  if (!result || typeof result !== 'object') return false;

  const topCode = getErrorCode(result);
  if (topCode === 87014) return true;

  const data = result.result;
  if (!data || typeof data !== 'object') return false;

  const suggest = String(data.suggest || '').toLowerCase();
  if (suggest && suggest !== 'pass') return true;

  if (Array.isArray(data.detail)) {
    return data.detail.some((item) => {
      const itemSuggest = String(item && (item.strategy || item.suggest || '')).toLowerCase();
      return itemSuggest && itemSuggest !== 'pass';
    });
  }

  return false;
};

const isRiskyError = (error) => {
  return getErrorCode(error) === 87014;
};

const runMsgSecCheck = async ({ content, openid }) => {
  const securityApi = cloud && cloud.openapi && cloud.openapi.security;
  if (!securityApi || typeof securityApi.msgSecCheck !== 'function') {
    throw new Error('security.msgSecCheck is unavailable');
  }

  const message = String(content || '').trim();
  if (!message) return { ok: true };

  const primaryPayload = {
    content: message,
    version: 2,
    scene: 2
  };
  if (openid) {
    primaryPayload.openid = openid;
  }

  let response = null;
  let fallbackError = null;

  try {
    response = await securityApi.msgSecCheck(primaryPayload);
  } catch (error) {
    fallbackError = error;
    try {
      response = await securityApi.msgSecCheck({ content: message });
      fallbackError = null;
    } catch (secondaryError) {
      if (isRiskyError(error) || isRiskyError(secondaryError)) {
        return { ok: false, risky: true };
      }
      throw secondaryError;
    }
  }

  if (isRiskyResult(response)) {
    return { ok: false, risky: true };
  }

  if (fallbackError && isRiskyError(fallbackError)) {
    return { ok: false, risky: true };
  }

  return { ok: true };
};

const ensureCollection = async (name) => {
  if (!db.createCollection) return;
  try {
    await db.createCollection(name);
  } catch (error) {
    // ignore if collection already exists
  }
};

exports.main = async (event, context) => {
  try {
    const { action = 'getOrCreate', profile = {} } = event || {};
    const { OPENID } = cloud.getWXContext();
    await ensureCollection('users');
    const usersCollection = db.collection('users');
    const nickname = String(profile && profile.nickname ? profile.nickname : '').trim();

    if (action !== 'getOrCreate') {
      return { code: 400, message: 'unsupported action' };
    }

    if (nickname) {
      try {
        const checkResult = await runMsgSecCheck({ content: nickname, openid: OPENID });
        if (!checkResult.ok && checkResult.risky) {
          return { code: 422, message: MSG_SEC_RISKY_MESSAGE };
        }
      } catch (checkError) {
        if (isRiskyError(checkError)) {
          return { code: 422, message: MSG_SEC_RISKY_MESSAGE };
        }
        // 内容安全接口偶发系统错误时，先不阻断资料保存；评论/点赞会再次校验昵称
        console.warn('昵称内容安全校验失败', {
          errCode: checkError && checkError.errCode,
          errMsg: checkError && (checkError.errMsg || checkError.message)
        });
      }
    }

    const existing = await usersCollection.where({ openid: OPENID }).limit(1).get();
    if (existing.data && existing.data.length > 0) {
      const current = existing.data[0];
      const nextProfile = {
        username: nickname || current.username || '岛民',
        avatar: profile.avatarUrl || current.avatar || '',
        avatarFileId: profile.avatarFileId || current.avatarFileId || '',
        updatedAt: db.serverDate()
      };

      await usersCollection.doc(current._id).update({ data: nextProfile });

      return {
        code: 0,
        message: 'ok',
        data: { ...current, ...nextProfile, openid: OPENID }
      };
    }

    const userDoc = {
      openid: OPENID,
      username: nickname || '岛民',
      avatar: profile.avatarUrl || '',
      avatarFileId: profile.avatarFileId || '',
      bio: '热爱生活 | 旅行摄影 | 美食探店',
      tags: ['咖啡爱好者', '旅行达人', '摄影师'],
      stats: {
        posts: 0,
        following: 0,
        followers: 0,
        likes: 0
      },
      createdAt: db.serverDate(),
      updatedAt: db.serverDate()
    };

    const addRes = await usersCollection.add({ data: userDoc });

    return {
      code: 0,
      message: 'ok',
      data: { id: addRes._id, ...userDoc }
    };
  } catch (error) {
    return { code: 500, message: error.message || 'unknown error' };
  }
};
