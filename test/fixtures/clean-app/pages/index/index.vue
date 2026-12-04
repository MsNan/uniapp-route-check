<template>
  <view>
    <navigator url="/pages/detail/detail">详情</navigator>
    <navigator url="/pages/user/user" open-type="switchTab">我的</navigator>
    <navigator url="/pages/index/index" open-type="reLaunch">首页</navigator>
    <navigator url="../detail/detail?id=1">相对路径</navigator>
    <navigator :url="'/pages/about/about'">绑定字面量</navigator>
    <navigator :url="'/pages/detail/detail?item=' + encodeURIComponent(JSON.stringify(item))">官方编码示例</navigator>
    <web-view src="https://example.com"></web-view>
  </view>
</template>
<script>
export default {
  methods: {
    go() {
      uni.navigateTo({ url: '/pages/detail/detail?id=1' });
      uni.navigateTo({ url: '/pages/detail/detail?item=' + encodeURIComponent(JSON.stringify(item)) });
      uni.navigateTo({ url: '/pages/detail/detail?src=https://example.com' });
      plus.runtime.openURL('https://example.com');
      uni.redirectTo({ url: '/pages/about/about' });
      uni.switchTab({ url: '/pages/user/user' });
      wx.switchTab({ url: '/pages/index/index' });
      uni.reLaunch({ url: '/pages/index/index' });
      uni.reLaunch({ url: '/pages/detail/detail?id=2' });
      uni.navigateTo({ url: '../detail/detail' });
      uni.navigateTo({ url: '/pages-sub/list/list' });
      uni.navigateTo({ url: 'pages/detail/detail' });
      // 动态路径：不应报警
      const p = '/pages/index/index';
      uni.navigateTo({ url: p });
      uni.navigateTo({ url: '/pages/' + name + '/index' });
      // 已注释：不应报警
      // uni.navigateTo({ url: '/pages/index/index' });
      /* uni.redirectTo({ url: '/pages/user/user' }) */
    }
  }
}
</script>
