import type { FormItemProps } from 'element-plus'
import type { Component, VNodeChild } from 'vue'

export type QueryFormFieldContext = {
  /** 当前字段值，以及把控件变化同步回查询模型的方法。 */
  value: unknown
  update: (value: unknown) => void
}

/** 查询字段配置，控件参数直接平铺在字段对象中。 */
export type QueryFormField = {
  /** 查询模型中的字段名。 */
  prop: string
  /** 表单项标签。 */
  label: string
  /** 表单项宽度，用于首行测量和浮层换行。 */
  width?: string | number
  /** ElFormItem 的标签宽度，省略时使用 QueryForm 的 labelWidth。 */
  labelWidth?: FormItemProps['labelWidth']
  /** ElFormItem 的标签位置。 */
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
  /** 动态控件名称或组件对象，例如 el-input、el-select。 */
  component?: string | Component
  /** 选项型控件的选项配置，当前用于自动生成 el-option。 */
  options?: Array<Record<string, unknown>>
  /** 自定义 TSX 渲染逻辑，适合复杂或非标准双向绑定控件。 */
  render?: (context: QueryFormFieldContext) => VNodeChild
  /** 其他未声明字段会作为控件参数传入 component。 */
  [key: string]: unknown
}
