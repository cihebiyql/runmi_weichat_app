# Social Circle - 社交圈小程序

一个类似微信朋友圈的精美社交动态分享小程序,采用柔和粉色主题设计,提供动态发布、评论互动、个人主页等功能。

## ✨ 项目特色

### 设计风格
- **美学方向**: Soft/pastel + Luxury/refined - 柔和粉色系搭配精致细节
- **色彩方案**:
  - 主色: `#FF6B9D` (柔和玫瑰粉)
  - 辅助色: `#C44569` (深玫瑰红)
  - 背景色: `#FFF5F7` (极浅粉白)
- **字体选择**: PingFang SC (苹果苹方)
- **布局策略**: 流式瀑布流布局 + 卡片悬浮效果 + 非对称间距

### 核心功能
1. **动态流页面** - 瀑布流展示好友动态,支持多图/单图/链接卡片
2. **发布页面** - 多媒体内容发布(文字/图片/链接/位置)
3. **详情页面** - 动态详情展示,支持评论和回复
4. **个人主页** - 用户信息展示,动态网格管理

## 📁 项目结构

```
miniprogram/
├── pages/
│   ├── timeline/          # 动态流页面
│   │   ├── timeline.wxml
│   │   ├── timeline.wxss
│   │   ├── timeline.js
│   │   └── timeline.json
│   ├── publish/           # 发布页面
│   │   ├── publish.wxml
│   │   ├── publish.wxss
│   │   ├── publish.js
│   │   └── publish.json
│   ├── detail/            # 详情页面
│   │   ├── detail.wxml
│   │   ├── detail.wxss
│   │   ├── detail.js
│   │   └── detail.json
│   └── profile/           # 个人主页
│       ├── profile.wxml
│       ├── profile.wxss
│       ├── profile.js
│       └── profile.json
├── images/
│   └── tab/               # TabBar图标资源
├── app.js                 # 应用入口
├── app.json              # 全局配置
├── app.wxss              # 全局样式
└── sitemap.json          # 索引配置
```

## 🎨 UI 设计规范

### 颜色变量 (app.wxss)
```css
--primary-color: #FF6B9D;      /* 主色 */
--secondary-color: #C44569;    /* 辅助色 */
--bg-color: #FFF5F7;           /* 背景色 */
--text-color: #2D3436;         /* 文字色 */
--border-color: #FFD6E7;       /* 边框色 */
```

### 设计元素
- **圆角**: 统一使用 20rpx 圆角
- **阴影**: 柔和阴影效果,卡片悬浮感
- **渐变**: 135deg 线性渐变(主色 → 辅助色)
- **图标**: 使用 Icons8 专业图标库

## 🚀 快速开始

### 环境要求
- 微信开发者工具 (最新稳定版)
- 小程序基础库版本: latest
- CloudBase 云开发环境 (可选)

### 本地运行

1. **打开项目**
   ```bash
   # Windows
   "C:\Program Files (x86)\Tencent\微信web开发者工具\cli.bat" open --project "项目根目录路径"
   
   # macOS
   /Applications/wechatwebdevtools.app/Contents/MacOS/cli open --project "/path/to/project"
   ```

2. **配置 AppID**
   - 打开 `project.config.json`
   - 将 `"appid": "touristappid"` 修改为你的小程序 AppID
   - 或使用测试号进行开发

3. **编译运行**
   - 在微信开发者工具中点击"编译"
   - 选择"真机调试"进行真机预览

### 云开发集成 (可选)

如果需要使用 CloudBase 云开发功能:

1. **开通云开发**
   - 在微信开发者工具中点击"云开发"
   - 创建云开发环境

2. **配置环境ID**
   ```javascript
   // miniprogram/app.js
   wx.cloud.init({
     env: 'your-env-id',  // 替换为你的环境ID
     traceUser: true
   });
   ```

3. **部署云函数** (如需要)
   ```bash
   # 右键云函数目录,选择"上传并部署"
   ```

## 📱 功能说明

### 1. 动态流 (Timeline)
- ✅ 顶部搜索栏
- ✅ 瀑布流卡片布局
- ✅ 多图/单图/链接展示
- ✅ 点赞/评论/分享功能
- ✅ 下拉刷新 + 上拉加载

### 2. 发布动态 (Publish)
- ✅ 富文本内容输入
- ✅ 图片上传(最多9张)
- ✅ 添加链接
- ✅ 位置信息
- ✅ 可见性设置(公开/好友/私密)

### 3. 动态详情 (Detail)
- ✅ 完整动态内容展示
- ✅ 图片预览
- ✅ 评论列表
- ✅ 评论回复(嵌套显示)
- ✅ 点赞互动
- ✅ 分享功能

### 4. 个人主页 (Profile)
- ✅ 用户信息展示
- ✅ 数据统计(动态/关注/粉丝/获赞)
- ✅ 功能菜单(收藏/历史/草稿/设置)
- ✅ 动态网格展示
- ✅ 筛选功能(全部/图片/链接)

## 🔧 技术栈

- **框架**: 微信小程序原生框架
- **云服务**: CloudBase (可选)
- **图标库**: Icons8
- **图片服务**: Unsplash
- **CSS**: 原生 WXSS + CSS Variables

## 📝 开发说明

### 页面配置
所有页面均已配置完整的 `.json` 配置文件:
- `navigationBarTitleText`: 导航栏标题
- `enablePullDownRefresh`: 下拉刷新
- `backgroundColor`: 页面背景色

### 数据模拟
当前版本使用本地模拟数据,实际开发时需要:
1. 集成 CloudBase 云数据库
2. 创建数据集合(posts, comments, users)
3. 替换页面中的模拟数据为云函数调用

### 图标资源
TabBar 图标已下载至 `miniprogram/images/tab/`:
- `timeline.png` / `timeline-active.png` - 动态
- `publish.png` / `publish-active.png` - 发布
- `profile.png` / `profile-active.png` - 我的

## 🚀 部署信息

- **云开发环境**: `cloud1-2g03b7kc5ac8bbb8`
- **云函数**: `comments`, `getOpenId`
- **说明**: 云函数已通过 CloudBase 工具部署/更新

## 🎯 待优化功能


- [ ] 集成 CloudBase 云数据库
- [ ] 实现真实的用户认证
- [ ] 图片上传到云存储
- [ ] 评论实时同步
- [ ] 消息推送通知
- [ ] 搜索功能完善
- [ ] 动态草稿保存
- [ ] 内容审核机制

## 📄 许可证

MIT License

## 👨‍💻 作者

CodeBuddy AI

---

**注意**: 本项目为演示版本,使用了模拟数据。在生产环境使用前,请完善后端逻辑和数据安全措施。
