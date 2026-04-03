Page({
  data: {
    activeFilter: 1,
    filters: [
      { id: 1, name: '昨天' },
      { id: 2, name: '今天' },
      { id: 3, name: '近7日' },
      { id: 4, name: '近30日' },
      { id: 5, name: '本月' },
      { id: 6, name: '上月' },
      { id: 7, name: '自定义' }
    ],
    stats: [
      { label: '全部销售额', value: '6,934.74', unit: '' },
      { label: '全部单数', value: '256', unit: '' },
      { label: '全部佣金', value: '713.77', unit: '' },
      { label: '有效销售额', value: '6,719.83', unit: '' },
      { label: '有效单数', value: '254', unit: '' },
      { label: '有效佣金', value: '696.19', unit: '' }
    ],
    orders: [
      {
        id: 1,
        userName: 'Kristin Watson',
        avatar: 'https://i.pravatar.cc/100?img=1',
        time: '2023-12-26 14:25:22 付款',
        status: 'paid',
        statusText: '订单已支付',
        productName: '纳宝帝nabatil巧克力威化饼干',
        productImage: 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?w=200',
        amount: '26.46',
        commissionRate: 10,
        income: '2.65'
      },
      {
        id: 2,
        userName: 'Cody Fisher',
        avatar: 'https://i.pravatar.cc/100?img=2',
        time: '2023-12-26 13:15:10 付款',
        status: 'unpaid',
        statusText: '订单未支付',
        productName: '家用台式电脑桌书简约现代办公用卧室学生学习写字桌',
        productImage: 'https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?w=200',
        amount: '158.00',
        commissionRate: 15,
        income: '23.70'
      },
      {
        id: 3,
        userName: 'Dianne Russell',
        avatar: 'https://i.pravatar.cc/100?img=3',
        time: '2023-12-26 12:08:45 付款',
        status: 'paid',
        statusText: '订单已支付',
        productName: '无线蓝牙耳机降噪入耳式运动耳机',
        productImage: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=200',
        amount: '89.90',
        commissionRate: 12,
        income: '10.79'
      }
    ]
  },

  onLoad() {
    // 页面加载
  },

  onFilterChange(e) {
    const id = e.currentTarget.dataset.id;
    this.setData({
      activeFilter: id
    });
    
    if (id === 7) {
      wx.showToast({
        title: '自定义日期选择开发中',
        icon: 'none'
      });
    }
  }
});
