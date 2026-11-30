# LayTag 标签栏

标签栏显示本次打开过的页面。路由守卫在导航完成后按 `to.path` 添加并激活标签，标签记录仅保存 `{ path, title }`。例如 `/tag-test/detail?id=123` 和 `/tag-test/detail?id=456` 共用一个标签，点击标签回到的是 `/tag-test/detail`。刷新浏览器后，应用会根据当前路由和首页配置重新建立标签。[路由守卫](../../src/router/lib/routerGuard.ts) · [标签 store](../../src/store/lay-tag.ts)

## 标签操作

右键菜单以点击的标签为关闭目标，右侧下拉菜单以活动标签为目标。标签超出可用宽度时，可用左右箭头滚动。

| 操作 | 行为 |
| --- | --- |
| 关闭当前标签 | 首页受保护。关闭活动标签后优先切换到右侧标签，关闭最右侧标签时切到左侧 |
| 关闭左侧、右侧或其他标签 | 以目标标签为基准批量关闭，保留首页 |
| 关闭全部标签 | 重建首页标签并导航到 `/`，默认重定向到 `/home` |
| 重新加载 | 通过 `/redirect/:pathMatch(.*)*` 占位路由重新进入当前页面 |
| 内容区全屏 | 切换 `useLayTag().getFill`，主布局随之隐藏或恢复侧栏、顶栏 |

「重新加载」始终针对当前显示的页面。切换标签只会发起导航，组件状态能否保留取决于页面缓存。[标签栏实现](../../src/layout/component/lay-tag/src/index.tsx) · [页面缓存](../hook/use-page-cache.md)

## 布局参数

| 属性 | 类型 | 默认值 | 用途 |
| --- | --- | --- | --- |
| `homeSet` | `{ title: string, path: string }` | `{ title: '首页', path: '/home' }` | 设置首页标签文字和受保护的路径 |
| `fill` | `boolean` | `false` | 主布局传入当前内容区全屏状态，用于调整标签栏宽度 |

更换首页时，同时修改 `homeSet` 和根路由的 `redirect`，这样「关闭全部标签」返回的页面才与首页标签一致。要隐藏整条标签栏，可在顶栏的「系统配置」中打开「隐藏标签页」。[静态路由](../../src/router/routes.ts) · [布局](../../src/layout/index.tsx) · [系统配置](./LayHeaderBar.md)
