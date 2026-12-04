# uniapp-route-check

[![test](https://github.com/MsNan/uniapp-route-check/actions/workflows/test.yml/badge.svg)](https://github.com/MsNan/uniapp-route-check/actions/workflows/test.yml)
[![npx](https://img.shields.io/badge/npx-github%3AMsNan%2Funiapp--route--check-green)](https://github.com/MsNan/uniapp-route-check)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**Offline linter for uni-app / WeChat mini program routing.** It flags officially documented mistakes such as `navigateTo` / `redirectTo` to a tabBar page, `switchTab` to a non-tabBar page or with a query string, `reLaunch` to a tabBar page with a query, a target that is not registered in `pages.json`, a `navigator` `url` that ends with `.vue`, opening an `http(s)://` web URL with a routing API, and passing unencoded spaces or a raw `JSON.stringify` in the query string.

- Offline, zero dependencies, deterministic rules only. No network, no uploads, no AI calls.
- Every rule cites official [uni-app router](https://uniapp.dcloud.io/api/router), [navigator](https://uniapp.dcloud.io/component/navigator), or [WeChat routing](https://developers.weixin.qq.com/miniprogram/dev/api/route/wx.navigateTo.html) docs (`--rules`).
- Chinese text report or `--json`. Exit code 1 when there are errors, so it can run in CI.
- Understands uni-app `pages.json` (including `src/pages.json`, subpackages, tabBar) and native mini program `app.json`.
- Ships `skills/uniapp-route-check/SKILL.md` for Claude Code / Cursor.

> 中文说明：[README.md](./README.md)

**Disclaimer:** Not affiliated with WeChat, Tencent, or DCloud. A clean report only means the static path rules did not fire. It does not prove runtime navigation will never fail (for example the 10-page stack limit can only be seen at runtime).

Related tools: [uniapp-sec-check](https://github.com/MsNan/uniapp-sec-check) (security / privacy / `pages.json` structure) and [uniapp-compat-check](https://github.com/MsNan/uniapp-compat-check) (cross-platform compatibility). This repo focuses on which routing API you called, whether the target is a tabBar / registered page / web URL, and whether query parameters are encoded.

## Quick start

```bash
npx -y github:MsNan/uniapp-route-check
npx -y github:MsNan/uniapp-route-check ./my-app --json
npx -y github:MsNan/uniapp-route-check --rules
```

| Option | Meaning |
| --- | --- |
| `--json` | JSON output for CI / agents |
| `--strict` | Also fail on warnings (all current rules are errors) |
| `--disable ID,ID` | Turn off rules |
| `--include-uni-modules` | Also scan `uni_modules` (skipped by default) |
| `--rules` | List rules and official sources |

Exit codes: `0` clean, `1` errors, `2` bad arguments or missing `pages.json` / `app.json`.

Inline ignore: put `route-check-ignore` on the same line or the line above.

Only literal URLs are checked. Dynamic paths (`url: p`, `' /pages/' + name`) are skipped. Relative URLs are resolved against the file, relative to the directory that contains `pages.json` / `app.json`.

New in 0.2.0: **RTE008** flags `http://` / `https://` targets in `navigateTo` / `redirectTo` / `reLaunch` / `switchTab` / `navigator` ([uni-app router](https://uniapp.dcloud.io/api/router): the target must be a local page registered in `pages.json`; use `plus.runtime.openURL`, `window.open`, or `web-view` for web URLs). **RTE009** flags a literal space in the query, or `JSON.stringify` in the url expression that is not wrapped in `encodeURIComponent` (official example: `'...?item=' + encodeURIComponent(JSON.stringify(item))`).

Intentionally not checked: page-stack depth, navigation before `onReady` (login `reLaunch` in `App.onLaunch` is common and would false-positive), URL length (no official numeric limit), `vue-router`. `plus.runtime.openURL`, `window.open`, and `<web-view>` are the documented ways to open a web URL and are not flagged. A query value that happens to contain `https://` is not flagged.

## License

MIT
