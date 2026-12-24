import type { FormInstance, FormItemProps, FormItemRule } from 'element-plus'
import type { Component, VNodeChild } from 'vue'

export type DynamicFormModel = Record<string, unknown>

export type DynamicFormFieldContext = {
  /** 从 v-model 读取的当前字段值。使用自定义控件时，把它交给控件显示。 */
  value: unknown
  /** 把控件的新值回写到 v-model。插槽和 TSX render 都通过它更新字段。 */
  update: (value: unknown) => void
}

export type DynamicFormField = {
  /** 模型字段名，也用于具名插槽。嵌套字段可写成 profile.name 或 users.0.name。 */
  prop: string
  label: string
  /** 组件名（如 el-input、el-date-picker）或组件对象，省略时使用 ElInput。 */
  component?: string | Component
  /** 表单项在 24 栏栅格中占的列数。8 为三分之一行，12 为半行，24 为整行。 */
  span?: number
  /** 表单项宽度。数字按 px 处理，也可传百分比等 CSS 宽度。 */
  width?: string | number
  /** 默认必填。设为 false 可关闭内置必填，额外配置的 rules 仍照常执行。 */
  required?: boolean
  requiredMessage?: string
  /** 自定义格式校验，选填字段留空时可通过此项校验。 */
  pattern?: RegExp
  patternMessage?: string
  /** 原生 ElFormItem 校验，支持 trigger、type、自定义 validator 等。 */
  rules?: FormItemRule | FormItemRule[]
  /** ElFormItem 的标签宽度，直接写在字段配置中。 */
  labelWidth?: FormItemProps['labelWidth']
  /** ElFormItem 的标签位置，支持 left、right 和 top。 */
  labelPosition?: FormItemProps['labelPosition']
  /** ElFormItem 的错误提示文本。 */
  error?: FormItemProps['error']
  /** ElFormItem 的校验状态。 */
  validateStatus?: FormItemProps['validateStatus']
  /** 是否以内联方式显示校验提示。 */
  inlineMessage?: FormItemProps['inlineMessage']
  /** 是否显示校验提示。 */
  showMessage?: FormItemProps['showMessage']
  /** 当前表单项的尺寸。 */
  size?: FormItemProps['size']
  /** 控件的 v-model 参数，默认 modelValue，ElUpload 默认使用 fileList。 */
  modelProp?: string
  /** 控件自己的插槽，例如输入框 prefix、上传 tip。参数由控件提供。 */
  componentSlots?: Record<string, (slotProps: any) => VNodeChild>
  /** 用 TSX 替换输入控件，字段标签和校验仍由 DynamicForm 负责。 */
  render?: (context: DynamicFormFieldContext) => VNodeChild
  /** 其余属性直接传给控件，例如 placeholder、options、clearable、onChange。 */
  [key: string]: unknown
}

export type DynamicFormInstance = Pick<
  FormInstance,
  'validate' | 'validateField' | 'clearValidate' | 'scrollToField'
>
