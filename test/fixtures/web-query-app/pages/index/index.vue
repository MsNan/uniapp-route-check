<template>
  <view>
    <navigator url="https://example.com">打开网页</navigator>
    <navigator url="http://example.com/path">http 网页</navigator>
    <navigator :url="'/pages/detail/detail?item=' + JSON.stringify(item)">未编码 JSON</navigator>
    <navigator :url="'/pages/detail/detail?item=' + encodeURIComponent(JSON.stringify(item))">已编码 JSON</navigator>
    <navigator url="/pages/detail/detail?name=hello world">字面量空格</navigator>
    <web-view src="https://example.com"></web-view>
  </view>
</template>
<script>
export default {
  methods: {
    go() {
      uni.navigateTo({ url: 'https://example.com' });
      uni.redirectTo({ url: 'https://example.com/a' });
      uni.reLaunch({ url: 'http://example.com' });
      wx.navigateTo({ url: 'HTTPS://EXAMPLE.COM/x' });
      uni.switchTab({ url: 'https://example.com' });
      uni.navigateTo({ url: '/pages/detail/detail?src=https://example.com' });
      uni.navigateTo({ url: '/pages/detail/detail?item=' + JSON.stringify(item) });
      uni.navigateTo({ url: '/pages/detail/detail?item=' + encodeURIComponent(JSON.stringify(item)) });
      uni.navigateTo({ url: `/pages/detail/detail?item=${JSON.stringify(item)}` });
      uni.navigateTo({ url: `/pages/detail/detail?item=${encodeURIComponent(JSON.stringify(item))}` });
      uni.navigateTo({ url: '/pages/detail/detail?meta=' + JSON.stringify(encodeURIComponent(item)) });
      uni.navigateTo({ url: '/pages/detail/detail?id=' + id });
      uni.navigateTo({ url: '/pages/detail/detail?name=hello world' });
      plus.runtime.openURL('https://example.com');
      window.open('https://example.com');
      uni.navigateTo({ url: 'https://ignored.example' }); // route-check-ignore
    }
  }
}
</script>
