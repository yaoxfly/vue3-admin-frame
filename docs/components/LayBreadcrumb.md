# LayBreadcrumb 面包屑

顶栏中的 `LayBreadcrumb` 读取当前路由的 `meta.breadcrumb`。新页面通常通过菜单配置获得面包屑，无需在页面内再渲染一次。组件没有自定义 props，额外属性会传给内部的 `el-breadcrumb`，例如可在模板中用 `<LayBreadcrumb separator=">" />` 修改分隔符。[组件源码](../../src/layout/component/lay-breadcrumb/src/index.tsx)

## 哪些项可以点击

各项用 `title` 显示文字，用 `path` 提供跳转目标。只有具有非空路径且位置不在末尾的项可以点击。组件按 `{ path: item.path }` 导航，生成的面包屑不会保存上一次访问的查询参数或 hash。

| 访问方式 | 面包屑 | 点击行为 |
| --- | --- | --- |
| 从菜单打开首页 | 范例 / 首页 | 「范例」没有路径，「首页」是最后一项，两者都只显示文字 |
| 从「标签测试」进入详情 | 标签测试 / 标签测试详情 | 点击「标签测试」返回 `/tag-test` |
| 直接打开 `/tag-test/detail` | 详情 | 没有来源页面包屑，只显示当前项 |

菜单页的标题和父子关系来自菜单树，带 `groupTitle` 的分组会跳过。非菜单页的上级项来自导航前的页面，因此同一个详情 URL 从不同页面进入时可能显示不同的路径。[菜单路由生成器](../../src/router/lib/generateRoutesFromMenu.ts) · [路由守卫](../../src/router/lib/routerGuard.ts)
