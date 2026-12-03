<template>
  <view>
    <navigator url="/pages/index/index">默认打开 tabBar</navigator>
    <navigator url="/pages/user/user" open-type="redirect">redirect 到 tabBar</navigator>
    <navigator url="/pages/detail/detail" open-type="switchTab">switchTab 到非 tab</navigator>
    <navigator url="/pages/user/user?id=1" open-type="switchTab">switchTab 带参</navigator>
    <navigator url="/pages/index/index?from=x" open-type="reLaunch">reLaunch tab 带参</navigator>
    <navigator url="/pages/missing/missing">未注册页面</navigator>
    <navigator url="/pages/detail/detail.vue">带 vue 后缀</navigator>
  </view>
</template>
<script>
export default {
  methods: {
    go() {
      uni.navigateTo({ url: '/pages/index/index' });
      uni.redirectTo({ url: '/pages/user/user' });
      uni.switchTab({ url: '/pages/detail/detail' });
      uni.switchTab({ url: '/pages/user/user?id=1' });
      uni.reLaunch({ url: '/pages/index/index?from=home' });
      wx.navigateTo({ url: '/pages/no-such/page' });
      uni.switchTab({ url: '/pages/user/user?id=' + id });
      uni.switchTab({ url: `/pages/user/user?id=${id}` });
    }
  }
}
</script>
