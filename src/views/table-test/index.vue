<script setup lang="ts">
import { ElButton, ElSpace, ElTag, ElText } from 'element-plus'
import Container from '@/component/container/src/index'
import QueryForm, { type QueryFormField } from '@/component/query-form/src'
import DataTable, {
  type DataTableColumn,
  type DataTableInstance
} from '@/component/table/src'
import UserEditDialog, { roleOptions, type DemoUser } from './component/user-edit-dialog'
import './index.scss'

const createRows = (): DemoUser[] => Array.from({ length: 57 }, (_, index) => ({
  id: index + 1,
  name: `用户 ${index + 1}`,
  role: index % 3 === 0 ? '管理员' : index % 3 === 1 ? '编辑' : '访客',
  status: index % 4 !== 0,
  createdAt: `2026-12-${String((index % 28) + 1).padStart(2, '0')}`
}))

const tableRef = ref<DataTableInstance<DemoUser>>()
const allRows = ref<DemoUser[]>(createRows())
const rows = ref<DemoUser[]>([])
const total = ref(0)
const loading = ref(false)
const preservedSelectionCount = ref(0)
const editingUser = shallowRef<DemoUser>()
const editVisible = ref(false)
const query = reactive({
  currentPage: 1,
  pageSize: 10
})
const filters = reactive<Record<string, unknown>>({
  id: '',
  name: '',
  role: '',
  status: '',
  createdAt: '',
  keyword: ''
})

const queryFields: QueryFormField[] = [
  {
    prop: 'id',
    label: '用户编号',
    width: '240px',
    component: 'el-input',
    placeholder: '请输入用户编号',
    clearable: true
  },
  {
    prop: 'name',
    label: '用户名称',
    width: '240px',
    component: 'el-input',
    placeholder: '请输入用户名称',
    clearable: true
  },
  {
    prop: 'role',
    label: '角色',
    width: '240px',
    component: 'el-select',
    placeholder: '请选择角色',
    clearable: true,
    options: roleOptions
  },
  {
    prop: 'status',
    label: '状态',
    width: '240px',
    component: 'el-select',
    placeholder: '请选择状态',
    clearable: true,
    options: [
      { label: '启用', value: 'true' },
      { label: '停用', value: 'false' }
    ]
  },
  {
    prop: 'createdAt',
    label: '创建日期',
    width: '240px',
    component: 'el-input',
    placeholder: '请输入日期，如 2026-12',
    clearable: true
  },
  {
    prop: 'keyword',
    label: '关键字',
    width: '240px',
    component: 'el-input',
    placeholder: '请输入关键字',
    clearable: true
  }
]

const filteredRows = computed(() => allRows.value.filter(row => {
  const id = String(filters.id || '').trim()
  const name = String(filters.name || '').trim()
  const role = String(filters.role || '')
  const status = String(filters.status || '')
  const createdAt = String(filters.createdAt || '').trim()
  const keyword = String(filters.keyword || '').trim()

  return (!id || String(row.id).includes(id)) &&
    (!name || row.name.includes(name)) &&
    (!role || row.role === role) &&
    (!status || String(row.status) === status) &&
    (!createdAt || row.createdAt.includes(createdAt)) &&
    (!keyword || `${row.id} ${row.name} ${row.role}`.includes(keyword))
}))

const loadData = async () => {
  loading.value = true
  await new Promise(resolve => setTimeout(resolve, 250))

  const start = (query.currentPage - 1) * query.pageSize
  rows.value = filteredRows.value.slice(start, start + query.pageSize)
  total.value = filteredRows.value.length
  loading.value = false
}

const handleQuery = () => {
  query.currentPage = 1
  loadData()
}

const handleReset = () => {
  Object.assign(filters, {
    id: '',
    name: '',
    role: '',
    status: '',
    createdAt: '',
    keyword: ''
  })
  handleQuery()
}

const handleCurrentChange = (currentPage: number) => {
  query.currentPage = currentPage
  loadData()
}

const handleSizeChange = (pageSize: number) => {
  query.currentPage = 1
  query.pageSize = pageSize
  loadData()
}

const handleEdit = (row: DemoUser) => {
  editingUser.value = row
  editVisible.value = true
}

const handleSave = (user: DemoUser) => {
  // 示例表格以 allRows 模拟接口数据。按用户编号更新后，走原有查询流程刷新当前页。
  allRows.value = allRows.value.map(row => row.id === user.id ? user : row)
  loadData()
}

const handleDelete = (row: DemoUser) => {
  allRows.value = allRows.value.filter(item => item.id !== row.id)
  loadData()
}

const handlePreservedSelectionChange = (selectedRows: Array<Record<PropertyKey, any>>) => {
  preservedSelectionCount.value = selectedRows.length
}

const updateFilters = (value: Record<string, unknown>) => {
  Object.assign(filters, value)
}

const columns: DataTableColumn[] = [
  {
    type: 'selection',
    width: 55,
    reserveSelection: true
  },
  {
    type: 'index',
    label: '序号',
    width: 70
  },
  {
    prop: 'name',
    label: '用户名称',
    minWidth: 150
  },
  {
    prop: 'role',
    label: '角色',
    width: 120
  },
  {
    prop: 'status',
    label: '状态',
    width: 100
  },
  {
    prop: 'createdAt',
    label: '创建时间',
    width: 140
  },
  {
    columnKey: 'actions',
    label: '操作',
    width: 160,
    fixed: 'right'
  }
]

onMounted(loadData)
</script>

<template>
  <Container>
    <div class="table-demo">
      <div class="table-demo__intro">
        <div>
          <h2>DataTable 示例</h2>
          <ElText type="info">
            展示查询表单、接口分页、跨页多选和编辑表单。
          </ElText>
        </div>
        <ElSpace>
          <ElButton @click="loadData">
            刷新
          </ElButton>
          <ElButton @click="tableRef?.clearSelection()">
            清空选中
          </ElButton>
          <ElButton @click="tableRef?.doLayout()">
            重算布局
          </ElButton>
        </ElSpace>
      </div>

      <QueryForm
        :form-fields="queryFields"
        :model-value="filters"
        @update:model-value="updateFilters"
        @query="handleQuery"
        @reset="handleReset"
      />

      <div class="table-demo__status">
        当前跨页选中 {{ preservedSelectionCount }} 条
      </div>

      <DataTable
        ref="tableRef"
        :data="rows"
        :columns="columns"
        :loading="loading"
        row-key="id"
        preserve-selection
        :column-settings="{ draggable: true }"
        :pagination="{
          currentPage: query.currentPage,
          pageSize: query.pageSize,
          total,
          onCurrentChange: handleCurrentChange,
          onSizeChange: handleSizeChange
        }"
        @preserved-selection-change="handlePreservedSelectionChange"
      >
        <template #role="{ row }">
          <ElTag type="info">
            {{ row.role }}
          </ElTag>
        </template>
        <template #status="{ row }">
          <ElTag :type="row.status ? 'success' : 'danger'">
            {{ row.status ? '启用' : '停用' }}
          </ElTag>
        </template>
        <template #actions="{ row }">
          <ElSpace>
            <ElButton
              link
              type="primary"
              @click="handleEdit(row)"
            >
              编辑
            </ElButton>
            <ElButton
              link
              type="danger"
              @click="handleDelete(row)"
            >
              删除
            </ElButton>
          </ElSpace>
        </template>
        <template #empty>
          <ElText type="info">
            暂无用户数据
          </ElText>
        </template>
      </DataTable>

      <UserEditDialog
        v-model="editVisible"
        :user="editingUser"
        @save="handleSave"
      />
    </div>
  </Container>
</template>
