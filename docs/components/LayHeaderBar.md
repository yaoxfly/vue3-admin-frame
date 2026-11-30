# LayHeaderBar 顶栏与系统配置

主布局直接渲染 `<LayHeaderBar />`。左侧显示当前页面的面包屑，右侧依次是浏览器全屏按钮和系统配置按钮。组件没有自定义 props 或事件。[顶栏源码](../../src/layout/component/lay-header-bar/src/index.tsx) · [面包屑](./LayBreadcrumb.md)

## 系统配置

点击齿轮打开右侧抽屉。配置保存在当前站点的 localStorage 中，键名为 `config`，刷新后仍会使用已保存的值。[配置 store](../../src/store/set.ts)

| 抽屉选项 | 字段 | 初始值 | 页面效果 |
| --- | --- | --- | --- |
| 主题色 | `themeColor` | `#ffffff` | 白色选项使用白色侧栏和蓝色主色，其他选项同时调整菜单与主色 |
| 隐藏标签页 | `hideTag` | `false` | 主布局隐藏标签栏 |
| 隐藏Logo | `hideLogo` | `false` | 侧栏隐藏 logo 图片 |
| 灰色模式 | `grayMode` | `false` | 根组件切换灰色样式 |

要调整可选颜色，修改 `useTheme` 中的 `themeColors`。灰色模式另有日期逻辑，store 初始化时若本地日期为 4 月 4 日或 5 日，会将 `grayMode` 设为 `true`。[主题实现](../../src/hooks/use-theme.ts) · [根组件](../../src/App.vue)

## 两个全屏入口

顶栏按钮调用浏览器 Fullscreen API，对整个文档进入或退出全屏。要在浏览器窗口内给业务页面腾出空间，打开标签栏菜单并选择「内容区全屏」。主布局会隐藏侧栏和顶栏，再点一次可恢复。[标签栏操作](./LayTag.md) · [主布局](../../src/layout/index.tsx)
