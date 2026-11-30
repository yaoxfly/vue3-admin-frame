# LayMenu 侧边栏菜单

主布局把菜单 store 中的数据和项目 logo 传给 `LayMenu`。新增菜单通常只需编辑 `initialMenu`，组件会递归渲染，点击叶子项时按其 `index` 跳转。[菜单配置](../../src/store/menu.ts) · [布局中的调用](../../src/layout/index.tsx)

| 输入 | 类型 | 说明 |
| --- | --- | --- |
| `data` | `MenuItem[]` | 必填，菜单树 |
| `logo` | `string` | 可选，默认为空字符串，布局传入项目 logo |
| 其他属性 | 透传 | 传给内部的 `el-menu`。折叠状态由菜单 store 控制 |

## 配置菜单项

下面是仓库「范例」菜单的简化写法。点击「演示」进入 `/test`，面包屑显示「范例 / 演示」。

```ts
import type { MenuItem } from '@/store/menu'

const menu: MenuItem[] = [
  {
    title: '范例',
    children: [
      { groupTitle: '分组1', children: [{ index: '/test', title: '演示' }] }
    ]
  }
]
```

| 数据形状 | 渲染结果 |
| --- | --- |
| `children` + `groupTitle` | 分组，显示分组标题，面包屑会跳过这一层 |
| `children` + `title` | 可展开的子菜单 |
| 叶子项 | 使用 `title` 显示文字，使用完整的 `index` 路径导航 |

`icon` 可以是图片地址或 Vue 图标组件。菜单 store 中的组件图标采用 `markRaw(Location)`。侧栏中部和底部的折叠按钮共用 `useMenuStore().getIsCollapse`。系统配置中的「隐藏Logo」控制顶部图片，主题色控制菜单配色。[组件源码](../../src/layout/component/lay-menu/src/index.tsx) · [侧栏样式](../../src/layout/component/lay-menu/style/index.scss)

菜单可见但点击后出现 404 时，检查 `index` 对应的页面入口。路由在应用启动时统一注册。[路由生成规则](../router/GenerateRoutes.md)
