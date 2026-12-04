---
name: uniapp-route-check
description: uni-app / 微信小程序路由自查。用户遇到 navigateTo 失败、can not navigateTo a tabbar page、switchTab 无效、跳转页面不存在、navigateTo 打开网页失败，或准备检查页面跳转写法时使用：运行离线确定性检查器并按结果逐条修复。
---
# uni-app / 微信小程序路由自查

## 什么时候用
- 出现 `navigateTo:fail can not navigateTo a tabbar page`、`switchTab:fail can not switch to no-tabBar page`、跳转后页面空白或找不到页面、用 `navigateTo` 打开 `https://` 却没有跳转
- 准备提交小程序、整理路由，或问「能不能 navigateTo 到首页 / tabBar」「switchTab 能不能带参数」「能不能用路由 API 打开网页」

## 步骤
1. 在项目根目录（有 `pages.json`、`src/pages.json` 或原生 `app.json`）运行：
   ```bash
   npx -y github:MsNan/uniapp-route-check . --json
   ```
   不要加 `--include-uni-modules`，除非用户要求检查插件。
2. 解析 JSON：`summary` 是计数，`findings[]` 每项有 `id`、`severity`、`file`、`line`、`message`。
3. 按文件逐条修改后重新运行，直到退出码为 0（或用户确认剩下的项可接受）。

## 修复原则
- **RTE001 / RTE002**：目标是 tabBar 页时，把 `navigateTo` / `redirectTo`（或 `navigator` 的 `open-type="navigate"` / `"redirect"`）改成 `switchTab`（或 `open-type="switchTab"`）。
- **RTE003**：`switchTab` 只能去 `tabBar.list` 里的页面；非 tabBar 页改用 `navigateTo` / `redirectTo` / `reLaunch`。
- **RTE004**：去掉 `switchTab` url 里 `?` 后面的参数。tabBar 页不能靠 url 传参，改用全局状态、缓存或事件。
- **RTE005**：`reLaunch` 可以打开 tabBar 页，但不能带参数；去掉查询字符串，或改去非 tabBar 页再传参。
- **RTE006**：把路径改成 `pages.json` / `app.json` 里已注册的页面（注意分包路径是 `root` + 页面路径；不要写错大小写或漏前导目录）。
- **RTE007**：`navigator` 的 url 去掉 `.vue` / `.nvue` / `.uvue` 后缀。
- **RTE008**：不要用路由 API 或 `navigator` 打开 `http://` / `https://` 网页。App 用 `plus.runtime.openURL` 或 web-view，H5 用 `window.open`，小程序用 web-view（url 需在业务域名白名单中）。
- **RTE009**：查询参数里的空格等特殊字符要用 `encodeURIComponent` 编码；传递对象时写成 `'...?item=' + encodeURIComponent(JSON.stringify(item))`，接收后再 `JSON.parse(decodeURIComponent(option.item))`。

## 不要做
- 不要为了让检查通过而用 `--disable` 关掉错误类规则，除非用户明确同意。
- 不要声称「检查通过 = 跳转在真机上一定成功」，本工具看不到运行时的页面栈深度。
- 不要改动态拼出来的 url（工具会跳过它们）；需要的话请和用户确认实际跳转目标。
- 修改 `pages.json` 时保留原有注释和格式。

规则依据：运行 `npx -y github:MsNan/uniapp-route-check --rules` 查看每条规则对应的官方文档链接。
