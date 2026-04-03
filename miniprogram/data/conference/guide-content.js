const guideContent = {
  title: '大会指南',
  announcements: [
    {
      announcementKey: 'event-date-location',
      title: '2026年5月16日，上海影城·杜比厅',
      content: '活动地址为上海市长宁区新华路160号番禺路口，请提前确认行程安排。',
      sort: 10,
      status: 'published'
    },
    {
      announcementKey: 'schedule-window',
      title: '入场时间 08:00-09:00，课程时间 09:00-17:00',
      content: '建议至少提前30分钟到场，预留签到与核验时间。',
      sort: 20,
      status: 'published'
    },
    {
      announcementKey: 'ticket-qr',
      title: '购票二维码是唯一入场凭证',
      content: '电子票券仅可使用一次，请妥善保管，不要转发截图。',
      sort: 30,
      status: 'published'
    },
    {
      announcementKey: 'notice-channel',
      title: '通知以短信和订单页为主，不会主动加微信或拉群',
      content: '如需微信通知，请主动联系年中大课小师妹；相关入口信息当前仍待补充。',
      sort: 40,
      status: 'published'
    }
  ],
  sections: [
    {
      sectionKey: 'conference-info',
      title: '大会信息',
      content: '先确认课程形式、票种差异与年中大课的基本安排。',
      sort: 10,
      status: 'published',
      items: [
        {
          itemKey: 'event-format',
          title: '课程形式',
          content: '本次为2026年5月16日在上海影城·杜比厅举行的线下闭门课程。',
          sort: 10,
          status: 'published'
        },
        {
          itemKey: 'course-difference',
          title: '与年度演讲的区别',
          content: '年中大课时长6小时，年度演讲时长4小时；年中大课不提供课后逐字稿，年度演讲为线上线下同步直播。',
          sort: 20,
          status: 'published'
        },
        {
          itemKey: 'ticket-types',
          title: '票种差异',
          content: '不同票种对应不同座区与权益，最终以购票页与出票结果为准。',
          sort: 30,
          status: 'published'
        },
        {
          itemKey: 'vip-session',
          title: '尊享席位说明',
          content: '尊享席位票包含全天课程及课后专属私享会；私享会席位有限，如未达最低开班要求将取消该环节并退还差价。',
          sort: 40,
          status: 'published'
        }
      ]
    },
    {
      sectionKey: 'admission-instructions',
      title: '入场说明',
      content: '这一组集中说明电子票券、查票路径、座位查询与转赠规则。',
      sort: 20,
      status: 'published',
      items: [
        {
          itemKey: 'ticket-proof',
          title: '入场凭证',
          content: '购票二维码就是电子票券，也是唯一入场凭证，现场凭二维码核验入场。',
          sort: 10,
          status: 'published'
        },
        {
          itemKey: 'order-channel',
          title: '不同渠道的查票路径',
          content: '直播间或视频号下单请到润米商城查看二维码；其他渠道下单可直接在订单里查看。',
          sort: 20,
          status: 'published'
        },
        {
          itemKey: 'seat-release',
          title: '出票与查座时间',
          content: '预售期间暂不支持在线选座；活动开始前两周正式出票，并开放自助查票和座位查询。',
          sort: 30,
          status: 'published'
        },
        {
          itemKey: 'adjacent-seat',
          title: '连座规则',
          content: '同一订单的多张门票默认安排连座，分开下单则无法保证座位相邻。',
          sort: 40,
          status: 'published'
        },
        {
          itemKey: 'transfer-rule',
          title: '转赠规则',
          content: '门票可转赠一次，但正式出票后无法再次转赠；早鸟票结束即正式出票，非不可抗力也无法退款。',
          sort: 50,
          status: 'published'
        }
      ]
    },
    {
      sectionKey: 'transport-accommodation',
      title: '交通住宿',
      content: '这一组只保留到场路线、午餐与停车建议，以及周边酒店参考。',
      sort: 30,
      status: 'published',
      items: [
        {
          itemKey: 'metro-route',
          title: '地铁路线',
          content: '地铁10号线/11号线交通大学站约600米可达，步行约5分钟。',
          sort: 10,
          status: 'published'
        },
        {
          itemKey: 'airport-station',
          title: '机场与火车站参考',
          content: '虹桥机场约14公里40分钟，浦东机场约56公里80分钟；上海站约7公里30分钟，虹桥火车站约14公里40分钟。',
          sort: 20,
          status: 'published'
        },
        {
          itemKey: 'lunch-arrangement',
          title: '午餐安排',
          content: '本次活动不提供餐饮，午餐请同学们自行解决。',
          sort: 30,
          status: 'published'
        },
        {
          itemKey: 'parking-tip',
          title: '停车建议',
          content: '上海影城停车位较少，建议优先乘坐公共交通前往。',
          sort: 40,
          status: 'published'
        },
        {
          itemKey: 'hotel-reference',
          title: '周边酒店参考',
          content: '可参考上海银星皇冠假日酒店、安和花园酒店、秋果酒店、宜必思酒店、科伦酒店、曼福酒店与亚朵X酒店。',
          sort: 50,
          status: 'published'
        }
      ]
    },
    {
      sectionKey: 'invoice-refund',
      title: '发票与退款',
      content: '这一组集中说明退款时间线、不可抗力规则与发票开具路径。',
      sort: 40,
      status: 'published',
      items: [
        {
          itemKey: 'refund-before-0508',
          title: '早鸟期退款规则',
          content: '2026年5月8日之前为早鸟期，支持七天无理由退款；超过七天无理由退款需扣除10%手续费。',
          sort: 10,
          status: 'published'
        },
        {
          itemKey: 'refund-after-0508',
          title: '5月8日之后的退款规则',
          content: '2026年5月8日之后不可退款。',
          sort: 20,
          status: 'published'
        },
        {
          itemKey: 'force-majeure',
          title: '不可抗力说明',
          content: '如因不可抗力导致活动延期或取消，主办方将第一时间通知并全额退票。',
          sort: 30,
          status: 'published'
        },
        {
          itemKey: 'invoice-window',
          title: '发票开具时间',
          content: '统一开具电子增值税发票，支持普票或专票，并在活动结束后的14天内发送到填写的邮箱。',
          sort: 40,
          status: 'published'
        },
        {
          itemKey: 'invoice-entry',
          title: '发票填写入口',
          content: '常规订单可直接在订单页填写；直播间下单请进入润米商城 -> 我的 -> 我的订单。如遗漏填写，后续仍可补填。',
          sort: 50,
          status: 'published'
        }
      ]
    }
  ],
  serviceLinks: [
    {
      linkKey: 'order-page',
      title: '订单页处理事项',
      content: '常规订单可在订单页查看二维码、补填发票信息与核对购票信息。',
      sort: 10,
      status: 'published'
    },
    {
      linkKey: 'runmi-mall',
      title: '润米商城路径',
      content: '直播间或视频号下单请进入润米商城查看二维码与订单信息。',
      sort: 20,
      status: 'published'
    },
    {
      linkKey: 'wechat-service-placeholder',
      title: '小师妹服务入口',
      content: '如需微信通知或特殊协助，可联系年中大课小师妹；专属服务号与二维码待补充。',
      sort: 30,
      status: 'published'
    }
  ]
};

module.exports = guideContent;
