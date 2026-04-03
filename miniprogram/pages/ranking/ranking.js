Page({
  data: {
    activeTab: 1,
    tabs: [
      { id: 1, name: '日榜' },
      { id: 2, name: '周榜' },
      { id: 3, name: '月榜' }
    ],
    topThree: [
      {
        rank: 1,
        id: 1,
        name: 'Sarah Johnson',
        avatar: 'https://i.pravatar.cc/150?img=5',
        sales: '125,680',
        commission: '18,852'
      },
      {
        rank: 2,
        id: 2,
        name: 'Michael Chen',
        avatar: 'https://i.pravatar.cc/150?img=12',
        sales: '98,540',
        commission: '14,781'
      },
      {
        rank: 3,
        id: 3,
        name: 'Emma Davis',
        avatar: 'https://i.pravatar.cc/150?img=9',
        sales: '87,320',
        commission: '13,098'
      }
    ],
    otherRankings: [
      {
        rank: 4,
        id: 4,
        name: 'David Wilson',
        avatar: 'https://i.pravatar.cc/150?img=13',
        sales: '76,450',
        commission: '11,468'
      },
      {
        rank: 5,
        id: 5,
        name: 'Lisa Anderson',
        avatar: 'https://i.pravatar.cc/150?img=16',
        sales: '68,230',
        commission: '10,235'
      },
      {
        rank: 6,
        id: 6,
        name: 'James Taylor',
        avatar: 'https://i.pravatar.cc/150?img=33',
        sales: '59,810',
        commission: '8,972'
      },
      {
        rank: 7,
        id: 7,
        name: 'Sophia Martinez',
        avatar: 'https://i.pravatar.cc/150?img=20',
        sales: '52,340',
        commission: '7,851'
      },
      {
        rank: 8,
        id: 8,
        name: 'Robert Brown',
        avatar: 'https://i.pravatar.cc/150?img=15',
        sales: '48,920',
        commission: '7,338'
      }
    ]
  },

  onLoad() {
    // 页面加载
  },

  onTabChange(e) {
    const id = e.currentTarget.dataset.id;
    this.setData({
      activeTab: id
    });
  },

  onUserTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.showToast({
      title: `查看达人 ${id} 详情`,
      icon: 'none'
    });
  }
});
