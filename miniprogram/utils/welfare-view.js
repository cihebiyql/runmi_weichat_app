function buildWelfareViewModel(payload = {}) {
  const items = Array.isArray(payload.items)
    ? payload.items.filter((item) => item && item.status !== 'draft')
    : [];

  return {
    title: payload.title || '进化岛福利',
    items: items
      .sort((left, right) => {
        const leftSort = Number(left && left.sort) || 0;
        const rightSort = Number(right && right.sort) || 0;
        return leftSort - rightSort;
      })
      .map((item) => {
        const safeItem = item && typeof item === 'object' ? item : {};
        const claimed = Boolean(safeItem.claimed);
        const isOpen = safeItem.isOpen !== false;
        const buttonState = claimed ? 'claimed' : isOpen === false ? 'pending' : 'claim';

        return {
          ...safeItem,
          buttonState,
          buttonDisabled: buttonState !== 'claim',
          buttonText: buttonState === 'claimed'
            ? '已领取'
            : buttonState === 'pending'
              ? (safeItem.pendingText || '即将开放')
              : (safeItem.actionText || '立即领取')
        };
      })
  };
}

module.exports = {
  buildWelfareViewModel
};
