Page({
  onShow() {
    this.updateTabBarSelection(1);
  },

  updateTabBarSelection(selected) {
    if (typeof this.getTabBar !== 'function') return;
    const tabBar = this.getTabBar();
    if (!tabBar || typeof tabBar.setData !== 'function') return;
    tabBar.setData({ selected });
  }
});
