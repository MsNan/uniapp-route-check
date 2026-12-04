# uniapp-route-check

[![test](https://github.com/MsNan/uniapp-route-check/actions/workflows/test.yml/badge.svg)](https://github.com/MsNan/uniapp-route-check/actions/workflows/test.yml)
[![npx](https://img.shields.io/badge/npx-github%3AMsNan%2Funiapp--route--check-green)](https://github.com/MsNan/uniapp-route-check)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**uni-app / 微信小程序路由自查**：一条命令扫出「`navigateTo` / `redirectTo` 跳到了 tabBar 页」「`switchTab` 跳到了非 tabBar 页或带了参数」「`reLaunch` 打开 tabBar 页时带了参数」「目标页没在 `pages.json` 里注册」「`navigator` 的 url 加了 `.vue` 后缀」「用路由 API 去打开 `https://` 网页」「查询参数里塞了未编码的空格或 `JSON.stringify`」这类官方已经写明、一跑就失败的跳转写法。

- 离线、零依赖、只用确定性规则，不联网、不上传代码、不调用 AI
- 每条规则都对应 [uni-app 路由 API](https://uniapp.dcloud.io/api/router)、[navigator 组件](https://uniapp.dcloud.io/component/navigator) 或[微信页面路由](https://developers.weixin.qq.com/miniprogram/dev/api/route/wx.navigateTo.html)文档（`--rules` 查看）
- 人看的中文报告 + `--json`，有错误时退出码 1，可直接放进 CI
- 同时认 uni-app 的 `pages.json`（含 `src/pages.json`、分包、tabBar）和原生小程序的 `app.json`
- 附带 `skills/uniapp-route-check/SKILL.md`，Claude Code / Cursor 等 agent 能按它运行并逐条修复

> English: [README.en.md](./README.en.md)

**免责声明**：与微信 / 腾讯 / DCloud 无关。本工具只检查能在源码里静态看到的跳转路径，检查通过不等于运行时一定不会失败（例如页面栈超过 10 层，需要到运行时才能知道）。

和同系列工具的分工：

- [uniapp-sec-check](https://github.com/MsNan/uniapp-sec-check)：上线前安全 / 隐私 / `pages.json` 结构（分包、tabBar 是否写在主包）
- [uniapp-compat-check](https://github.com/MsNan/uniapp-compat-check)：跨端兼容（条件编译、浏览器对象、官方 CSS / Vue 注意事项）
- 本仓库：调用了哪一种路由 API、目标是不是 tabBar / 网页地址、路径有没有注册、查询参数有没有编码

---

## 快速开始

```bash
# 在 uni-app 项目根目录（有 pages.json 或 src/pages.json；原生小程序则是 app.json）
npx -y github:MsNan/uniapp-route-check

# 指定目录 / 输出 JSON
npx -y github:MsNan/uniapp-route-check ./my-app --json

# 查看全部规则和官方依据
npx -y github:MsNan/uniapp-route-check --rules
```

输出示例（节选，来自 `test/fixtures/bad-app`）：

```text
✖ 错误 RTE001 navigateTo 不能跳转到 tabBar 页面
   pages/index/index.vue:3
   <navigator> 跳到了 tabBar 页面 pages/index/index。官方规定 navigateTo / open-type="navigate" 只能打开非 tabBar 页面，请改用 switchTab（或 open-type="switchTab"）。
✖ 错误 RTE004 switchTab 的路径后面不能带参数
   pages/index/index.vue:20
   uni.switchTab 的路径「pages/user/user?id=1」带了参数。微信规定 switchTab 的路径后面不能带参数。
合计：… 错误，0 警告，0 提示
```

| 选项 | 说明 |
| --- | --- |
| `--json` | 输出 JSON：`{ root, configRel, kind, pageCount, tabCount, filesScanned, summary, findings[] }` |
| `--strict` | 有警告也返回 1（当前规则都是错误级，预留给以后的提示） |
| `--disable ID,ID` | 关闭指定规则 |
| `--include-uni-modules` | 也扫描 `uni_modules`（默认跳过插件） |
| `--rules` | 列出规则和依据链接 |

退出码：`0` 通过；`1` 有错误（`--strict` 时含警告）；`2` 参数或目录错误（包括找不到 `pages.json` / `app.json`）。

单行忽略：在该行或上一行写注释 `route-check-ignore`。

---

## 检查什么

| ID | 级别 | 检查 | 依据 |
| --- | --- | --- | --- |
| RTE001 | 错误 | `uni.navigateTo` / `wx.navigateTo`，或 `navigator` 默认 / `open-type="navigate"`，目标是 tabBar 页 | [uni-app 路由](https://uniapp.dcloud.io/api/router)：`navigateTo`、`redirectTo` 只能打开非 tabBar 页面；跳转 tabBar 只能用 `switchTab`。[微信 wx.navigateTo](https://developers.weixin.qq.com/miniprogram/dev/api/route/wx.navigateTo.html)：不能跳到 tabBar 页面。[navigator](https://uniapp.dcloud.io/component/navigator)：跳转 tabBar 必须设 `open-type="switchTab"` |
| RTE002 | 错误 | `redirectTo` / `open-type="redirect"` 目标是 tabBar 页 | 同上 |
| RTE003 | 错误 | `switchTab` / `open-type="switchTab"` 目标不是 tabBar 页 | [uni-app 路由](https://uniapp.dcloud.io/api/router)：`switchTab` 只能打开 tabBar 页面；[微信 wx.switchTab](https://developers.weixin.qq.com/miniprogram/dev/api/route/wx.switchTab.html) |
| RTE004 | 错误 | `switchTab` 的 url 带了 `?` 参数 | [微信 wx.switchTab](https://developers.weixin.qq.com/miniprogram/dev/api/route/wx.switchTab.html)：路径后不能带参数 |
| RTE005 | 错误 | `reLaunch` / `open-type="reLaunch"` 打开 tabBar 页时带了参数 | [uni-app 路由](https://uniapp.dcloud.io/api/router)：如果跳转的是 tabBar 页面则不能带参数。`reLaunch` 本身可以打开任意页面 |
| RTE006 | 错误 | 目标路径不是 `pages.json` / `app.json` 里已注册的页面（含分包） | [uni-app 路由](https://uniapp.dcloud.io/api/router)：目标必须是已注册的本地页面；[navigator](https://uniapp.dcloud.io/component/navigator) 同样要求 |
| RTE007 | 错误 | `navigator` 的 url 带了 `.vue` / `.nvue` / `.uvue` 后缀 | [navigator](https://uniapp.dcloud.io/component/navigator)：注意不能加 `.vue` 后缀 |
| RTE008 | 错误 | `navigateTo` / `redirectTo` / `reLaunch` / `switchTab` 或 `navigator` 的 url 是 `http://` / `https://` 网页地址 | [uni-app 路由](https://uniapp.dcloud.io/api/router)：目标必须是 `pages.json` 里注册的本地页面；打开网页请用 `plus.runtime.openURL`、`window.open` 或 web-view 组件。[navigator](https://uniapp.dcloud.io/component/navigator) 也只能跳本地页面 |
| RTE009 | 错误 | 查询参数的字面量里有空格，或 url 表达式里用了未经 `encodeURIComponent` 包裹的 `JSON.stringify` | [uni-app 路由](https://uniapp.dcloud.io/api/router) 与 [navigator](https://uniapp.dcloud.io/component/navigator)：参数中出现空格等特殊字符时需要对参数进行编码。官方示例为 `'...?item=' + encodeURIComponent(JSON.stringify(item))` |

只检查字面量路径（`url: '/pages/x/x'`、`url: '/pages/x/x?id=' + id`、`url: \`/pages/x/x?id=${id}\``、`navigator url="..."`）。变量或路径中间有拼接的（`url: p`、`'/pages/' + name`）会跳过，避免误报。相对路径按当前文件相对 `pages.json` / `app.json` 所在目录解析；写成已注册页面路径但没加 `/` 的，也按已注册页面处理。

**刻意不做**：页面栈是否已满 10 层（运行时才能知道）、首页 `onReady` 之前是否跳转（登录里在 `onLaunch` 调 `reLaunch` 很常见，静态误报风险高）、url 长度（官方没给出具体上限）、`vue-router`。`plus.runtime.openURL`、`window.open` 和 `<web-view>` 本来就是打开网页的正确写法，不会报 RTE008。查询参数里带着 `https://` 也不报。

---

## 在 AI 编辑器里用

把 [`skills/uniapp-route-check/SKILL.md`](./skills/uniapp-route-check/SKILL.md) 拷到项目的技能目录，或让 agent 直接 `npx -y github:MsNan/uniapp-route-check . --json`。

---

## 开发

```bash
npm test
node bin/cli.js test/fixtures/clean-app
node bin/cli.js test/fixtures/bad-app
```

需要 Node 18 或以上。欢迎在 Issues 里反馈误报（请附最小复现和官方文档出处）。
