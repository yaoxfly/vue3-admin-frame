# 路由自动生成系统

应用启动时先安装 Pinia，再读取菜单并注册动态路由，最后安装路由守卫和 Vue Router。菜单页和非菜单页都作为 `layout` 的子路由注册，共用主布局。根路径 `/` 默认跳到 `/home`，未匹配的路径有 404 兜底。[启动入口](../../src/main.ts) · [静态路由](../../src/router/routes.ts) · [动态注册](../../src/router/lib/dynamicRoutes.ts)

## 新增菜单页

1. 在 `src/views` 下创建页面入口。例如要增加「订单」页面，可创建 `src/views/orders/index.vue` 并写入下方示例。
2. 在菜单 store 的 `initialMenu` 中添加 `{ index: '/orders', title: '订单' }`。生成器按完整的 `index` 查找目录。把条目放到子菜单时也要填写完整路径。
3. 刷新应用，点击侧栏的「订单」。应进入 `/orders`，同时看到对应的面包屑和标签。[菜单配置](../../src/store/menu.ts) · [菜单路由生成器](../../src/router/lib/generateRoutesFromMenu.ts)

```vue
<script setup lang="ts">
import Container from '@/component/container/src'

defineOptions({ name: 'Orders' })
</script>

<template>
  <Container>订单列表</Container>
</template>
```

入口支持 `index.tsx` 和 `index.vue`。同一菜单目录同时存在两种入口时，优先选择 TSX。菜单里的条目缺少对应入口时仍可显示在侧栏，但生成器会跳过该路由。仓库内的 `/tag-test` 和 `/vue-test` 分别演示了这两种入口。[TSX 页面](../../src/views/tag-test/index.tsx) · [Vue 页面](../../src/views/vue-test/index.vue)

## 新增非菜单页

在 `src/views/orders/detail.vue` 创建详情组件后，从列表调用 `router.push({ path: '/orders/detail', query: { id: '123' } })` 即可打开。生成器扫描 `.tsx` 和 `.vue`，只收录相对于 `src/views/` 有一段或两段的非 index 文件，并排除路径含 `/component/` 的文件。[非菜单路由生成器](../../src/router/lib/generateNonMenuRoutes.ts)

| 相对文件路径（示例） | 注册结果 |
| --- | --- |
| `help.vue` | `/help` |
| `orders/detail.vue` | `/orders/detail` |
| `orders/index.vue` | 由菜单配置决定 |
| `orders/history/detail.vue` | 超过两段，跳过 |
| `component/dialog.tsx` | 组件目录，跳过 |

每个符合条件的非菜单文件都会生成一条记录。同一详情路径应只保留一种扩展名，避免产生同名路由。仓库中的 `src/views/test/child.tsx` 也符合扫描规则。只供页面内部使用的子组件可放入该页面的 `component/` 目录。

## 标题、面包屑与标签

菜单页使用菜单的 `title`。生成器沿父子菜单收集面包屑，跳过有 `groupTitle` 的分组。例如首页显示「范例 / 首页」，其中「范例」只显示文字。菜单的路由名去掉开头的斜杠后按短横线分词，所以 `/tag-test` 生成 `TagTest`。非菜单路由名同时按斜杠和短横线分词，`/tag-test/detail` 生成 `TagTestDetail`。

非菜单页初始带有 `meta.nonMenu = true` 和空标题。进入时，守卫在来源页的面包屑后追加当前项，标题优先使用目标的 `meta.title`，否则使用来源页标题加「详情」。从「标签测试」打开详情会看到「标签测试 / 标签测试详情」，直接打开详情地址则只有「详情」。导航完成后，守卫将有标题的路由以及非菜单路由按 `to.path` 加入标签栏。[路由守卫](../../src/router/lib/routerGuard.ts) · [面包屑点击规则](../components/LayBreadcrumb.md) · [标签行为](../components/LayTag.md)

## 页面出现 404 时

- **点击菜单后出现 404**：核对菜单 `index` 的拼写和大小写，以及对应目录中是否存在 `index.tsx` 或 `index.vue`。修改菜单后刷新页面，让启动流程重新注册路由。
- **详情页出现 404**：先从文件名推导 URL，再核对目录深度和 `component/` 排除规则。例如现有的 [Vue 详情页](../../src/views/vue-test/detail.vue) 对应 `/vue-test/detail`。
- **站内可跳转，部署后直接刷新却返回服务器 404**：检查服务器的 History 回退规则，以及部署目录与 `VITE_APP_PUBLIC_PATH` 是否一致。
