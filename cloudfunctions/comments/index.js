const cloud = require('wx-server-sdk');

cloud.init({ env: 'cloud1-2g03b7kc5ac8bbb8' });

const db = cloud.database({ env: 'cloud1-2g03b7kc5ac8bbb8' });
const _ = db.command;
const ADMIN_SESSION_COLLECTION = 'admin_sessions';
const MSG_SEC_RISKY_MESSAGE = '评论内容含违规信息，请修改后再试';
const MSG_SEC_UNAVAILABLE_MESSAGE = '评论发布失败，请稍后再试';
const LOCAL_RISKY_RE = /(加微|加v|vx|微信号|qq|q群|qq群|电报|telegram|http:\/\/|https:\/\/|裸聊|约炮|博彩|赌博|发票|办证|枪支|毒品)/i;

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

const isSecCheckSystemError = (error) => {
  const code = getErrorCode(error);
  return code === -604101 || code === -501001;
};

const hitLocalRisk = (text) => {
  return LOCAL_RISKY_RE.test(String(text || ''));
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
    // ignore if exists
  }
};

const verifyAdminToken = async (token) => {
  if (!token) return false;
  await ensureCollection(ADMIN_SESSION_COLLECTION);
  const res = await db.collection(ADMIN_SESSION_COLLECTION)
    .where({ token: String(token), expiresAt: _.gt(Date.now()) })
    .limit(1)
    .get()
    .catch(() => ({ data: [] }));
  return res.data && res.data.length > 0;
};

exports.main = async (event, context) => {
  try {
    const {
      action = 'list',
      postId,
      content = '',
      nickname = '',
      avatarUrl = '',
      avatarFileId = '',
      replyTo = '',
      replyToId = '',
      commentId = ''
    } = event || {};
    const { OPENID } = cloud.getWXContext();
    const adminToken = String(event && event.adminToken ? event.adminToken : '');
    const isAdmin = await verifyAdminToken(adminToken);

    if (action !== 'delete' && !postId) {
      return { code: 400, message: 'postId required' };
    }

    await ensureCollection('comments');
    const commentsCollection = db.collection('comments');

    if (action === 'add') {
      const trimmed = String(content).trim();
      const trimmedNickname = String(nickname || '').trim();

      if (!trimmed) {
        return { code: 400, message: 'content required' };
      }

      if (trimmed.length > 200) {
        return { code: 400, message: 'content too long' };
      }

      const checkTargets = [trimmed];
      if (trimmedNickname) {
        checkTargets.push(trimmedNickname);
      }

      try {
        for (const target of checkTargets) {
          const checkResult = await runMsgSecCheck({ content: target, openid: OPENID });
          if (!checkResult.ok && checkResult.risky) {
            return { code: 422, message: MSG_SEC_RISKY_MESSAGE };
          }
        }
      } catch (checkError) {
        if (isRiskyError(checkError)) {
          return { code: 422, message: MSG_SEC_RISKY_MESSAGE };
        }
        if (isSecCheckSystemError(checkError)) {
          if (checkTargets.some((target) => hitLocalRisk(target))) {
            return { code: 422, message: MSG_SEC_RISKY_MESSAGE };
          }
          console.warn('内容安全接口异常，走本地兜底后放行', {
            errCode: checkError && checkError.errCode,
            errMsg: checkError && (checkError.errMsg || checkError.message)
          });
        } else {
        console.warn('内容安全校验失败', {
          errCode: checkError && checkError.errCode,
          errMsg: checkError && (checkError.errMsg || checkError.message)
        });
        return { code: 503, message: MSG_SEC_UNAVAILABLE_MESSAGE };
        }
      }

      const displayName = trimmedNickname
        ? trimmedNickname
        : `岛民${String(OPENID).slice(-4)}`;

      const newComment = {
        postId: String(postId),
        content: trimmed,
        user: displayName,
        avatarUrl: String(avatarUrl || ''),
        avatarFileId: String(avatarFileId || ''),
        openid: OPENID,
        isPublic: false,
        replyTo: String(replyTo || ''),
        replyToId: String(replyToId || ''),
        createdAt: db.serverDate()
      };

      const addRes = await commentsCollection.add({ data: newComment });

      try {
        await db.collection('posts')
          .doc(String(postId))
          .update({
            data: {
              commentCount: _.inc(1)
            }
          });
      } catch (updateError) {
        console.warn('更新评论数失败:', updateError);
      }

      return {
        code: 0,
        message: 'ok',
        data: {
          id: addRes._id,
          postId: newComment.postId,
          content: newComment.content,
          user: newComment.user,
          avatarUrl: newComment.avatarUrl,
          avatarFileId: newComment.avatarFileId,
          isPublic: newComment.isPublic,
          replyTo: newComment.replyTo,
          replyToId: newComment.replyToId,
          createdAt: Date.now()
        }
      };
    }

    if (action === 'delete') {
      if (!commentId) {
        return { code: 400, message: 'commentId required' };
      }

      const commentRes = await commentsCollection
        .doc(String(commentId))
        .get()
        .catch(() => null);
      const commentData = commentRes && commentRes.data ? commentRes.data : null;

      if (!commentData) {
        return { code: 404, message: 'comment not found' };
      }

      const ownerOpenId = String(commentData.openid || '');
      const isOwner = Boolean(ownerOpenId && OPENID && ownerOpenId === OPENID);
      if (!isAdmin && !isOwner) {
        return { code: 403, message: 'permission denied' };
      }

      await commentsCollection.doc(String(commentId)).remove();

      const targetPostId = String(commentData.postId || postId || '');
      if (targetPostId) {
        try {
          await db.collection('posts')
            .doc(targetPostId)
            .update({
              data: {
                commentCount: _.inc(-1)
              }
            });
        } catch (updateError) {
          console.warn('更新评论数失败', updateError);
        }
      }

      return {
        code: 0,
        message: 'ok',
        data: {
          id: String(commentId),
          postId: targetPostId
        }
      };
    }

    let query = commentsCollection;
    if (isAdmin && action === 'listAll') {
      query = query.where({ postId: String(postId) });
    } else if (OPENID) {
      query = query.where(_.or([
        { postId: String(postId), isPublic: true },
        { postId: String(postId), openid: OPENID }
      ]));
    } else {
      query = query.where({ postId: String(postId), isPublic: true });
    }

    const listRes = await query
      .orderBy('createdAt', 'asc')
      .limit(50)
      .get();

    return {
      code: 0,
      message: 'ok',
      data: listRes.data || []
    };
  } catch (error) {
    const message = error.message || 'unknown error';
    if (String(message).includes('not exist')) {
      return { code: 0, message: 'empty', data: [] };
    }
    return { code: 500, message };
  }
};

