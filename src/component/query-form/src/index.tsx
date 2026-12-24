import { Search, Refresh, ArrowDown, ArrowUp } from '@element-plus/icons-vue'
import { ElButton, ElFormItem, ElIcon } from 'element-plus'
import {
  defineComponent,
  nextTick,
  onBeforeUnmount,
  onMounted,
  PropType,
  ref,
  resolveDynamicComponent,
  Transition,
  useSlots,
  watch
} from 'vue'
import type { DefineComponent } from 'vue'
import type { QueryFormField } from './types'
import '../style/index.scss'

// 这些属性属于外层 ElFormItem。字段配置仍保持一层对象，查询表单内部负责分流。
const formItemPropKeys = new Set([
  'labelWidth', 'labelPosition', 'error', 'validateStatus', 'for',
  'inlineMessage', 'showMessage', 'size'
])

// 查询表单只负责布局和查询交互，具体控件由字段配置或 TSX render 提供。
const QueryForm = defineComponent({
  name: 'QueryForm',
  props: {
    formFields: {
      type: Array as PropType<QueryFormField[]>,
      default: () => []
    },
    modelValue: {
      type: Object as PropType<Record<string, unknown>>,
      default: () => ({})
    },
    queryText: {
      type: String,
      default: '查询'
    },
    resetText: {
      type: String,
      default: '重置'
    },
    expandText: {
      type: String,
      default: '展开'
    },
    collapseText: {
      type: String,
      default: '收起'
    },
    labelWidth: {
      type: String,
      default: '88px'
    }
  },
  emits: ['update:modelValue', 'query', 'reset'],
  setup (props, { emit }) {
    const slots = useSlots()
    // 首行字段用于测量可用空间，浮层展开时会覆盖这行并渲染完整字段。
    const inlineFieldsRef = ref<HTMLElement>()
    const fieldsListRef = ref<HTMLElement>()
    const inlineFieldRefs = ref<HTMLElement[]>([])
    const panelVisible = ref(false)
    const hasOverflow = ref(false)
    const visibleFieldCount = ref(props.formFields.length)
    let resizeObserver: ResizeObserver | undefined

    // 通过每个表单项的实际位置判断首行能显示多少字段，避免按字段数量猜测。
    const updateOverflow = () => {
      const container = inlineFieldsRef.value
      if (!container || !fieldsListRef.value) return

      let nextVisibleCount = props.formFields.length
      inlineFieldRefs.value.some((item, index) => {
        if (item.offsetLeft + item.offsetWidth > container.clientWidth + 1) {
          nextVisibleCount = index
          return true
        }
        return false
      })

      visibleFieldCount.value = nextVisibleCount
      hasOverflow.value = nextVisibleCount < props.formFields.length
      if (!hasOverflow.value) panelVisible.value = false
    }

    // 使用新对象触发 v-model 更新，避免直接修改父组件传入的对象。
    const updateField = (item: QueryFormField, value: unknown) => {
      emit('update:modelValue', { ...props.modelValue, [item.prop]: value })
    }

    // ElFormItem 是组件实例，需要取它的根 DOM 节点才能参与尺寸测量。
    const setInlineFieldRef = (element: unknown, index: number) => {
      const componentOrElement = element as { $el?: HTMLElement } | HTMLElement | null
      if (!componentOrElement) return

      const rootElement = '$el' in componentOrElement && componentOrElement.$el
        ? componentOrElement.$el
        : componentOrElement
      inlineFieldRefs.value[index] = rootElement as HTMLElement
    }

    // 字段渲染优先级为页面具名 slot、字段 render、动态组件。
    // 动态组件会自动注入 modelValue 和 onUpdate:modelValue，控件参数直接来自字段对象。
    const renderItem = (item: QueryFormField) => {
      const context = {
        value: props.modelValue[item.prop],
        update: (value: unknown) => updateField(item, value)
      }
      const customSlot = slots[item.prop]?.(context)
      if (customSlot) return customSlot
      if (item.render) return item.render(context)
      if (!item.component) return undefined

      // 配置可能传组件名称字符串，也可能直接传组件对象。字符串需要先解析成 Vue 组件。
      const component = typeof item.component === 'string'
        ? resolveDynamicComponent(item.component)
        : item.component
      const options = item.options
      // prop、label 等字段属于查询布局配置，不应传给输入控件。
      // 过滤查询字段元数据，只把平铺后的控件参数传给动态组件。
      const componentConfigKeys = new Set([
        'component', 'options', 'prop', 'label', 'width', 'render',
        ...formItemPropKeys
      ])
      const componentProps = Object.fromEntries(
        Object.entries(item).filter(([key]) => !componentConfigKeys.has(key))
      )
      const componentStyle = componentProps.style
      // options 用于自动生成 el-select 的 el-option 子节点。
      const optionComponent = options?.length
        ? resolveDynamicComponent('el-option')
        : undefined
      // Vue JSX 要求动态标签具备组件类型，因此这里把解析结果转换为可渲染组件类型。
      const DynamicComponent = component as DefineComponent<Record<string, unknown>>
      const OptionComponent = optionComponent as DefineComponent<Record<string, unknown>> | undefined

      // 动态组件统一使用 Element Plus 的 v-model 约定接收和回传字段值。
      return (
        <DynamicComponent
          {...componentProps}
          style={{
            width: '100%',
            ...(componentStyle && typeof componentStyle === 'object' ? componentStyle : {})
          }}
          modelValue={context.value}
          onUpdate:modelValue={context.update}
        >
          {OptionComponent && options?.map(option => (
            <OptionComponent {...option} />
          ))}
        </DynamicComponent>
      )
    }

    // 查询完成后关闭浮层，再把当前完整查询模型交给页面请求接口。
    const handleQuery = () => {
      panelVisible.value = false
      emit('query', { ...props.modelValue })
    }

    const handleReset = () => {
      emit('reset')
    }

    const togglePanel = () => {
      panelVisible.value = !panelVisible.value
    }

    // 首次渲染和尺寸变化后重新计算溢出状态，保证窗口调整时布局同步。
    onMounted(async () => {
      await nextTick()
      updateOverflow()
      if (typeof ResizeObserver !== 'undefined' && inlineFieldsRef.value) {
        resizeObserver = new ResizeObserver(updateOverflow)
        resizeObserver.observe(inlineFieldsRef.value)
      }
    })

    watch(() => props.formFields, async () => {
      inlineFieldRefs.value = []
      visibleFieldCount.value = props.formFields.length
      await nextTick()
      updateOverflow()
    }, { deep: true })

    onBeforeUnmount(() => resizeObserver?.disconnect())

    // 首行和浮层共用同一组操作按钮，展开时按钮文案自动切换为“收起”。
    const renderActions = () => (
      <div class="query-form__actions">
        <ElButton type="primary" onClick={handleQuery}>
          <ElIcon><Search /></ElIcon>
          {props.queryText}
        </ElButton>
        <ElButton onClick={handleReset}>
          <ElIcon><Refresh /></ElIcon>
          {props.resetText}
        </ElButton>
        {hasOverflow.value && (
          <ElButton link type="primary" onClick={togglePanel}>
            {panelVisible.value ? props.collapseText : props.expandText}
            <ElIcon>
              {panelVisible.value ? <ArrowUp /> : <ArrowDown />}
            </ElIcon>
          </ElButton>
        )}
      </div>
    )

    return () => (
      <div class="query-form">
        <div class={{
          'query-form__inline': true,
          'is-panel-visible': panelVisible.value
        }}>
          <div ref={inlineFieldsRef} class="query-form__fields">
            <div ref={fieldsListRef} class="query-form__fields-list">
              {props.formFields.map((item, index) => (
                <ElFormItem
                  key={item.prop}
                  ref={element => setInlineFieldRef(element, index)}
                  {...Object.fromEntries(
                    Object.entries(item).filter(([key]) => formItemPropKeys.has(key))
                  )}
                  class={{
                    'query-form__field': true,
                    'is-overflowing': index >= visibleFieldCount.value
                  }}
                  label={item.label}
                  label-width={item.labelWidth ?? props.labelWidth}
                  style={{ width: item.width }}
                >
                  {renderItem(item)}
                </ElFormItem>
              ))}
            </div>
          </div>
          {renderActions()}
        </div>

        <Transition name="query-form-float">
          {panelVisible.value && (
            <div class="query-form__floating-panel">
              <div class="query-form__floating-fields">
                {props.formFields.map(item => (
                  <ElFormItem
                    key={item.prop}
                    class="query-form__floating-field"
                    {...Object.fromEntries(
                      Object.entries(item).filter(([key]) => formItemPropKeys.has(key))
                    )}
                    label={item.label}
                    label-width={item.labelWidth ?? props.labelWidth}
                    style={{ width: item.width }}
                  >
                    {renderItem(item)}
                  </ElFormItem>
                ))}
              </div>
              <div class="query-form__floating-actions">
                {renderActions()}
              </div>
            </div>
          )}
        </Transition>
        {slots.default?.()}
      </div>
    )
  }
})

export default QueryForm
export * from './types'
