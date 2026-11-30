# Vue3 Admin Frame 开发文档

## 本地启动

在仓库根目录使用 Node.js 22.12.0 和 pnpm 9.15.9。项目启用了 `engine-strict`，支持的范围是 Node.js `>=22.12.0 <23`、pnpm `>=9.14.0 <10`。[版本配置](../package.json)

```sh
pnpm install --frozen-lockfile
pnpm dev
```

打开终端打印的本地地址，根路径 `/` 会跳到 `/home`。从左侧菜单进入「标签测试」可以试用 TSX 列表和详情页，进入「vue测试」可以查看单文件组件页面。

| 任务 | 在仓库根目录执行 | 结果 |
| --- | --- | --- |
| 构建测试环境 | `pnpm build:test` | 类型检查通过后，按 test 模式生成 `dist/` |
| 构建生产环境 | `pnpm build` | 类型检查通过后，按 production 模式生成 `dist/` |
| 预览构建结果 | `pnpm preview` | 启动本地静态预览，访问构建时配置的子路径 |

开发环境的基础路径是 `/`，测试和生产环境默认是 `/vue3-simple-frame/`。部署路径变化时，修改对应环境的 `VITE_APP_PUBLIC_PATH` 后重新构建。应用使用 HTML5 History 路由，部署时需让该子路径下的页面请求回退到应用的 `index.html`。[开发环境](../.env.development) · [测试环境](../.env.test) · [生产环境](../.env.production) · [路由入口](../src/router/index.ts)

## 按任务查阅

| 我要做什么 | 读哪篇 |
| --- | --- |
| 新增菜单页或详情页，排查页面 404 | [路由生成规则与页面示例](./router/GenerateRoutes.md) |
| 设置页面内边距，让内容独立滚动 | [Container 页面容器](./components/Container.md) |
| 配置侧栏菜单、分组和图标 | [LayMenu 侧边栏](./components/LayMenu.md) |
| 调整顶部导航路径和可点击项 | [LayBreadcrumb 面包屑](./components/LayBreadcrumb.md) |
| 修改主题色、显示开关和浏览器全屏 | [LayHeaderBar 顶栏与系统配置](./components/LayHeaderBar.md) |
| 管理标签、重新加载页面或展开内容区 | [LayTag 标签栏](./components/LayTag.md) |
| 控制列表与详情之间的组件缓存 | [usePageCache 页面缓存](./hook/use-page-cache.md) |

新增页面时，菜单数据决定左侧入口，页面文件决定能否匹配到路由。框架已在主布局挂载侧栏、顶栏和标签栏，业务页面只需渲染自己的内容。[菜单配置](../src/store/menu.ts) · [主布局](../src/layout/index.tsx)
