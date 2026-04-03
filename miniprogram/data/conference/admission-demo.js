const admissionFallback = {
  label: '如需人工协助',
  hint: '请核对购票手机号，或联系年中大课小师妹处理'
};

const admissionDemoRecords = [
  {
    phone: '13800001234',
    name: '示例学员',
    ticketType: '单人票（早鸟）',
    seatNo: '2排08座',
    remark: '示例入场记录'
  },
  {
    phone: '13900004567',
    name: '示例学员',
    ticketType: '双人票（主票）',
    seatNo: '5排12座',
    remark: '请与同行票同时核验'
  },
  {
    phone: '13900004567',
    name: '示例学员',
    ticketType: '双人票（同行）',
    seatNo: '5排13座',
    remark: '请与主票同行入场'
  }
];

module.exports = {
  admissionFallback,
  admissionDemoRecords
};
