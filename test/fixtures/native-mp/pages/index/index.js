Page({
  go() {
    wx.navigateTo({ url: '/pages/detail/detail' });
    wx.switchTab({ url: '/pages/user/user' });
  }
});
