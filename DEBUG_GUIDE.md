# 🔍 调试指南 - 看不到帖子列表?

## 问题诊断

如果您只看到封面部分"Evolution takes time.",看不到下方的帖子列表,请按以下步骤排查:

---

## 步骤 1: 确认页面已滚动

### 现象:
```
┌─────────────────────────┐
│   [背景图]              │  ← 您可能停在这里
│                         │
│   刘润                  │
│   Evolution takes time. │
└─────────────────────────┘
    ⬇️ 需要向下滚动 ⬇️
```

### 解决方法:
**在模拟器或真机上向下滚动页面**,帖子列表在封面下方。

---

## 步骤 2: 检查控制台

### 打开微信开发者工具控制台:
1. 点击底部"Console"标签
2. 查看是否有错误信息

### 常见错误:

#### 错误 1: `Cannot read property 'sort' of undefined`
**原因**: JSON 文件加载失败

**解决**:
```javascript
// 检查 timeline.js 第 30 行
url: '/data/posts.json',  // 确认这个路径

// 如果报错,改为:
url: 'https://你的云存储域名/posts.json',
```

#### 错误 2: `Component is not found`
**原因**: 组件未正确注册

**解决**:
检查 `miniprogram/pages/timeline/timeline.json`:
```json
{
  "usingComponents": {
    "post-item": "/components/post-item/post-item"  // 确认这行存在
  }
}
```

#### 错误 3: 404 Not Found
**原因**: 数据文件路径错误

**解决**:
确认文件存在: `miniprogram/data/posts.json`

---

## 步骤 3: 检查数据加载

### 在 `timeline.js` 添加调试代码:

```javascript
// 第 39 行后添加:
console.log('📊 加载的数据:', sortedPosts);
console.log('📊 数据条数:', sortedPosts.length);

this.setData({
  postsList: sortedPosts,
  loading: false
});
```

### 在控制台查看:
```
📊 加载的数据: Array(6)
📊 数据条数: 6
```

如果看到这个输出,说明数据加载成功,只是您需要向下滚动查看。

---

## 步骤 4: 检查组件渲染

### 在 `timeline.wxml` 添加调试信息:

```xml
<!-- 第 11 行前添加: -->
<view style="background: yellow; padding: 20rpx;">
  📊 数据条数: {{postsList.length}}
</view>

<!-- 动态列表 -->
<view class="posts-container">
  <block wx:for="{{postsList}}" wx:key="id">
    <view style="background: lightblue; padding: 10rpx; margin: 10rpx;">
      测试: {{item.year}} - {{item.content}}
    </view>
    <post-item postData="{{item}}"></post-item>
  </block>
</view>
```

### 期望看到:
```
📊 数据条数: 6

测试: 2016 - 在世界的尽头...
[帖子组件]

测试: 2017 - 今天,进化岛正式开岛...
[帖子组件]

...
```

---

## 步骤 5: 强制刷新

### 方法 1: 编译器刷新
1. 点击微信开发者工具顶部"编译"按钮
2. 或按快捷键 `Ctrl+B` (Windows) / `Cmd+B` (Mac)

### 方法 2: 清除缓存
1. 顶部菜单 → 工具 → 清除缓存
2. 勾选"清除数据缓存"
3. 点击"确定"
4. 重新编译

### 方法 3: 重启工具
1. 完全关闭微信开发者工具
2. 重新打开项目

---

## 步骤 6: 验证组件文件

### 检查文件是否存在:
```
miniprogram/
├── components/
│   ├── post-item/
│   │   ├── post-item.wxml  ✅ 必须存在
│   │   ├── post-item.wxss  ✅ 必须存在
│   │   ├── post-item.js    ✅ 必须存在
│   │   └── post-item.json  ✅ 必须存在
```

### 检查 `post-item.json`:
```json
{
  "component": true,
  "usingComponents": {}
}
```

**如果缺少此文件,创建它!**

---

## 步骤 7: 查看完整页面结构

### 在控制台执行:
```javascript
const pages = getCurrentPages();
const currentPage = pages[pages.length - 1];
console.log('当前页面数据:', currentPage.data);
```

### 期望输出:
```javascript
{
  loading: false,
  coverData: { ... },
  postsList: [
    { id: 1, year: "2016", ... },
    { id: 2, year: "2017", ... },
    // ... 共 6 条
  ],
  ctaLinks: { ... }
}
```

---

## 快速测试页面

### 创建简化版测试页面:

在 `timeline.wxml` 第 11-15 行临时替换为:

```xml
<!-- 简化测试版本 -->
<view class="posts-container">
  <view wx:for="{{postsList}}" wx:key="id" style="border: 2rpx solid red; padding: 20rpx; margin: 20rpx;">
    <text>年份: {{item.year}}</text>
    <text>日期: {{item.date}}</text>
    <text>内容: {{item.content}}</text>
  </view>
</view>
```

如果能看到这些文字,说明数据加载成功,问题出在 `post-item` 组件。

---

## 常见解决方案

### ✅ 解决方案 1: 确保向下滚动
很多时候只是需要滚动页面!封面占满屏幕,帖子列表在下方。

### ✅ 解决方案 2: 检查 timeline.json
```json
{
  "usingComponents": {
    "cover": "/components/cover/cover",
    "post-item": "/components/post-item/post-item",
    "cta-footer": "/components/cta-footer/cta-footer"
  }
}
```

### ✅ 解决方案 3: 重新编译
点击"编译"按钮,或 `Ctrl+B` / `Cmd+B`

### ✅ 解决方案 4: 检查数据路径
确认 `miniprogram/data/posts.json` 存在

### ✅ 解决方案 5: 查看真机
有时模拟器显示有问题,扫码在真机上查看

---

## 预期效果

### 完整页面应该是这样的:

```
┌─────────────────────────────┐
│ [加拉帕戈斯背景图]           │
│                             │  ← 封面组件
│ 刘润                        │
│ Evolution takes time.       │
├─────────────────────────────┤
│ [头像] 刘润                 │
│        在世界的尽头...      │  ← 第1条帖子
│        [图片]              │
│        2016年10月5日        │
├─────────────────────────────┤
│ [头像] 刘润                 │
│        今天,进化岛正式...   │  ← 第2条帖子
│        [图片]              │
│        2017年1月8日         │
├─────────────────────────────┤
│        ... 更多帖子 ...     │
├─────────────────────────────┤
│ [我是老岛民] [我是新朋友]   │  ← CTA按钮
└─────────────────────────────┘
```

---

## 截图分享

如果问题依然存在,请提供:

1. **微信开发者工具完整截图**
   - 包含模拟器和控制台

2. **控制台错误信息**
   - Console 标签的红色错误

3. **Network 标签**
   - 查看 `posts.json` 是否成功加载

---

## 紧急方案: 直接写死数据

如果 JSON 加载有问题,可以临时在 `timeline.js` 中直接写数据:

```javascript
onLoad() {
  // 临时方案:直接写死数据
  this.setData({
    postsList: [
      {
        id: 1,
        year: "2016",
        date: "2016年10月5日",
        content: "测试内容...",
        images: [],
        likes: ["测试"],
        comments: []
      }
    ],
    loading: false
  });
}
```

如果这样能看到,说明是 JSON 加载路径问题。

---

## 联系支持

如果以上步骤都无法解决,请提供:

- 开发者工具版本: _______
- 基础库版本: _______
- 操作系统: _______
- 完整错误信息: _______
- 截图: _______

---

**最后更新**: 2026年2月3日  
**文档版本**: v1.0
