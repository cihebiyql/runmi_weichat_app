# 组件分类速查（按官方组件分类，非穷尽）

## 视图容器
- view
- scroll-view
- swiper
- movable-area / movable-view
- cover-view / cover-image

## 基础内容
- text
- icon
- rich-text
- progress

## 表单与输入
- button
- form
- input
- textarea
- checkbox
- radio
- switch
- slider
- picker / picker-view
- label

## 导航
- navigator

## 媒体
- image
- video
- camera
- live-player
- live-pusher

## 地图与画布
- map
- canvas

## 开放能力
- open-data
- official-account
- contact-button
- web-view
- ad（需资质）

# 业务方向常用组件（速查）
## 电商/交易
- 商品列表: view/image/text/button
- 规格/下单: form/picker/input/radio/checkbox
- 订单状态: progress/rich-text

## 内容/社区/资讯
- 信息流卡片: view/image/text/rich-text
- 轮播: swiper
- 互动: button/form/input

## 到店/本地服务
- 位置展示: map
- 预约/到店: form/input/picker

## 教育/课程
- 视频/音频: video, audio(通过 API 控制)
- 课表: view/scroll-view

## 工具/效率
- 扫码/录入: form/input/textarea
- 文件预览: web-view（需白名单）

# 示例 WXML
## 商品列表卡片
```xml
<view class="card" wx:for="{{items}}" wx:key="id">
  <image class="cover" src="{{item.cover}}" mode="aspectFill" />
  <view class="meta">
    <text class="title">{{item.title}}</text>
    <text class="price">￥{{item.price}}</text>
  </view>
  <button size="mini" data-id="{{item.id}}" bindtap="onBuy">购买</button>
</view>
```

## 表单提交
```xml
<form bindsubmit="onSubmit">
  <input name="name" placeholder="姓名" />
  <input name="phone" placeholder="手机号" />
  <button formType="submit">提交</button>
</form>
```

# 注意事项
- 长列表使用 wx:for 并配置 wx:key，必要时分页加载。
- web-view 需配置业务域名白名单。
- open-data/official-account/contact-button 等组件需满足平台条件与审核要求。
