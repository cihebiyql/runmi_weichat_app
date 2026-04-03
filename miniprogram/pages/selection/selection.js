Page({
  data: {
    activeCategory: 1,
    categories: [
      { id: 1, name: '全部' },
      { id: 2, name: '数码家电' },
      { id: 3, name: '美妆个护' },
      { id: 4, name: '食品饮料' },
      { id: 5, name: '服饰鞋包' },
      { id: 6, name: '家居生活' },
      { id: 7, name: '运动户外' }
    ],
    products: [
      {
        id: 1,
        title: '无线蓝牙耳机TWS降噪入耳式',
        image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400',
        price: '89.90',
        sales: '1.2万',
        commission: 12,
        tags: ['爆款', '包邮']
      },
      {
        id: 2,
        title: '智能手表运动手环健康监测',
        image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400',
        price: '199.00',
        sales: '8566',
        commission: 18,
        tags: ['新品', '热销']
      },
      {
        id: 3,
        title: '便携式榨汁机迷你果汁机',
        image: 'https://images.unsplash.com/photo-1570831739435-6601aa3fa4fb?w=400',
        price: '59.90',
        sales: '5432',
        commission: 15,
        tags: ['包邮']
      },
      {
        id: 4,
        title: '多功能收纳箱整理箱',
        image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400',
        price: '39.90',
        sales: '3210',
        commission: 10,
        tags: ['爆款']
      },
      {
        id: 5,
        title: '护肤套装补水保湿面霜',
        image: 'https://images.unsplash.com/photo-1556228578-0d85b1a4d571?w=400',
        price: '128.00',
        sales: '6789',
        commission: 20,
        tags: ['新品', '包邮']
      },
      {
        id: 6,
        title: '运动鞋男女跑步鞋透气网面',
        image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400',
        price: '168.00',
        sales: '4567',
        commission: 16,
        tags: ['热销']
      }
    ]
  },

  onLoad() {
    // 页面加载
  },

  onSearch() {
    wx.showToast({
      title: '搜索功能开发中',
      icon: 'none'
    });
  },

  onCategoryChange(e) {
    const id = e.currentTarget.dataset.id;
    this.setData({
      activeCategory: id
    });
  },

  onProductTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.showToast({
      title: `查看商品 ${id}`,
      icon: 'none'
    });
  }
});
