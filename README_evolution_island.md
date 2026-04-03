# 进化岛十周年互动小程序
## 《重返加拉帕戈斯》

一个模拟微信朋友圈样式的时间轴小程序,展示刘润老师和进化岛2016-2026年的心路历程。

---

## 📱 项目简介

### 核心特色
- **朋友圈UI**: 完全模拟微信朋友圈的视觉风格
- **时间轴体验**: 2016-2026年按时间正序展示
- **动态更新**: 通过更新JSON文件实现内容更新,无需重新发版
- **双按钮转化**: 老用户续费 + 新用户入会

### 技术栈
- **平台**: 微信小程序原生框架
- **组件化**: 自定义组件(Cover, Post-Item, CTA-Footer)
- **数据管理**: JSON文件 + 小程序data
- **样式**: WXSS + CSS Variables

---

## 📁 项目结构

```
miniprogram/
├── pages/
│   └── timeline/              # 主页面(时间轴)
│       ├── timeline.wxml
│       ├── timeline.wxss
│       ├── timeline.js
│       └── timeline.json
├── components/
│   ├── cover/                 # 顶部封面组件
│   ├── post-item/             # 单条动态组件
│   └── cta-footer/            # 底部转化按钮组件
├── data/
│   └── posts.json             # 动态内容数据文件
├── app.js                     # 小程序入口
├── app.json                   # 全局配置
├── app.wxss                   # 全局样式
└── project.config.json        # 项目配置
```

---

## 🚀 快速开始

### 1. 打开项目

**Windows**:
```bash
"C:\Program Files (x86)\Tencent\微信web开发者工具\cli.bat" open --project "项目根目录路径"
```

**macOS**:
```bash
/Applications/wechatwebdevtools.app/Contents/MacOS/cli open --project "/path/to/project"
```

### 2. 配置AppID

打开 `project.config.json`,修改appid:
```json
{
  "appid": "your-appid-here"
}
```

### 3. 编译预览

在微信开发者工具中点击"编译"即可预览效果。

---

## 📝 功能说明

### 1. 顶部封面区 (Cover Component)
- 加拉帕戈斯群岛背景图
- 刘润老师头像(圆形,白色边框)
- 昵称和签名展示

### 2. 动态列表 (Post-Item Component)
- **正序排列**: 2016年在最上,2026年在最下
- **多种布局**: 
  - 单图: 自适应大图
  - 多图: 九宫格布局
- **互动展示**: 预设点赞人名和评论
- **图片预览**: 点击图片可全屏查看

### 3. 底部转化区 (CTA-Footer Component)
- **左侧按钮**: 我是老岛民(归队8折)
- **右侧按钮**: 我是新朋友(立即登岛)
- 点击跳转到配置的链接(待配置)

---

## 🔧 配置说明

### 1. 更新动态内容

编辑 `miniprogram/data/posts.json`:

```json
[
  {
    "id": 1,
    "year": "2016",
    "date": "2016年10月5日",
    "content": "动态正文内容...",
    "images": ["图片URL1", "图片URL2"],
    "likes": ["点赞人1", "点赞人2"],
    "comments": [
      {
        "user": "评论者昵称",
        "text": "评论内容"
      }
    ]
  }
]
```

### 2. 配置转化链接

在 `miniprogram/pages/timeline/timeline.js` 中:

```javascript
ctaLinks: {
  oldUser: 'https://youzan.com/老用户续费链接',
  newUser: 'https://youzan.com/新用户购买链接'
}
```

### 3. 更换封面图和头像

在 `miniprogram/pages/timeline/timeline.js` 中:

```javascript
coverData: {
  backgroundImage: '背景图URL',
  avatar: '头像URL',
  nickname: '刘润',
  signature: 'Evolution takes time.'
}
```

---

## 📊 数据结构说明

### Post对象字段

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `id` | Number | ✅ | 唯一标识 |
| `year` | String | ✅ | 年份 |
| `date` | String | ✅ | 发布时间 |
| `content` | String | ✅ | 正文内容 |
| `images` | Array | ❌ | 图片URL数组 |
| `likes` | Array | ❌ | 点赞人名列表 |
| `comments` | Array | ❌ | 评论列表 |

### Comment对象字段

```json
{
  "user": "评论者昵称",
  "text": "评论内容",
  "link": "可选的跳转链接(阶段2推广评论使用)"
}
```

---

## 🎯 阶段2动态更新(2月22日后)

### 更新流程

1. **编辑数据**: 在 `posts.json` 末尾追加新动态
2. **上传文件**: 
   - 方式1: 直接上传到CloudBase云存储
   - 方式2: 重新发布小程序(携带新JSON文件)
3. **用户刷新**: 用户下拉刷新页面即可看到新内容

### 示例新增动态

```json
{
  "id": 7,
  "year": "2026",
  "date": "2026年2月23日 10:30",
  "content": "刚落地加拉帕戈斯,象龟还是老样子,但进化岛已经走过了10年。🌊",
  "images": ["https://example.com/day1.jpg"],
  "likes": [],
  "comments": [
    {
      "user": "进化岛小助手",
      "text": "👉 点击获取加拉帕戈斯限定礼包",
      "link": "https://youzan.com/limited-gift"
    }
  ]
}
```

---

## ✅ 开发检查清单

### 基础功能
- [x] timeline页面创建完成
- [x] cover组件开发完成
- [x] post-item组件开发完成
- [x] cta-footer组件开发完成
- [x] posts.json数据文件创建
- [x] 图片预览功能
- [x] 下拉刷新功能

### 待配置项
- [ ] 替换真实的封面背景图
- [ ] 替换真实的刘润老师头像
- [ ] 配置老用户续费链接
- [ ] 配置新用户购买链接
- [ ] 填充真实的动态内容数据
- [ ] 配置微信小程序AppID

### 待优化项
- [ ] 图片使用云存储URL
- [ ] 添加错误边界处理
- [ ] 性能优化(图片压缩/懒加载)
- [ ] 添加分享功能
- [ ] 添加埋点统计

---

## 📱 预览效果

当前版本已包含6条测试动态(2016-2026),展示了:
- 2016年: 加拉帕戈斯初访
- 2017年: 进化岛开岛
- 2018年: 首次线下大会
- 2020年: 疫情期间的坚持
- 2023年: 年度演讲
- 2026年: 重返加拉帕戈斯前夕

---

## 🐛 常见问题

### Q1: 数据加载失败?
**A**: 检查 `data/posts.json` 文件路径是否正确,JSON格式是否合法。

### Q2: 图片无法显示?
**A**: 确认图片URL可访问,且已在小程序后台配置download域名白名单。

### Q3: 按钮点击无响应?
**A**: 需要在 `cta-footer` 组件中配置实际的跳转链接,当前为测试状态。

### Q4: 如何更新内容不重新发版?
**A**: 将 `posts.json` 上传到CloudBase云存储,修改timeline.js中的请求URL为云存储URL。

---

## 📄 许可证

MIT License

---

## 👨‍💻 开发信息

- **项目名称**: 进化岛十周年互动小程序
- **开发日期**: 2026年2月
- **开发工具**: CodeBuddy AI
- **技术支持**: CloudBase云开发

---

**注意**: 当前版本使用测试数据和占位图片,生产环境请替换为真实素材和链接。
