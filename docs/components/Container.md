# Container 页面容器

`Container` 接收默认插槽，给业务页面提供白色内容区和独立的滚动区域。主布局负责分配高度，页面组件自行引入容器。首页和标签测试页都有使用示例。[首页源码](../../src/views/home/index.tsx) · [主布局样式](../../src/layout/index.scss)

```tsx
import Container from '@/component/container/src'

export default defineComponent({
  setup () {
    return () => <Container padding="12px 20px">页面内容</Container>
  }
})
```

| 属性 | 类型 | 默认值 | 作用 |
| --- | --- | --- | --- |
| `padding` | `string` | `'20px'` | 应用于内容层，支持 CSS 内边距简写 |
| `scrollable` | `boolean` | `true` | 内容超出时由容器提供滚动条 |

- **列表或表单**使用默认模式。滚动层通过绝对定位填满容器，内容溢出时在内部滚动。在主布局以外单独使用时，需要由父布局分配高度。
- **由子组件控制滚动**时使用 `<Container padding="0" scrollable={false}>…</Container>`（TSX）。此时内容层占满容器并裁剪溢出内容，适合内部已经管理滚动的表格。

外层 `.app-container` 的外边距为 `20px`。`padding="0"` 只会清除内容层的内边距。如果要调整页面与工作区边缘的距离，修改外层样式。[组件源码](../../src/component/container/src/index.tsx) · [容器样式](../../src/component/container/style/index.scss)
