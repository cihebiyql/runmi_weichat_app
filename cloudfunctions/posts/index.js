const cloud = require('wx-server-sdk');

cloud.init({ env: 'cloud1-2g03b7kc5ac8bbb8' });

const db = cloud.database({ env: 'cloud1-2g03b7kc5ac8bbb8' });
const _ = db.command;
const ADMIN_SESSION_COLLECTION = 'admin_sessions';
const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;
const MSG_SEC_RISKY_MESSAGE = 'content contains risky text';
const MSG_SEC_UNAVAILABLE_MESSAGE = 'security check unavailable, retry later';
const LOCAL_RISKY_RE = /(vx|wechat|qq|telegram|https?:\/\/|二维码|加群|进群|私信|联系)/i;
const TOUTIAO_POST_RE = /(\u5934\u6761\u6587\u7ae0|\u4eca\u65e5\u5934\u6761|weibo\.com\/ttarticle|\/ttarticle\/)/i;
const LINK_LABEL_RE = /(\u5fae\u535a\u539f\u6587|\u67e5\u770b\u8be6\u60c5)/g;
const TRAILING_ORIGINAL_RE = /(\s|\u3000)*\u539f\u56fe\s*$/;
const WEIBO_MEDIA_SUFFIX_RE = /(\s|\u3000)*[\u4e00-\u9fa5A-Za-z0-9_]{1,30}\u7684\u5fae\u535a(?:\u89c6\u9891|\u76f4\u64ad)(\s|\u3000)*/g;
const GROUP_IMAGES_HINT_RE = /(?:\s|\u3000)*\[\u7ec4\u56fe\u5171\d+\u5f20\](?:\s|\u3000)*/g;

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

const formatShanghaiDateTime = (input = new Date()) => {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  const utcMs = date.getTime() + (date.getTimezoneOffset() * 60 * 1000);
  const shanghaiDate = new Date(utcMs + SHANGHAI_OFFSET_MS);
  const year = shanghaiDate.getUTCFullYear();
  const month = String(shanghaiDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shanghaiDate.getUTCDate()).padStart(2, '0');
  const hour = String(shanghaiDate.getUTCHours()).padStart(2, '0');
  const minute = String(shanghaiDate.getUTCMinutes()).padStart(2, '0');
  return `${year}-${month}-${day} ${hour}:${minute}`;
};

const formatShanghaiDayKey = (input = new Date()) => {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  const utcMs = date.getTime() + (date.getTimezoneOffset() * 60 * 1000);
  const shanghaiDate = new Date(utcMs + SHANGHAI_OFFSET_MS);
  const year = shanghaiDate.getUTCFullYear();
  const month = String(shanghaiDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shanghaiDate.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const sanitizePostContent = (rawContent) => {
  return String(rawContent || '')
    .replace(TRAILING_ORIGINAL_RE, '')
    .replace(WEIBO_MEDIA_SUFFIX_RE, '')
    .replace(GROUP_IMAGES_HINT_RE, '')
    .replace(/\[([^\]\n]{1,80})\]\((https?:\/\/[^\s)]+)\)/ig, '$1')
    .replace(/https?:\/\/[^\s]+/ig, '')
    .replace(LINK_LABEL_RE, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

const shouldHidePost = (doc = {}) => {
  const fragments = [
    doc.content,
    doc.link,
    doc.linkText,
    doc.linkLabel,
    doc.article_url,
    doc.articleUrl,
    doc.weibo_url,
    doc.weiboUrl
  ];

  if (Array.isArray(doc.links)) {
    doc.links.forEach((item) => {
      if (!item) return;
      if (typeof item === 'string') {
        fragments.push(item);
        return;
      }
      if (typeof item === 'object') {
        fragments.push(item.url || '', item.href || '', item.text || '', item.label || '');
      }
    });
  }

  const joined = fragments.filter(Boolean).join(' ');
  return TOUTIAO_POST_RE.test(joined);
};

const sanitizePostDoc = (doc = {}) => {
  return {
    ...doc,
    content: sanitizePostContent(doc.content),
    links: [],
    link: '',
    linkText: '',
    articleUrl: '',
    weiboUrl: '',
    viewCount: Number(doc.viewCount) || 0
  };
};

const clearCollection = async (name, batchSize = 100) => {
  const collection = db.collection(name);
  while (true) {
    const res = await collection.limit(batchSize).get().catch(() => ({ data: [] }));
    if (!res.data || res.data.length === 0) break;
    await Promise.all(res.data.map(doc => collection.doc(doc._id).remove()));
    if (res.data.length < batchSize) break;
  }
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

const COVER_FILE_ID = 'cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-09.png';
const STORAGE_BASE_URL = 'https://636c-cloud1-2g03b7kc5ac8bbb8-1402150671.tcb.qcloud.la';

const fileIdToPublicUrl = (fileId) => {
  if (!fileId || typeof fileId !== 'string') return '';
  if (!fileId.startsWith('cloud://')) return fileId;
  const path = fileId.replace(/^cloud:\/\/[^/]+\//, '');
  if (!path) return '';
  return `${STORAGE_BASE_URL}/${path}`;
};

const normalizeImageSource = (item) => {
  if (!item) return '';
  if (typeof item === 'string') return item.trim();
  if (typeof item === 'object') {
    return String(
      item.value ||
      item.fileId ||
      item.fileID ||
      item.cloudId ||
      item.url ||
      item.src ||
      item.path ||
      ''
    ).trim();
  }
  return '';
};

const uniqueImageSources = (list = []) => {
  const seen = new Set();
  const result = [];
  list.forEach((item) => {
    const value = normalizeImageSource(item);
    if (!value || seen.has(value)) return;
    seen.add(value);
    result.push(value);
  });
  return result;
};

const buildImageSources = (post) => {
  if (!post) return [];
  const entries = Array.isArray(post.imageEntries) ? post.imageEntries : [];
  const images = Array.isArray(post.images) ? post.images : [];
  const fileIds = Array.isArray(post.imageFileIds) ? post.imageFileIds : [];

  const merged = [];
  if (entries.length > 0) merged.push(...entries);
  if (images.length > 0) merged.push(...images);
  if (fileIds.length > 0) merged.push(...fileIds);

  return uniqueImageSources(merged);
};

const normalizeLikes = (likes = []) => {
  if (!Array.isArray(likes)) return [];
  return likes.map((item) => {
    if (typeof item === 'string') {
      return {
        openid: '',
        nickname: item,
        avatarUrl: '',
        avatarFileId: '',
        isPublic: false
      };
    }
    if (item && typeof item === 'object') {
      return {
        openid: String(item.openid || ''),
        nickname: String(item.nickname || item.name || item.user || ''),
        avatarUrl: String(item.avatarUrl || item.avatar || ''),
        avatarFileId: String(item.avatarFileId || ''),
        isPublic: Boolean(item.isPublic)
      };
    }
    return null;
  }).filter(Boolean);
};

const filterLikesForUser = (likes = [], openid = '') => {
  return likes.filter(item => item && (item.isPublic || (openid && item.openid === openid)));
};

const appendTempImageUrls = async (posts, extraFileIds = []) => {
  if (!Array.isArray(posts) || posts.length === 0) return posts;

  const fileIdSet = new Set();
  posts.forEach((post) => {
    const sources = buildImageSources(post);
    sources.forEach((item) => {
      if (typeof item === 'string' && item.startsWith('cloud://')) {
        fileIdSet.add(item);
      }
    });

    const videoFileId = String(post && post.videoFileId ? post.videoFileId : '').trim();
    const videoUrl = String(post && post.videoUrl ? post.videoUrl : '').trim();
    const video = String(post && post.video ? post.video : '').trim();
    const videoSource = videoFileId || videoUrl || video;
    if (videoSource.startsWith('cloud://')) {
      fileIdSet.add(videoSource);
    }
  });
  extraFileIds.forEach((item) => {
    if (item && typeof item === 'string' && item.startsWith('cloud://')) {
      fileIdSet.add(item);
    }
  });

  const finalFileList = Array.from(fileIdSet);
  if (finalFileList.length === 0) return { posts, urlMap: {} };

  let urlMap = {};
  try {
    const res = await cloud.getTempFileURL({ fileList: finalFileList });
    (res.fileList || []).forEach(item => {
      if (item.fileID && item.tempFileURL) {
        urlMap[item.fileID] = item.tempFileURL;
      }
    });
  } catch (error) {
    urlMap = {};
  }

  const hydrated = posts.map((post) => {
    const sources = buildImageSources(post);
    const imageUrls = sources
      .map(item => urlMap[item] || fileIdToPublicUrl(item) || item)
      .filter(Boolean);

    const rawVideoFileId = String(post && post.videoFileId ? post.videoFileId : '').trim();
    const rawVideoUrl = String(post && post.videoUrl ? post.videoUrl : '').trim();
    const rawVideo = String(post && post.video ? post.video : '').trim();
    const videoSource = rawVideoFileId || rawVideoUrl || rawVideo;

    let normalizedVideoUrl = rawVideoUrl || rawVideo || '';
    if (videoSource && videoSource.startsWith('cloud://')) {
      normalizedVideoUrl = urlMap[videoSource] || fileIdToPublicUrl(videoSource) || '';
    }

    return {
      ...post,
      imageUrls,
      videoUrl: normalizedVideoUrl,
      videoFileId: rawVideoFileId
    };
  });
  return { posts: hydrated, urlMap };
};

const seedPosts = () => ([
  {
    year: "2016",
    date: "2016年",
    content: "一场近200年之久的蓄谋。\n想不明白的时候，我会远离问题，去大自然里找答案。\n2016年，我带着一群企业家来到加拉帕戈斯。\n1835年，26岁的达尔文来过这里，后来写下“物竞天择，适者生存”。\n我们这趟想做的事很简单：从生物进化的逻辑里，体悟商业进化的线索。\n创新像突变，随机、无序；\n真正决定方向的，是选择——市场的选择，和组织内部的选择。\n所以：创新重要，但比创新更重要的，是对创新的选择机制。\n身体和心灵，至少一个要在路上。\n这次，我们两个都在。\n\n（刘润在进化岛上，给企业家朋友们讲解商业进化论课程。）",
    images: ["cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-01.png", "cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-02.png", "cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-03.png", "cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-04.png", "cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-05.png"],
    likes: [],
    comments: [],
    authorName: "刘润",
    authorAvatar: "/assets/avatars/liurun.jpg",
    authorOpenid: "",
    visibility: "public",
    commentCount: 0,
    createdAt: new Date("2016-01-01T00:00:00.000Z")
  },
  {
    year: "2017",
    date: "2017年",
    content: "不是最强壮，也不是最聪明，而是最适合的才能生存。\n2016年1月，我和一些渴望进化的企业家、创业者，飞越半个地球登上“进化岛”，想弄明白商业进化和生物进化共通的底层逻辑。回国后，我开始更多分享，也更深参与一些企业艰苦的“进化”。\n但需要进化的，不止企业家，也不止我。每个人都是自己的CEO。面对变革时代，很多人反复问我同一个问题：\n我怎样才能成为一只懂得“物竞天择、适者生存”的达尔文雀？\n一个个回答之后，我突然有个强烈的愿望：\n为所有渴望进化的人，建一个属于我们自己的“进化岛”。\n所以，我创建了「刘润·进化岛」。\n从6月6日开始的1年，我会持续分享我的观察、思考和观点，也会尽量把那些零散、低效的交流集中起来，和大家更认真地讨论、互动、互相启发；也会不断邀请值得敬佩的专业朋友们登岛，和大家一起切磋、共同进化。",
    images: ["cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-06.jpeg"],
    likes: [],
    comments: [],
    authorName: "刘润",
    authorAvatar: "/assets/avatars/liurun.jpg",
    authorOpenid: "",
    visibility: "public",
    commentCount: 0,
    createdAt: new Date("2017-01-01T00:00:00.000Z")
  },
  {
    year: "2018",
    date: "2018年",
    content: "2018年，进化岛慢慢长大了：现在已经有7000多位岛友。它更像一个“商业朋友圈”——在岛上读观点、聊现象、看资料、做趋势分析，把别人的顿悟，变成自己的基本功。",
    images: ["cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-07.jpg"],
    likes: [],
    comments: [],
    authorName: "刘润",
    authorAvatar: "/assets/avatars/liurun.jpg",
    authorOpenid: "",
    visibility: "public",
    commentCount: 0,
    createdAt: new Date("2018-01-01T00:00:00.000Z")
  },
  {
    year: "2019",
    date: "2019年",
    content: "这两年，进化岛一直在长大，也一直在变得更“有用”。越来越多岛友在这里分享观点、讨论现象、沉淀资料、做趋势分析——把别人的顿悟，变成自己的基本功。我们一起进化。\n到现在，我们已经有10000多位岛民，一起创造了很多内容：\n我在岛上回答了上百个「1分钟商业锦囊」的真实问题；还有嘉宾解答、岛民精华、岛民互助等栏目——遇见真实商业难题，不同行业的思想碰撞，常常能带来不一样的视角和启发。",
    images: ["cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-08.jpg"],
    likes: [],
    comments: [],
    authorName: "刘润",
    authorAvatar: "/assets/avatars/liurun.jpg",
    authorOpenid: "",
    visibility: "public",
    commentCount: 0,
    createdAt: new Date("2019-01-01T00:00:00.000Z")
  },
  {
    year: "2020",
    date: "2020年",
    content: "到了2020年，进化岛已经有16000多位岛民了。\n这一年，我们在岛上主要做三件事：\n1）你可以向我提问商业类和成长类问题，有机会获得我的回答；\n2）你也可以在这里分享和学习同学们的创业经验和管理经验，提升商业认知；\n3）还可以和大家共读经典商业书籍，学习前人的智慧，互相监督，彼此进步。\n2020年我自己也在继续学习、继续输出——写了《商业简史》和《商业洞察力》。\n但更重要的，是和岛友们一起：一起讨论，一起互助，一起进化。",
    images: [],
    likes: [],
    comments: [],
    authorName: "刘润",
    authorAvatar: "/assets/avatars/liurun.jpg",
    authorOpenid: "",
    visibility: "public",
    commentCount: 0,
    createdAt: new Date("2020-01-01T00:00:00.000Z")
  },
  {
    year: "2021",
    date: "2021年",
    content: "2021年，我做了「进化的力量·年度演讲」。\n很多洞察，说实话，不是我一个人凭空想出来的。更多时候，是在进化岛里，和岛友们一起讨论、追问、辩论、复盘，一点点“磨”出来的。\n谢谢每一位岛友。过去这一年，并肩进化。下一年，继续一起。",
    images: ["cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-09.png"],
    likes: [],
    comments: [],
    authorName: "刘润",
    authorAvatar: "/assets/avatars/liurun.jpg",
    authorOpenid: "",
    visibility: "public",
    commentCount: 0,
    createdAt: new Date("2021-01-01T00:00:00.000Z")
  },
  {
    year: "2022",
    date: "2022年",
    content: "2022年，我们把「进化岛」搬家到了鹅圈子。\n原因很简单：私域这两年大家讲了很多，但真正难的，是成本——流量私有化的成本、运营互动的成本、商业化的成本。搬到鹅圈子后，我们能更高频、更顺畅地互动，也更好地把内容沉淀下来。\n同时，岛上也有了更多独家内容，比如《刘润开封菜》。一些我来不及写成长文的思考，就先在岛上用更轻的方式分享出来，和大家一起打磨。",
    images: [],
    likes: [],
    comments: [],
    authorName: "刘润",
    authorAvatar: "/assets/avatars/liurun.jpg",
    authorOpenid: "",
    visibility: "public",
    commentCount: 0,
    createdAt: new Date("2022-01-01T00:00:00.000Z")
  },
  {
    year: "2023",
    date: "2023年",
    content: "2023年，想简单汇报一下「进化岛」。\n它是我们唯一的付费社群，也是持续经营了5年多的老业务。岛上有上万名岛民：教培、互联网、创业者、职场人……大家每天提问、交流、学习。我也尽可能多地回答一些问题。因为我能从这里看到：商业世界到底在关心什么、困惑什么——这些，最后也会变成我年度演讲要回答的问题。\n这一年，岛上也多了两类新内容：\n《刘润读书会》的直播回放；以及探索创新的【线上圆桌会】分享。\n谢谢每一位岛友。很多洞察，真的是我们一起“磨”出来的。继续并肩进化。",
    images: [],
    likes: [],
    comments: [],
    authorName: "刘润",
    authorAvatar: "/assets/avatars/liurun.jpg",
    authorOpenid: "",
    visibility: "public",
    commentCount: 0,
    createdAt: new Date("2023-01-01T00:00:00.000Z")
  },
  {
    year: "2024",
    date: "2024年",
    content: "2024年，我做了一个重要决定：每天更新「刘润日课」。\n把我最新的商业洞察和思考，第一时间写下来，先发到进化岛里，和岛友们一起讨论、一起校准、一起进化。变化太快了，我也怕跟不上，所以只能用“每天”对抗“不确定”。\n现在，进化岛已经有25000多位岛友。\n感恩同行。",
    images: [],
    likes: [],
    comments: [],
    authorName: "刘润",
    authorAvatar: "/assets/avatars/liurun.jpg",
    authorOpenid: "",
    visibility: "public",
    commentCount: 0,
    createdAt: new Date("2024-01-01T00:00:00.000Z")
  },
  {
    year: "2025",
    date: "2025年",
    content: "2025年，想认真说一句：进化岛还在，而且越来越扎实了。\n我们已经沉淀了600多节商业日课、1700多节问答、350多节读书会回放、100多节《进化者》《问道全球》等直播回放。这些不是为了“热闹”，是为了把问题一条条想清楚。\n岛上现在有35000多名岛友。每天提问、分享、互助。很多洞察，其实都是被你们的问题逼出来的。\n也谢谢我们的小师妹——每天把日课准时推送出去。谢谢并肩的你们。继续一起进化。",
    images: [],
    likes: [],
    comments: [],
    authorName: "刘润",
    authorAvatar: "/assets/avatars/liurun.jpg",
    authorOpenid: "",
    visibility: "public",
    commentCount: 0,
    createdAt: new Date("2025-01-01T00:00:00.000Z")
  },
  {
    year: "2026",
    date: "2026年",
    content: "2026年2月，10年之后，我要再回一次加拉帕戈斯群岛。\n老实说，如果没有那座岛，就不会有今天的「进化岛」。\n当年在那里，我第一次把“进化”这件事，从生物学带回到商业和个人成长：环境在变，唯一可靠的，是持续进化。\n10年过去，我更明白一件事：进化不是“更强”，而是“更适合”\n所以这次重返，我不敢说要去找什么“答案”。更多是想回到起点，重新校准自己，带着新的领悟，开启新一轮的探索。\n加拉帕戈斯群岛的朋友圈2月23日开始更新，敬请期待。",
    images: ["cloud://cloud1-2g03b7kc5ac8bbb8/moments/moment-10.png"],
    likes: [],
    comments: [],
    authorName: "刘润",
    authorAvatar: "/assets/avatars/liurun.jpg",
    authorOpenid: "",
    visibility: "public",
    commentCount: 0,
    createdAt: new Date("2026-01-01T00:00:00.000Z")
  }
]);




exports.main = async (event, context) => {
  try {
    const { action = 'list', limit = 50, offset = 0, postId = '', payload = {} } = event || {};
    const safeLimit = Math.min(Number(limit) || 50, 100);
    const safeOffset = Math.max(Number(offset) || 0, 0);
    const { OPENID } = cloud.getWXContext();
    const adminToken = String(event && event.adminToken ? event.adminToken : '');
    const isAdmin = await verifyAdminToken(adminToken);
    const adminActions = new Set(['create', 'update', 'delete', 'replace', 'setPin', 'clearLikes']);
    if (adminActions.has(action) && !isAdmin) {
      return { code: 403, message: 'admin token required' };
    }

    const postsCollection = db.collection('posts');

    if (action === 'seed') {
      if (db.createCollection) {
        try {
          await db.createCollection('posts');
        } catch (error) {
          // ignore if exists
        }
      }

      const existing = await postsCollection.limit(1).get().catch(() => ({ data: [] }));
      if (existing.data && existing.data.length > 0) {
        return { code: 0, message: 'exists', data: { count: existing.data.length } };
      }

      const seeds = seedPosts();
      await Promise.all(seeds.map(item => postsCollection.add({ data: item })));

      return { code: 0, message: 'seeded', data: { count: seeds.length } };
    }

    if (action === 'replace') {
      if (db.createCollection) {
        try {
          await db.createCollection('posts');
        } catch (error) {
          // ignore if exists
        }
      }

      await clearCollection('posts');
      await clearCollection('comments');

      const seeds = seedPosts();
      await Promise.all(seeds.map(item => postsCollection.add({ data: item })));

      return { code: 0, message: 'replaced', data: { count: seeds.length } };
    }

    if (action === 'create') {
      const content = sanitizePostContent(payload.content);
      const now = new Date();
      const defaultDateText = formatShanghaiDateTime(now);

      if (!content && (!Array.isArray(payload.images) || payload.images.length === 0)) {
        return { code: 400, message: 'content or images required' };
      }

      try {
        if (content) {
          const checkResult = await runMsgSecCheck({ content, openid: OPENID });
          if (!checkResult.ok && checkResult.risky) {
            return { code: 422, message: MSG_SEC_RISKY_MESSAGE };
          }
        }
      } catch (checkError) {
        if (isRiskyError(checkError)) {
          return { code: 422, message: MSG_SEC_RISKY_MESSAGE };
        }
        if (isSecCheckSystemError(checkError)) {
          if (hitLocalRisk(content)) {
            return { code: 422, message: MSG_SEC_RISKY_MESSAGE };
          }
          console.warn('msgSecCheck failed', {
            errCode: checkError && checkError.errCode,
            errMsg: checkError && (checkError.errMsg || checkError.message)
          });
        } else {
          console.warn('msgSecCheck failed', {
            errCode: checkError && checkError.errCode,
            errMsg: checkError && (checkError.errMsg || checkError.message)
          });
          return { code: 503, message: MSG_SEC_UNAVAILABLE_MESSAGE };
        }
      }

      const postDoc = {
        content,
        images: Array.isArray(payload.images) ? payload.images : [],
        imageFileIds: Array.isArray(payload.imageFileIds) ? payload.imageFileIds : [],
        links: [],
        link: '',
        linkText: '',
        articleUrl: '',
        weiboUrl: '',
        location: payload.location || '',
        visibility: payload.visibility || 'public',
        year: payload.year || String(defaultDateText.slice(0, 4) || now.getFullYear()),
        date: payload.date || defaultDateText,
        authorName: payload.authorName || '鍒樻鼎',
        authorAvatar: payload.authorAvatar || '',
        authorOpenid: OPENID,
        likes: Array.isArray(payload.likes) ? payload.likes : [],
        viewCount: 0,
        commentCount: Number(payload.commentCount) || 0,
        createdAt: db.serverDate()
      };

      const addRes = await postsCollection.add({ data: postDoc });

      return {
        code: 0,
        message: 'ok',
        data: {
          id: addRes._id,
          ...postDoc,
          createdAt: Date.now()
        }
      };
    }

    if (action === 'update') {
      if (!postId) {
        return { code: 400, message: 'postId required' };
      }

      const updateData = {};
      if (payload && Object.prototype.hasOwnProperty.call(payload, 'content')) {
        const sanitizedContent = sanitizePostContent(payload.content);
        try {
          if (sanitizedContent) {
            const checkResult = await runMsgSecCheck({ content: sanitizedContent, openid: OPENID });
            if (!checkResult.ok && checkResult.risky) {
              return { code: 422, message: MSG_SEC_RISKY_MESSAGE };
            }
          }
        } catch (checkError) {
          if (isRiskyError(checkError)) {
            return { code: 422, message: MSG_SEC_RISKY_MESSAGE };
          }
          if (isSecCheckSystemError(checkError)) {
            if (hitLocalRisk(sanitizedContent)) {
              return { code: 422, message: MSG_SEC_RISKY_MESSAGE };
            }
            console.warn('msgSecCheck failed', {
              errCode: checkError && checkError.errCode,
              errMsg: checkError && (checkError.errMsg || checkError.message)
            });
          } else {
            console.warn('msgSecCheck failed', {
              errCode: checkError && checkError.errCode,
              errMsg: checkError && (checkError.errMsg || checkError.message)
            });
            return { code: 503, message: MSG_SEC_UNAVAILABLE_MESSAGE };
          }
        }
        updateData.content = sanitizedContent;
      }
      if (Array.isArray(payload.images)) {
        updateData.images = payload.images;
      }
      if (Array.isArray(payload.imageFileIds)) {
        updateData.imageFileIds = payload.imageFileIds;
      }
      if (Array.isArray(payload.imageEntries)) {
        updateData.imageEntries = payload.imageEntries;
      }
      if (payload && Object.prototype.hasOwnProperty.call(payload, 'isPinned')) {
        updateData.isPinned = Boolean(payload.isPinned);
      }
      if (Array.isArray(payload.links)) {
        updateData.links = [];
      }
      if (payload && Object.prototype.hasOwnProperty.call(payload, 'link')) {
        updateData.link = '';
      }
      if (payload && Object.prototype.hasOwnProperty.call(payload, 'linkText')) {
        updateData.linkText = '';
      }
      if (payload && Object.prototype.hasOwnProperty.call(payload, 'articleUrl')) {
        updateData.articleUrl = '';
      }
      if (payload && Object.prototype.hasOwnProperty.call(payload, 'weiboUrl')) {
        updateData.weiboUrl = '';
      }

      if (Object.keys(updateData).length === 0) {
        return { code: 400, message: 'no update data' };
      }

      updateData.updatedAt = db.serverDate();

      await postsCollection.doc(String(postId)).update({ data: updateData });

      return { code: 0, message: 'ok' };
    }

    if (action === 'setPin') {
      if (!postId) {
        return { code: 400, message: 'postId required' };
      }

      const pinned = Boolean(payload && payload.pinned);
      await postsCollection.doc(String(postId)).update({
        data: {
          isPinned: pinned,
          pinnedAt: pinned ? db.serverDate() : null
        }
      });

      return { code: 0, message: 'ok', data: { isPinned: pinned } };
    }

    if (action === 'listByOpenid') {
      const listRes = await postsCollection
        .where({ authorOpenid: OPENID })
        .orderBy('createdAt', 'desc')
        .skip(safeOffset)
        .limit(safeLimit)
        .get();

      const hydrated = await appendTempImageUrls(listRes.data || []);
      const filtered = (hydrated.posts || [])
        .filter(post => !shouldHidePost(post))
        .map((post) => ({
          ...sanitizePostDoc(post),
        likes: filterLikesForUser(normalizeLikes(post.likes), OPENID)
        }));
      return {
        code: 0,
        message: 'ok',
        data: filtered,
        hasMore: filtered.length >= safeLimit,
        nextOffset: safeOffset + filtered.length,
        tempUrlReady: true
      };
    }

    if (action === 'getById') {
      if (!postId) {
        return { code: 400, message: 'postId required' };
      }

      const res = await postsCollection.doc(String(postId)).get();
      const hydrated = await appendTempImageUrls(res && res.data ? [res.data] : []);
      const target = hydrated && hydrated.posts && hydrated.posts[0] ? hydrated.posts[0] : null;
      if (target && shouldHidePost(target)) {
        return { code: 404, message: 'post not found' };
      }
      const filtered = target
        ? {
          ...sanitizePostDoc(target),
          likes: filterLikesForUser(normalizeLikes(target.likes), OPENID)
        }
        : null;
      return {
        code: 0,
        message: 'ok',
        data: filtered || (res.data || null),
        tempUrlReady: true
      };
    }

    if (action === 'toggleLike') {
      if (!postId) {
        return { code: 400, message: 'postId required' };
      }

      const nickname = String(payload.nickname || '').trim();
      const avatarUrl = String(payload.avatarUrl || '').trim();
      const avatarFileId = String(payload.avatarFileId || '').trim();
      const displayName = nickname || `闁诲骸鍘滈崑鎾寸箾閹寸偟鎳呮慨?{String(OPENID).slice(-4)}`;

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
          if (isSecCheckSystemError(checkError)) {
            if (hitLocalRisk(nickname)) {
              return { code: 422, message: MSG_SEC_RISKY_MESSAGE };
            }
            console.warn('msgSecCheck failed', {
              errCode: checkError && checkError.errCode,
              errMsg: checkError && (checkError.errMsg || checkError.message)
            });
          } else {
            console.warn('msgSecCheck failed', {
              errCode: checkError && checkError.errCode,
              errMsg: checkError && (checkError.errMsg || checkError.message)
            });
            return { code: 503, message: MSG_SEC_UNAVAILABLE_MESSAGE };
          }
        }
      }

      const postRes = await postsCollection.doc(String(postId)).get();
      const postDoc = postRes && postRes.data ? postRes.data : null;

      if (!postDoc) {
        return { code: 404, message: 'post not found' };
      }

      const rawLikes = Array.isArray(postDoc.likes) ? postDoc.likes : [];
      const normalizedLikes = normalizeLikes(rawLikes);

      const matchIndex = normalizedLikes.findIndex(item => (
        (item.openid && item.openid === OPENID) ||
        (!item.openid && item.nickname === displayName)
      ));

      let liked = false;
      if (matchIndex >= 0) {
        normalizedLikes.splice(matchIndex, 1);
      } else {
        normalizedLikes.push({
          openid: OPENID,
          nickname: displayName,
          avatarUrl,
          avatarFileId,
          isPublic: false
        });
        liked = true;
      }

      await postsCollection.doc(String(postId)).update({
        data: {
          likes: normalizedLikes
        }
      });

      return {
        code: 0,
        message: 'ok',
        data: {
          liked,
          likes: filterLikesForUser(normalizedLikes, OPENID)
        }
      };
    }

    if (action === 'clearLikes') {
      if (!postId) {
        return { code: 400, message: 'postId required' };
      }

      await postsCollection.doc(String(postId)).update({
        data: {
          likes: []
        }
      });

      return {
        code: 0,
        message: 'ok',
        data: {
          likes: []
        }
      };
    }

    if (action === 'trackViews') {
      const postIds = Array.isArray(event && event.postIds) ? event.postIds : [];
      const normalizedIds = Array.from(new Set(
        postIds.map(item => String(item || '').trim()).filter(Boolean)
      )).slice(0, 100);

      if (normalizedIds.length === 0) {
        return { code: 0, message: 'ok', data: { tracked: 0 } };
      }

      const clientId = String(event && event.clientId ? event.clientId : '').trim().slice(0, 80);
      const viewerKey = OPENID ? `openid:${OPENID}` : (clientId ? `client:${clientId}` : '');
      if (!viewerKey) {
        return { code: 0, message: 'ok', data: { tracked: 0 } };
      }

      await ensureCollection('post_views');
      const viewCollection = db.collection('post_views');
      const dayKey = formatShanghaiDayKey();

      const trackedPostIds = [];
      for (const id of normalizedIds) {
        const exists = await viewCollection
          .where({
            postId: id,
            viewerKey,
            dayKey
          })
          .limit(1)
          .get()
          .catch(() => ({ data: [] }));

        if (exists && Array.isArray(exists.data) && exists.data.length > 0) {
          continue;
        }

        await viewCollection.add({
          data: {
            postId: id,
            viewerKey,
            openid: OPENID || '',
            clientId: clientId || '',
            dayKey,
            createdAt: db.serverDate()
          }
        }).catch(() => null);

        await postsCollection.doc(id).update({
          data: {
            viewCount: _.inc(1),
            lastViewedAt: db.serverDate()
          }
        }).catch(() => null);

        trackedPostIds.push(id);
      }

      return {
        code: 0,
        message: 'ok',
        data: {
          tracked: trackedPostIds.length,
          trackedPostIds
        }
      };
    }

    if (action === 'delete') {
      if (!postId) {
        return { code: 400, message: 'postId required' };
      }

      const targetId = String(postId);
      const postRes = await postsCollection.doc(targetId).get().catch(() => null);
      const postData = postRes && postRes.data ? postRes.data : null;

      if (!postData) {
        return { code: 404, message: 'post not found' };
      }

      await postsCollection.doc(targetId).remove();

      try {
        await db.collection('comments')
          .where({ postId: targetId })
          .remove();
      } catch (error) {
        console.warn('delete comments after post deletion failed', error);
      }

      return {
        code: 0,
        message: 'ok',
        data: {
          id: targetId
        }
      };
    }

    const listRes = await postsCollection
      .orderBy('createdAt', 'desc')
      .skip(safeOffset)
      .limit(safeLimit)
      .get();

    const hydrated = await appendTempImageUrls(listRes.data || [], [COVER_FILE_ID]);
    const filtered = (hydrated.posts || [])
      .filter(post => !shouldHidePost(post))
      .map((post) => ({
        ...sanitizePostDoc(post),
      likes: filterLikesForUser(normalizeLikes(post.likes), OPENID)
      }));
    return {
      code: 0,
      message: 'ok',
      data: filtered,
      hasMore: filtered.length >= safeLimit,
      nextOffset: safeOffset + filtered.length,
      tempUrlReady: true,
      coverImageUrl: hydrated.urlMap[COVER_FILE_ID] || fileIdToPublicUrl(COVER_FILE_ID)
    };
  } catch (error) {
    if (String(error.message || '').includes('not exist')) {
      return { code: 404, message: 'collection not exists' };
    }
    return { code: 500, message: error.message || 'unknown error' };
  }
};

