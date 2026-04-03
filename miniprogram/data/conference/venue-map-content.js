const venueMapContent = {
  venueName: '上海影城·杜比剧场',
  address: '上海市长宁区新华路160号（番禺路路口）',
  latitude: 31.227646,
  longitude: 121.453743,
  scale: 16,
  tipText: '可拖动查看周边，详细导航请打开详细地图。',
  nearby: {
    status: 'ready',
    hintText: '',
    sections: [
      {
        key: 'hotel',
        title: '附近酒店',
        items: [
          {
            name: '上生新所酒店',
            distanceText: '约 800 米',
            description: '适合外地学员提前抵达后入住。'
          },
          {
            name: '虹桥迎宾馆周边酒店带',
            distanceText: '约 1.3 公里',
            description: '房型更多，适合多天停留。'
          }
        ]
      },
      {
        key: 'parking',
        title: '附近停车',
        items: [
          {
            name: '上海影城停车场',
            distanceText: '约 120 米',
            description: '高峰时段车位紧张，建议尽早到场。'
          },
          {
            name: '番禺路周边社会停车点',
            distanceText: '步行 3-8 分钟',
            description: '可作为满位后的备用选择。'
          }
        ]
      },
      {
        key: 'transit',
        title: '附近地铁/交通点',
        items: [
          {
            name: '交通大学站',
            distanceText: '约 600 米',
            description: '地铁 10 号线 / 11 号线可达。'
          },
          {
            name: '新华路番禺路公交站',
            distanceText: '约 300 米',
            description: '适合地铁换乘后的短距离接驳。'
          }
        ]
      }
    ]
  }
};

module.exports = venueMapContent;
