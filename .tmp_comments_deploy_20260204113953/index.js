const cloud = require('wx-server-sdk');

cloud.init({ env: 'cloud1-2g03b7kc5ac8bbb8' });

const db = cloud.database({ env: 'cloud1-2g03b7kc5ac8bbb8' });
const _ = db.command;

const ensureCollection = async (name) => {
  if (!db.createCollection) return;
  try {
    await db.createCollection(name);
  } catch (error) {
    // ignore if exists
  }
};

exports.main = async (event, context) => {
  try {
    const {
      action = 'list',
      postId,
      content = '',
      nickname = '',
      avatarUrl = '',
      replyTo = '',
      replyToId = ''
    } = event || {};
    const { OPENID } = cloud.getWXContext();

    if (!postId) {
      return { code: 400, message: 'postId required' };
    }

    await ensureCollection('comments');
    const commentsCollection = db.collection('comments');

    if (action === 'add') {
      const trimmed = String(content).trim();

      if (!trimmed) {
        return { code: 400, message: 'content required' };
      }

      if (trimmed.length > 200) {
        return { code: 400, message: 'content too long' };
      }

      const displayName = nickname && String(nickname).trim()
        ? String(nickname).trim()
        : `岛民${String(OPENID).slice(-4)}`;

      const newComment = {
        postId: String(postId),
        content: trimmed,
        user: displayName,
        avatarUrl: String(avatarUrl || ''),
        openid: OPENID,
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
          replyTo: newComment.replyTo,
          replyToId: newComment.replyToId,
          createdAt: Date.now()
        }
      };
    }

    const listRes = await commentsCollection
      .where({ postId: String(postId) })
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

