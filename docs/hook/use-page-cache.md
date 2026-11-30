# usePageCache 页面缓存

当列表跳到详情时，若需要保留列表组件中的输入或筛选条件，可以使用 `usePageCache`。主布局已用 `KeepAlive` 包裹路由组件，`include` 来自 Pinia 中的组件名列表。缓存保留的是内存里的组件实例，刷新浏览器会重建应用。[布局](../../src/layout/index.tsx) · [缓存 store](../../src/store/keep-alive.ts)

## 接入页面

在页面的 `setup` 中调用一次 Hook，并让组件的 `name` 与路由的 `name` 完全一致。自动守卫使用路由名更新名单，Vue 使用组件名匹配名单。例如列表路径 `/tag-test` 的路由名为 `TagTest`。[列表页源码](../../src/views/tag-test/index.tsx)

```tsx
import { usePageCache } from '@/hooks'

export default defineComponent({
  name: 'TagTest',
  setup () {
    const { pushWithoutCache } = usePageCache()
    return () => (
      <button onClick={() => pushWithoutCache('/tag-test/detail?id=456')}>
        打开详情
      </button>
    )
  }
})
```

## 导航时如何决定缓存

首次使用 Hook 的组件挂载后会注册一组全局守卫。离开有名称的路由时，前置守卫将来源路由名加入名单。进入目标后，后置守卫按浏览器的 `popstate` 标记决定是否保留目标。[Hook 实现](../../src/hooks/use-page-cache.ts)

| 操作 | 对目标路由的处理 |
| --- | --- |
| 浏览器后退、前进或 `router.back()` | 守卫执行时若仍有 `popstate` 标记，将目标路由名加入名单，已有实例可复用 |
| 菜单点击、调用 `router.push()` 等普通导航 | 没有该标记时，从名单移除目标路由名 |
| `pushWithoutCache(location)` | 解析目标路由，先从名单移除其名称，再调用并返回 `router.push(location)` |

`popstate` 标记由首次注册守卫的 Hook 实例持有，事件触发 100 毫秒后清除，组件卸载时也会移除监听。返回时能否复用实例取决于守卫执行时机以及实例是否仍在缓存中。要重新加载**当前地址**，使用标签栏的「重新加载」。[标签栏](../components/LayTag.md)

## 手动控制

| 返回值 | 用途 |
| --- | --- |
| `currentComponentName` | 调用时传入的名字，默认取当前路由名，无路由名时为 `Unknown` |
| `enableCache(name?)` | 将指定名称加入缓存名单，省略时使用 `currentComponentName` |
| `disableCache(name?)` | 从名单移除指定名称，省略时使用 `currentComponentName` |
| `clearAllCache()` | 清空所有名称 |
| `pushWithoutCache(location)` | 清除目标名称后跳转 |

## 用现有页面检查缓存

在「标签测试」改动输入框，点「跳转到详情页」，再点「返回上一页」，观察列表输入是否保留。重复操作，改用「跳转到标签测试」回到列表，可对照历史导航和普通跳转的效果。

排查时分别看路由名、组件名和 `getCachedComponents`。例如现有详情路由叫 `TagTestDetail`，而详情组件叫 `Detail`。`usePageCache('Detail')` 只设置手动方法的默认名称，自动守卫写入的仍是 `TagTestDetail`，因此该详情组件无法按这个路由名命中缓存。[详情页源码](../../src/views/tag-test/detail.tsx) · [路由命名规则](../router/GenerateRoutes.md)
