Component({
  properties: {
    backgroundImage: {
      type: String,
      value: ''
    },
    avatar: {
      type: String,
      value: ''
    },
    nickname: {
      type: String,
      value: '\u5218\u6da6'
    },
    signature: {
      type: String,
      value: '\u6570\u5b66\u51fa\u8eab\uff0c\u5fae\u8f6f14\u5e74\uff0c\u4e00\u4e2a\u53ea\u4fe1\u5949\u5e95\u5c42\u903b\u8f91\u7684/n\u5546\u4e1a\u987e\u95ee'
    }
  },
  data: {
    signatureDisplay: ''
  },
  observers: {
    signature(value) {
      const text = String(value || '')
        .replace(/\\\\n/g, '\n')
        .replace(/\/n/g, '\n');
      this.setData({ signatureDisplay: text });
    }
  }
});
