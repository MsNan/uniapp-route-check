'use strict';

const SRC = {
  uniRouter: 'https://uniapp.dcloud.io/api/router',
  uniNavigator: 'https://uniapp.dcloud.io/component/navigator',
  uniPages: 'https://uniapp.dcloud.io/collocation/pages',
  wxNavigateTo: 'https://developers.weixin.qq.com/miniprogram/dev/api/route/wx.navigateTo.html',
  wxRedirectTo: 'https://developers.weixin.qq.com/miniprogram/dev/api/route/wx.redirectTo.html',
  wxSwitchTab: 'https://developers.weixin.qq.com/miniprogram/dev/api/route/wx.switchTab.html',
  wxReLaunch: 'https://developers.weixin.qq.com/miniprogram/dev/api/route/wx.reLaunch.html',
  wxRoute: 'https://developers.weixin.qq.com/miniprogram/dev/framework/app-service/route.html',
};

const RULES = {
  RTE001: {
    name: 'navigate-to-tabbar',
    title: 'navigateTo 不能跳转到 tabBar 页面',
    sources: [SRC.uniRouter, SRC.wxNavigateTo, SRC.uniNavigator],
  },
  RTE002: {
    name: 'redirect-to-tabbar',
    title: 'redirectTo 不能跳转到 tabBar 页面',
    sources: [SRC.uniRouter, SRC.wxRedirectTo],
  },
  RTE003: {
    name: 'switchtab-not-tabbar',
    title: 'switchTab 只能跳转到 tabBar 页面',
    sources: [SRC.uniRouter, SRC.wxSwitchTab],
  },
  RTE004: {
    name: 'switchtab-query',
    title: 'switchTab 的路径后面不能带参数',
    sources: [SRC.wxSwitchTab, SRC.uniRouter],
  },
  RTE005: {
    name: 'relaunch-tabbar-query',
    title: 'reLaunch 跳转 tabBar 页面时不能带参数',
    sources: [SRC.uniRouter],
  },
  RTE006: {
    name: 'unregistered-page',
    title: '跳转目标不是 pages.json / app.json 里注册的页面',
    sources: [SRC.uniRouter, SRC.uniPages, SRC.uniNavigator],
  },
  RTE007: {
    name: 'navigator-vue-suffix',
    title: 'navigator 的 url 不能加 .vue / .nvue 后缀',
    sources: [SRC.uniNavigator],
  },
  RTE008: {
    name: 'web-url',
    title: '路由 API 和 navigator 不能打开网页地址',
    sources: [SRC.uniRouter, SRC.uniNavigator],
  },
  RTE009: {
    name: 'unencoded-query',
    title: '跳转参数里的特殊字符需要编码',
    sources: [SRC.uniRouter, SRC.uniNavigator],
  },
};

module.exports = { RULES, SRC };
