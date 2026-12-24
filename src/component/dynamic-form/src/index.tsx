import { ElButton, ElCol, ElForm, ElFormItem, ElInput, ElRow, ElUpload } from 'element-plus'
import type { FormInstance, FormItemRule, FormProps } from 'element-plus'
import { computed, defineComponent, mergeProps, nextTick, resolveDynamicComponent, shallowRef, watch } from 'vue'
import type { DefineComponent, SetupContext, ShallowRef } from 'vue'
import type { DynamicFormField, DynamicFormFieldContext, DynamicFormInstance, DynamicFormModel } from './types'

type FieldContainer = DynamicFormModel | unknown[]
// 这些字段是动态表单自己的配置，不能直接传给 ElFormItem 或输入控件。
const formConfigKeys = new Set([
  'prop', 'label', 'component', 'span', 'width', 'required', 'requiredMessage', 'pattern',
  'patternMessage', 'rules', 'modelProp', 'componentSlots', 'render'
])

// 这些字段属于外层 ElFormItem。字段配置保持扁平，组件内部根据这个列表自动分流。
const formItemPropKeys = new Set([
  'labelWidth', 'labelPosition', 'error', 'validateStatus', 'for',
  'inlineMessage', 'showMessage', 'size'
])

const isContainer = (value: unknown): value is FieldContainer =>
  Array.isArray(value) || Object.prototype.toString.call(value) === '[object Object]'

// 只复制被修改字段经过的对象或数组。修改 users.0.name 时，父页面收到新的模型，
// 而旧模型和旧数组都保留原值。遇到尚未回填的路径时，根据下一段是字段名还是索引创建容器。
const writeValue = (container: FieldContainer, path: string[], index: number, value: unknown): FieldContainer => {
  const key = path[index]
  const copy = Array.isArray(container) ? container.slice() : { ...container }
  if (index < path.length - 1) {
    const current = (container as DynamicFormModel)[key]
    const emptyContainer = /^\d+$/.test(path[index + 1]) ? [] : {}
    value = writeValue(isContainer(current) ? current : emptyContainer, path, index + 1, value)
  }
  Object.defineProperty(copy, key, { value, writable: true, enumerable: true, configurable: true })
  return copy
}

// 空字符串、全空白字符串和空数组都视为空值。0 和 false 是数字框、开关等控件的有效值。
const isEmpty = (value: unknown) =>
  value == null || (typeof value === 'string' && value.trim() === '') || (Array.isArray(value) && value.length === 0)

const buildRules = (item: DynamicFormField): FormItemRule[] => {
  const rules: FormItemRule[] = []
  const label = item.label || item.prop

  if (item.required !== false) {
    // required 让 ElFormItem 显示星号。自定义 validator 统一处理数字、布尔、文本和多选的空值。
    rules.push({
      required: true,
      validator: (_rule, value) => isEmpty(value) ? new Error(item.requiredMessage ?? `请填写${label}`) : true
    })
  }

  const pattern = item.pattern
  if (pattern) {
    rules.push({
      validator: (_rule, value) => {
        if (isEmpty(value)) return true
        // 每次使用独立的正则，带 g 或 y 的正则也能重复校验同一个值。
        return new RegExp(pattern).test(String(value)) || new Error(item.patternMessage ?? `${label}格式不正确`)
      }
    })
  }

  if (item.rules) rules.push(...(Array.isArray(item.rules) ? item.rules : [item.rules]))
  return rules
}

const renderControl = (item: DynamicFormField, context: DynamicFormFieldContext) => {
  // 先去掉表单项配置，其余属性交给具体控件。Select、RadioGroup、CheckboxGroup 等直接使用原生 options。
  const { component, modelProp, componentSlots } = item
  const controlProps = Object.fromEntries(Object.entries(item).filter(([key]) =>
    !formConfigKeys.has(key) && !formItemPropKeys.has(key)
  ))

  const control = typeof component === 'string' ? resolveDynamicComponent(component) : component ?? ElInput
  const Control = control as DefineComponent<Record<string, unknown>>
  const isUpload = control === ElUpload
  const modelKey = modelProp ?? (isUpload ? 'fileList' : 'modelValue')
  const controlSlots = isUpload
    ? { default: () => <ElButton>选择文件</ElButton>, ...componentSlots }
    : componentSlots

  // 上传使用 v-model:file-list。其他控件默认使用 v-model，也可以通过 modelProp 指定参数。
  // mergeProps 会合并同名监听器，回写模型之后还会调用配置里自带的 update 监听。
  const bindings = mergeProps({
    [`onUpdate:${modelKey}`]: context.update
  }, { ...controlProps, [modelKey]: context.value })

  return <Control {...bindings} v-slots={controlSlots} />
}

type DynamicFormProps<T extends object> = {
  formFields?: DynamicFormField[]
  modelValue: T
} & Partial<FormProps>

const DynamicForm = defineComponent(<T extends object>(
  props: DynamicFormProps<T>,
  { attrs, emit, slots, expose }: SetupContext<{ 'update:modelValue': (model: T) => boolean }>
) => {
  const formRef = shallowRef<FormInstance>()
  const model = shallowRef(props.modelValue) as ShallowRef<T>

  // 控件可能在同一个渲染周期里连续更新，先记下最新对象，下一次更新会接着使用它。
  // 父页面重新传入对象时，以父页面数据为准，详情接口返回后可以直接替换整个 v-model。
  watch(() => props.modelValue, value => {
    model.value = value
  }, { flush: 'sync' })

  // 路径、规则和宽度只依赖字段配置，输入值变化时无需重新生成校验规则。
  const formFields = computed(() => (props.formFields ?? []).map(item => ({
    item,
    path: item.prop.split('.'),
    rules: buildRules(item),
    formItemProps: Object.fromEntries(
      Object.entries(item).filter(([key]) => formItemPropKeys.has(key))
    ),
    width: typeof item.width === 'number' ? `${item.width}px` : item.width
  })))
  const hasGrid = computed(() => formFields.value.some(({ item }) => item.span !== undefined))

  const renderItem = (item: DynamicFormField, path: string[]) => {
    // 已存在的同名键优先，例如 { 'profile.name': '张三' }，与 ElFormItem 读取模型的行为一致。
    const keys = Object.hasOwn(model.value, item.prop) ? [item.prop] : path
    const context: DynamicFormFieldContext = {
      value: keys.reduce<unknown>((value, key) => isContainer(value) ? (value as DynamicFormModel)[key] : undefined, model.value),
      update: value => {
        const nextModel = writeValue(model.value as DynamicFormModel, keys, 0, value) as T
        model.value = nextModel
        emit('update:modelValue', nextModel)
      }
    }

    // formFields 始终决定字段名、标签和校验。具名插槽、TSX render 只替换控件，选一种写即可。
    const slot = slots[item.prop]
    if (slot) return slot(context)
    if (item.render) return item.render(context)
    return renderControl(item, context)
  }

  // 等待最新模型传给 ElForm 后再校验，父页面回填或改值后可以立即调用。
  const validate: DynamicFormInstance['validate'] = async callback => {
    await nextTick()
    return formRef.value?.validate(callback) ?? false
  }
  const validateField: DynamicFormInstance['validateField'] = async (properties, callback) => {
    await nextTick()
    return formRef.value?.validateField(properties, callback) ?? false
  }
  const clearValidate: DynamicFormInstance['clearValidate'] = properties => formRef.value?.clearValidate(properties)
  const scrollToField: DynamicFormInstance['scrollToField'] = property => formRef.value?.scrollToField(property)
  expose({ validate, validateField, clearValidate, scrollToField } satisfies DynamicFormInstance)

  // attrs 就是当前组件收到的未声明属性，等价于模板里的 $attrs。
  // 例如 labelWidth、disabled、onValidate 会在这里进入，并统一转交给 ElForm。
  const formAttrs = mergeProps(attrs, {
    onSubmit: (event: SubmitEvent) => event.preventDefault()
  })
  const renderFormItem = ({ item, path, rules, formItemProps, width }: (typeof formFields.value)[number]) => (
    <ElFormItem
      key={item.prop}
      {...formItemProps}
      prop={item.prop}
      label={item.label}
      rules={rules}
      style={{ width }}
      v-slots={{ default: () => renderItem(item, path) }}
    />
  )

  const renderFormFields = () => {
    // 配置了 span 才启用 24 栏布局。在同一张表单里，省略 span 的字段默认占满一行。
    // ElRow 会在当前行放不下下一列时自动换行。小屏幕上每个字段独占一行。
    if (!hasGrid.value) return formFields.value.map(renderFormItem)
    return (
      <ElRow gutter={16}>
        {formFields.value.map(formItem => (
          <ElCol key={formItem.item.prop} span={formItem.item.span ?? 24} xs={24}>
            {renderFormItem(formItem)}
          </ElCol>
        ))}
      </ElRow>
    )
  }

  return () => (
    <ElForm {...formAttrs} ref={formRef} model={model.value}>
      {renderFormFields()}
    </ElForm>
  )
}, {
  name: 'DynamicForm',
  props: ['formFields', 'modelValue'],
  emits: ['update:modelValue'],
  inheritAttrs: false
})

export default DynamicForm
export * from './types'
