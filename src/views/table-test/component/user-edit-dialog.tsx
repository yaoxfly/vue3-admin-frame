import { ElButton, ElDatePicker, ElDialog, ElSwitch } from 'element-plus'
import { defineComponent, shallowRef, watch } from 'vue'
import type { PropType } from 'vue'
import DynamicForm from '@/component/dynamic-form/src'
import type {
  DynamicFormField,
  DynamicFormFieldContext,
  DynamicFormInstance
} from '@/component/dynamic-form/src'

export type DemoUser = {
  id: number
  name: string
  role: string
  status: boolean
  createdAt: string
}

export const roleOptions = ['管理员', '编辑', '访客'].map(role => ({ label: role, value: role }))

const formFields: DynamicFormField[] = [
  // 一行共 24 栏。这里每项占 12 栏，桌面端每行显示两项。8 栏可以一行三项，24 栏独占一行。
  {
    prop: 'id',
    label: '用户编号',
    span: 12,
    component: 'el-input-number',
    controls: false,
    disabled: true,
    style: { width: '100%' }
  },
  {
    // 普通字段只用配置。姓名默认必填，pattern 用于限制非空姓名的写法。
    prop: 'name',
    label: '用户名称',
    span: 12,
    component: 'el-input',
    placeholder: '请输入 2 到 20 个字符',
    requiredMessage: '请输入用户名称',
    pattern: /^[\p{L}\p{N} _-]{2,20}$/u,
    patternMessage: '请输入 2 到 20 个字符，可使用文字、数字、空格、下划线和连字符'
  },
  {
    prop: 'role',
    label: '角色',
    span: 12,
    component: 'el-select',
    options: roleOptions
  },
  {
    // render 只负责显示控件。value 用于回显，update 把新值交回 DynamicForm。
    prop: 'status',
    label: '状态',
    span: 12,
    render: ({ value, update }) => (
      <ElSwitch
        modelValue={value === true}
        onUpdate:modelValue={update}
        activeText="启用"
        inactiveText="停用"
      />
    )
  },
  {
    // 这里的 prop 同时是插槽名，在下面的 v-slots 里用 createdAt 定制控件。
    prop: 'createdAt',
    label: '创建日期',
    span: 12,
    requiredMessage: '请选择创建日期'
  }
]

export default defineComponent({
  name: 'UserEditDialog',
  props: {
    modelValue: Boolean,
    user: Object as PropType<DemoUser>
  },
  emits: {
    'update:modelValue': (visible: boolean) => typeof visible === 'boolean',
    save: (user: DemoUser) => Number.isInteger(user.id)
  },
  setup (props, { emit }) {
    const formRef = shallowRef<DynamicFormInstance>()
    const draft = shallowRef<DemoUser>()

    // 每次打开都复制当前行。输入和校验只针对这份草稿，取消后再打开会重新读取表格行。
    watch(() => props.modelValue, visible => {
      if (visible && props.user) draft.value = { ...props.user }
    }, { immediate: true })

    const setVisible = (visible: boolean) => emit('update:modelValue', visible)
    // 在 TSX 里用 modelValue 和更新事件展开双向绑定，表单每次回传一份新的草稿。
    const updateDraft = (user: DemoUser) => {
      draft.value = user
    }

    const handleSave = async () => {
      const currentDraft = draft.value
      if (!currentDraft || !await formRef.value?.validate(() => {})) return

      // 校验是异步的。关闭弹窗或输入值变化后，之前的校验结果不能再用于保存。
      if (!props.modelValue || draft.value !== currentDraft) return
      emit('save', currentDraft)
      setVisible(false)
    }

    return () => (
      <ElDialog
        modelValue={props.modelValue}
        onUpdate:modelValue={setVisible}
        title="编辑用户"
        class="user-edit-dialog"
        width="960px"
        appendToBody
        destroyOnClose
        v-slots={{
          default: () => draft.value && (
            <DynamicForm
              ref={formRef}
              modelValue={draft.value}
              onUpdate:modelValue={updateDraft}
              formFields={formFields}
              {...{ labelWidth: '120px' }}
              v-slots={{
                // 只替换日期输入控件，标签和必填继续使用 formFields 中的配置。
                // valueFormat 保证选出的日期与表格原来的 YYYY-MM-DD 字符串一致。
                createdAt: ({ value, update }: DynamicFormFieldContext) => (
                  <ElDatePicker
                    type="date"
                    modelValue={typeof value === 'string' ? value : ''}
                    onUpdate:modelValue={update}
                    valueFormat="YYYY-MM-DD"
                    placeholder="请选择创建日期"
                    style={{ width: '100%' }}
                  />
                )
              }}
            />
          ),
          footer: () => (
            <>
              <ElButton onClick={() => setVisible(false)}>取消</ElButton>
              <ElButton type="primary" onClick={handleSave}>保存</ElButton>
            </>
          )
        }}
      />
    )
  }
})
