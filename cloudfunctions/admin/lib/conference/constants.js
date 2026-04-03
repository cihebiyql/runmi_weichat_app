const CONFERENCE_COLLECTIONS = {
  tickets: 'conference_tickets',
  whitelist: 'conference_whitelist',
  importBatches: 'conference_import_batches'
};

const PHONE_ALIASES = [
  'phone',
  '手机号',
  '手机号码',
  '联系电话',
  '电话',
  '联系方式'
];

const NAME_ALIASES = [
  'name',
  '姓名',
  '联系人',
  '购票人',
  '嘉宾姓名'
];

const TICKET_FIELD_ALIASES = {
  phone: PHONE_ALIASES,
  name: NAME_ALIASES,
  ticketType: ['ticketType', '票种', '票类型', '票务类型', '票型'],
  ticketNo: ['ticketNo', '票号', '票券号', '门票号', '订单号'],
  seatNo: ['seatNo', '座位号', '座位'],
  orderSource: ['orderSource', '订单来源', '来源'],
  groupKey: ['groupKey', '分组标识', '分组', '组别'],
  status: ['status', '状态'],
  remark: ['remark', '备注']
};

const WHITELIST_FIELD_ALIASES = {
  phone: PHONE_ALIASES,
  name: NAME_ALIASES,
  identityType: ['identityType', '身份类型', '证件类型', '名单类型', '白名单类型'],
  seatNo: ['seatNo', '座位号', '座位'],
  status: ['status', '状态'],
  remark: ['remark', '备注']
};

const TICKET_REQUIRED_FIELDS = ['phone', 'name', 'ticketType', 'ticketNo'];
const WHITELIST_REQUIRED_FIELDS = ['phone', 'name', 'identityType'];

module.exports = {
  CONFERENCE_COLLECTIONS,
  PHONE_ALIASES,
  NAME_ALIASES,
  TICKET_FIELD_ALIASES,
  WHITELIST_FIELD_ALIASES,
  TICKET_REQUIRED_FIELDS,
  WHITELIST_REQUIRED_FIELDS
};
