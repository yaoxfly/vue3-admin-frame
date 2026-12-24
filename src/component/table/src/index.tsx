import {
  ElButton,
  ElCheckbox,
  ElPagination,
  ElPopover,
  ElTable,
  ElTableColumn
} from 'element-plus'
import type { TableInstance, TableProps } from 'element-plus/es/components/table'
import type { DefaultRow, TableColumnCtx } from 'element-plus/es/components/table/src/table/defaults'
import {
  computed,
  defineComponent,
  nextTick,
  onBeforeUnmount,
  PropType,
  reactive,
  ref,
  useAttrs,
  useSlots,
  VNodeChild,
  watch
} from 'vue'
import type {
  CellRenderScope,
  ColumnSettings,
  DataTableColumn,
  DataTableInstance,
  DataTablePagination,
  DataTableProps,
  FilterRenderScope,
  HeaderRenderScope
} from './types'
import '../style/index.scss'

// 后台列表常用的分页默认值，用户可在 pagination 中覆盖。
const DEFAULT_PAGE_SIZES = [10, 20, 50, 100]
const DEFAULT_LAYOUT = 'total, sizes, prev, pager, next, jumper'

type ColumnState = {
  order: string[]
  hidden: Record<string, boolean>
}

type SelectionKey = string | number

// 列设置需要稳定标识。普通列优先使用 prop，没有 prop 时使用 columnKey 或类型和索引。
const getColumnId = <T extends DefaultRow>(column: DataTableColumn<T>, index: number) => {
  if (column.prop) return String(column.prop)
  if (column.columnKey) return String(column.columnKey)
  if (column.type) return `${column.type}-${index}`
  return `column-${index}`
}

// 选择列、序号列和展开列由表格控制，不允许在列设置面板中隐藏或拖拽。
const isSpecialColumn = <T extends DefaultRow>(column: DataTableColumn<T>) => (
  column.type === 'selection' || column.type === 'index' || column.type === 'expand'
)

// 跨页多选依赖 rowKey。没有稳定 key 时，组件无法把不同页面的行关联起来。
const getRowKey = <T extends DefaultRow>(row: T, rowKey: unknown): SelectionKey | undefined => {
  if (typeof rowKey === 'function') {
    const value = rowKey(row)
    return typeof value === 'string' || typeof value === 'number' ? value : undefined
  }

  if (typeof rowKey === 'string' && rowKey.length > 0) {
    const value = row[rowKey]
    return typeof value === 'string' || typeof value === 'number' ? value : undefined
  }

  return undefined
}

// 让 render 和列级 default 插槽都能拿到统一的 cellValue。
const getCellValue = <T extends DefaultRow>(row: T, column: TableColumnCtx<T>) => {
  if (!column.property && !column.prop) return undefined
  const property = column.property || column.prop
  return property.split('.').reduce<unknown>((value, key) => {
    if (value === null || value === undefined) return undefined
    return (value as Record<string, unknown>)[key]
  }, row)
}

const getSlotValue = <T extends DefaultRow>(
  scope: { row: T, column: TableColumnCtx<T>, $index: number },
  render: ((scope: CellRenderScope<T>) => VNodeChild) | undefined
) => {
  if (!render) return undefined
  return render({
    ...scope,
    cellValue: getCellValue(scope.row, scope.column)
  })
}

// 判断 columnSettings 是否为开启状态的配置对象。
const isColumnSettings = (value: ColumnSettings): value is Exclude<ColumnSettings, false> => (
  Boolean(value) && typeof value === 'object'
)

const DataTable = defineComponent({
  name: 'DataTable',
  inheritAttrs: false,
  emits: [
    // 跨页选中结果，rows 和 keys 都包含所有页面累计选中项。
    'preserved-selection-change',
    // 列设置变化后通知父组件。
    'column-order-change',
    'column-visibility-change'
  ],
  props: {
    data: {
      type: Array as PropType<DefaultRow[]>,
      default: () => []
    },
    columns: {
      type: Array as PropType<DataTableColumn<DefaultRow>[]>,
      default: () => []
    },
    pagination: {
      type: [Boolean, Object] as PropType<DataTablePagination>,
      default: false
    },
    loading: Boolean,
    preserveSelection: Boolean,
    columnSettings: {
      type: [Boolean, Object] as PropType<ColumnSettings>,
      default: false
    }
  },
  setup (props, { expose, emit }) {
    const attrs = useAttrs()
    const slots = useSlots()
    const tableRef = ref<TableInstance>()

    // 执行跨页选中恢复时暂时屏蔽 selection-change，避免恢复动作重复修改选中集合。
    const syncingSelection = ref(false)

    // 保存所有页面累计选中的行，Map 的 key 来自 rowKey。
    const selectedRows = reactive(new Map<SelectionKey, DefaultRow>())

    // 记录列设置面板当前正在拖拽的列。
    const draggedColumnId = ref<string>()

    // 标记列状态是否完成首次初始化，避免后续响应式更新重复读取 localStorage。
    const columnStateReady = ref(false)

    // 保存顶层列的顺序和显隐状态。
    const columnState = reactive<ColumnState>({
      order: [],
      hidden: {}
    })

    // 合并后台常用默认值，并保留 pagination 中传入的原生属性和事件。
    const resolvedPagination = computed(() => {
      if (!props.pagination || typeof props.pagination !== 'object') return undefined

      // 分页状态仍由父组件控制，组件只补充默认值并转发事件。
      return {
        currentPage: 1,
        pageSize: 20,
        total: 0,
        pageSizes: DEFAULT_PAGE_SIZES,
        layout: DEFAULT_LAYOUT,
        background: true,
        hideOnSinglePage: true,
        autoClampPage: true,
        ...props.pagination
      }
    })

    // 同时兼容 TSX 的 rowKey 和模板风格的 row-key 写法。
    const rowKey = computed(() => attrs.rowKey ?? attrs['row-key'])

    // columns 是父组件的原始配置，列设置只在其上维护展示状态。
    const sourceColumns = computed(() => props.columns)

    // 合并外部新增列、默认 hidden 值和已保存的用户列配置。
    const syncColumnState = () => {
      const columns = sourceColumns.value
      const ids = columns.map(getColumnId)

      if (!columnStateReady.value) {
        const persisted = readColumnState()
        columnState.order = persisted?.order?.filter(id => ids.includes(id)) ?? []
        columnState.hidden = persisted?.hidden ?? {}
        columnStateReady.value = true
      }

      const existingIds = columnState.order.filter(id => ids.includes(id))
      const missingIds = ids.filter(id => !existingIds.includes(id))
      columnState.order = [...existingIds, ...missingIds]

      columns.forEach((column, index) => {
        const id = getColumnId(column, index)
        if (columnState.hidden[id] === undefined) {
          columnState.hidden[id] = Boolean(column.hidden)
        }
      })
    }

    // 只读取列顺序和显隐配置，不读取表格行数据。
    const readColumnState = (): ColumnState | undefined => {
      const settings = props.columnSettings
      if (!isColumnSettings(settings) || !settings.storageKey || typeof localStorage === 'undefined') {
        return undefined
      }

      try {
        const value = localStorage.getItem(settings.storageKey)
        if (!value) return undefined
        const parsed = JSON.parse(value) as Partial<ColumnState>
        return {
          order: Array.isArray(parsed.order) ? parsed.order.filter(item => typeof item === 'string') : [],
          hidden: parsed.hidden && typeof parsed.hidden === 'object' ? parsed.hidden : {}
        }
      } catch {
        return undefined
      }
    }

    // storageKey 存在时才持久化列设置。
    const saveColumnState = () => {
      const settings = props.columnSettings
      if (!isColumnSettings(settings) || !settings.storageKey || typeof localStorage === 'undefined') return

      localStorage.setItem(settings.storageKey, JSON.stringify({
        version: 1,
        order: columnState.order,
        hidden: columnState.hidden
      }))
    }

    // 按用户拖拽后的顺序生成顶层列，children 内部结构保持不变。
    const orderedColumns = computed(() => {
      const columns = sourceColumns.value
      const byId = new Map(columns.map((column, index) => [getColumnId(column, index), column]))
      return columnState.order
        .map(id => byId.get(id))
        .filter((column): column is DataTableColumn<DefaultRow> => Boolean(column))
    })

    // 根据列设置过滤需要渲染的顶层列。
    const visibleColumns = computed(() => orderedColumns.value.filter((column, index) => {
      const sourceIndex = sourceColumns.value.indexOf(column)
      const id = getColumnId(column, sourceIndex >= 0 ? sourceIndex : index)
      return !columnState.hidden[id]
    }))

    // 拖拽或排序后仍使用原始列索引生成无 prop 列的稳定标识。
    const getColumnStateId = (column: DataTableColumn<DefaultRow>, index: number) => {
      const sourceIndex = sourceColumns.value.indexOf(column)
      return getColumnId(column, sourceIndex >= 0 ? sourceIndex : index)
    }

    // 列设置面板切换列的显示状态。
    const updateColumnVisibility = (column: DataTableColumn<DefaultRow>, index: number, visible: boolean) => {
      if (isSpecialColumn(column)) return
      columnState.hidden[getColumnStateId(column, index)] = !visible
      saveColumnState()
      emit('column-visibility-change', visibleColumns.value)
    }

    // 使用 HTML5 drag 事件调整顶层列顺序。
    const moveColumn = (sourceId: string, targetId: string) => {
      if (sourceId === targetId) return
      const sourceIndex = columnState.order.indexOf(sourceId)
      const targetIndex = columnState.order.indexOf(targetId)
      if (sourceIndex < 0 || targetIndex < 0) return

      const nextOrder = [...columnState.order]
      nextOrder.splice(sourceIndex, 1)
      nextOrder.splice(targetIndex, 0, sourceId)
      columnState.order = nextOrder
      saveColumnState()
      emit('column-order-change', orderedColumns.value)
    }

    // 恢复 columns 初始顺序和 hidden 配置，同时删除已保存的用户配置。
    const resetColumnSettings = () => {
      columnState.order = sourceColumns.value.map(getColumnId)
      columnState.hidden = Object.fromEntries(
        sourceColumns.value.map((column, index) => [getColumnId(column, index), Boolean(column.hidden)])
      )

      const settings = props.columnSettings
      if (isColumnSettings(settings) && settings.storageKey && typeof localStorage !== 'undefined') {
        localStorage.removeItem(settings.storageKey)
      }
    }

    // Element Plus 的 getSelectionRows 只返回当前页，这两个方法返回跨页累计结果。
    // 返回所有页面累计选中的行和 key，供批量操作使用。
    const getPreservedSelectionRows = () => Array.from(selectedRows.values())
    const getPreservedSelectionKeys = () => Array.from(selectedRows.keys())

    // 统一触发跨页选中事件，避免不同入口返回的数据不一致。
    const notifyPreservedSelectionChange = () => {
      emit('preserved-selection-change', getPreservedSelectionRows(), getPreservedSelectionKeys())
    }

    // 同时清理 Element Plus 当前页选中状态和组件维护的跨页集合。
    const clearSelection = () => {
      selectedRows.clear()
      tableRef.value?.clearSelection()
      notifyPreservedSelectionChange()
    }

    // 先转发原生 selection-change，再同步跨页选中集合。
    const handleSelectionChange = (selection: DefaultRow[]) => {
      const userHandler = (attrs.onSelectionChange ?? attrs['onSelection-change']) as ((selection: DefaultRow[]) => void) | undefined
      userHandler?.(selection)

      if (!props.preserveSelection || syncingSelection.value) return

      const currentRows = props.data
      const currentKeys = new Set<SelectionKey>()
      currentRows.forEach(row => {
        const key = getRowKey(row, rowKey.value)
        if (key !== undefined) currentKeys.add(key)
      })

      currentRows.forEach(row => {
        const key = getRowKey(row, rowKey.value)
        if (key === undefined) return
        if (selection.includes(row)) {
          selectedRows.set(key, row)
        } else {
          selectedRows.delete(key)
        }
      })

      selectedRows.forEach((_, key) => {
        if (!currentKeys.has(key)) return
        if (!selection.some(row => getRowKey(row, rowKey.value) === key)) {
          selectedRows.delete(key)
        }
      })

      notifyPreservedSelectionChange()
    }

    // 接口切页或刷新数据后，重新勾选当前页中已存在的行。
    const restoreSelection = async () => {
      if (!props.preserveSelection || !rowKey.value) return
      await nextTick()
      syncingSelection.value = true
      props.data.forEach(row => {
        const key = getRowKey(row, rowKey.value)
        if (key !== undefined && selectedRows.has(key)) {
          tableRef.value?.toggleRowSelection(row, true)
          selectedRows.set(key, row)
        }
      })
      syncingSelection.value = false
    }

    // 页码变化只回调父组件，不在组件内部请求接口。
    const handlePaginationCurrentChange = (page: number) => {
      const pagination = resolvedPagination.value
      pagination?.onCurrentChange?.(page)
      pagination?.['onUpdate:current-page']?.(page)
    }

    // 每页条数变化同样交由父组件修改查询条件并重新请求。
    const handlePaginationSizeChange = (pageSize: number) => {
      const pagination = resolvedPagination.value
      pagination?.onSizeChange?.(pageSize)
      pagination?.['onUpdate:page-size']?.(pageSize)
    }

    // columns 是配置数据，组件递归转换成 ElTableColumn 节点。
    const renderColumn = (column: DataTableColumn<DefaultRow>, index: number): VNodeChild => {
      if (columnState.hidden[getColumnStateId(column, index)]) return null

      const children = column.children
      const render = column.render
      const columnSlots = column.slots
      const externalSlot = column.prop
        ? slots[column.prop]
        : column.columnKey
          ? slots[String(column.columnKey)]
          : undefined
      const columnProps = { ...column } as Record<string, unknown>
      delete columnProps.hidden
      delete columnProps.children
      delete columnProps.render
      delete columnProps.slots

      // 远程分页下，index 默认显示全局序号。用户传入 index 时保留原生行为。
      if (column.type === 'index' && column.index === undefined && resolvedPagination.value) {
        const currentPage = resolvedPagination.value.currentPage ?? 1
        const pageSize = resolvedPagination.value.pageSize ?? 20
        columnProps.index = (rowIndex: number) => (currentPage - 1) * pageSize + rowIndex + 1
      }

      const columnVNodeSlots: Record<string, (scope: any) => VNodeChild> = {}

      if (children?.length) {
        columnVNodeSlots.default = () => children.map((child: DataTableColumn<DefaultRow>, childIndex: number) => renderColumn(child, childIndex))
      }

      if (render) {
        columnVNodeSlots.default = (scope) => getSlotValue(scope, render)
      } else if (columnSlots?.default) {
        columnVNodeSlots.default = (scope) => getSlotValue(scope, columnSlots.default)
      } else if (externalSlot) {
        columnVNodeSlots.default = scope => externalSlot(scope)
      }

      if (columnSlots?.header) {
        columnVNodeSlots.header = (scope) => columnSlots.header?.(scope as HeaderRenderScope<DefaultRow>)
      }

      if (columnSlots?.filter) {
        columnVNodeSlots.filter = (scope) => columnSlots.filter?.(scope as FilterRenderScope<DefaultRow>)
      }

      return (
        <ElTableColumn
          {...columnProps}
          v-slots={columnVNodeSlots}
        />
      )
    }

    // 移除组件自定义事件后，把剩余属性和原生表格事件传给 ElTable。
    const tableAttrs = computed(() => {
      const rest = { ...attrs }
      delete rest.onSelectionChange
      delete rest['onSelection-change']
      delete rest.onPreservedSelectionChange

      return {
        ...rest,
        onSelectionChange: handleSelectionChange
      }
    })

    // 列设置只管理顶层列，避免拖拽破坏多级表头的父子结构。
    const renderColumnSettings = () => {
      if (!isColumnSettings(props.columnSettings)) return null

      return (
        <ElPopover placement="bottom-end" width="260" trigger="click">
          {{
            reference: () => <ElButton link type="primary">列设置</ElButton>,
            default: () => (
              <div class="data-table__column-settings">
                <div class="data-table__column-settings-title">列设置</div>
                <div class="data-table__column-settings-list">
                  {orderedColumns.value.map((column, index) => {
                    const id = getColumnStateId(column, index)
                    const visible = !columnState.hidden[id]
                    const canDrag = props.columnSettings && props.columnSettings.draggable && !isSpecialColumn(column)

                    return (
                      <div
                        key={id}
                        class={{
                          'data-table__column-setting': true,
                          'is-draggable': canDrag
                        }}
                        draggable={canDrag}
                        onDragstart={(event) => {
                          draggedColumnId.value = id
                          event.dataTransfer?.setData('text/plain', id)
                        }}
                        onDragover={(event) => event.preventDefault()}
                        onDrop={(event) => {
                          event.preventDefault()
                          const sourceId = draggedColumnId.value || event.dataTransfer?.getData('text/plain')
                          if (sourceId) moveColumn(sourceId, id)
                          draggedColumnId.value = undefined
                        }}
                      >
                        <ElCheckbox
                          modelValue={visible}
                          disabled={isSpecialColumn(column)}
                          onChange={(value) => updateColumnVisibility(column, index, Boolean(value))}
                        >
                        {column.label || column.prop || `列 ${index + 1}`}
                        </ElCheckbox>
                      </div>
                    )
                  })}
                </div>
                <ElButton link type="primary" onClick={resetColumnSettings}>恢复默认</ElButton>
              </div>
            )
          }}
        </ElPopover>
      )
    }

    // toolbar 插槽和列设置按钮共用顶部工具栏区域。
    const renderToolbar = () => {
      const toolbar = slots.toolbar?.()
      const settings = renderColumnSettings()
      if (!toolbar && !settings) return null

      return (
        <div class="data-table__toolbar">
          <div class="data-table__toolbar-content">{toolbar}</div>
          {settings && <div class="data-table__toolbar-actions">{settings}</div>}
        </div>
      )
    }

    // pagination 对象中的原生属性和事件会映射到 ElPagination。
    const renderPagination = () => {
      const pagination = resolvedPagination.value
      if (!pagination) return null

      // 只有 autoClampPage 是组件自定义字段，其余属性和事件全部继续透传。
      const paginationProps = { ...pagination } as Record<string, unknown>
      delete paginationProps.autoClampPage

      // 动态事件名由 Vue 运行时处理，Element Plus 的 JSX 类型声明无法完整描述透传对象。
      const paginationVNodeProps = {
        ...paginationProps,
        onCurrentChange: handlePaginationCurrentChange,
        onSizeChange: handlePaginationSizeChange
      } as any

      return (
        <div class="data-table__pagination">
          <ElPagination {...paginationVNodeProps} />
        </div>
      )
    }

    // columns、数据和分页状态都是父组件输入，变化时同步内部展示状态。
    watch(sourceColumns, syncColumnState, { immediate: true, deep: true })
    watch(() => [props.data, props.preserveSelection, rowKey.value], restoreSelection, { deep: true })
    // total 减少导致当前页超出最大页时，通知父组件重新请求上一页。
    watch(() => [
      resolvedPagination.value?.currentPage,
      resolvedPagination.value?.pageSize,
      resolvedPagination.value?.total
    ], () => {
      const pagination = resolvedPagination.value
      if (!pagination?.autoClampPage) return

      const currentPage = pagination.currentPage ?? 1
      const pageSize = pagination.pageSize ?? 20
      const total = pagination.total ?? 0
      const maxPage = Math.max(1, Math.ceil(total / pageSize))
      if (currentPage > maxPage) handlePaginationCurrentChange(maxPage)
    })
    watch(() => props.columnSettings, () => {
      columnStateReady.value = false
      syncColumnState()
    }, { deep: true })

    // 组件销毁后释放跨页选中数据引用。
    onBeforeUnmount(() => {
      selectedRows.clear()
    })

    // 用一个组件 ref 代理内部 ElTable，保持 Element Plus 方法可直接调用。
    const exposed = new Proxy({} as DataTableInstance<DefaultRow>, {
      get (_, key: string | symbol) {
        if (key === 'clearSelection') return clearSelection
        if (key === 'getPreservedSelectionRows') return getPreservedSelectionRows
        if (key === 'getPreservedSelectionKeys') return getPreservedSelectionKeys
        if (key === 'resetColumnSettings') return resetColumnSettings

        const value = tableRef.value?.[key as keyof TableInstance]
        return typeof value === 'function' ? value.bind(tableRef.value) : value
      }
    })

    expose(exposed)

    return () => {
      const tableSlots = { ...slots }
      delete tableSlots.toolbar
      const tableProps = {
        border: true,
        stripe: true,
        showOverflowTooltip: true,
        emptyText: '暂无数据',
        ...tableAttrs.value,
        ref: tableRef,
        data: props.data
      }
      return (
        <div class="data-table">
          {renderToolbar()}
          <div class="data-table__body" v-loading={props.loading}>
            <ElTable
              {...tableProps}
              v-slots={{
                ...tableSlots,
                default: () => [
                  slots.default?.(),
                  visibleColumns.value.map(renderColumn)
                ]
              }}
            />
          </div>
          {renderPagination()}
        </div>
      )
    }
  }
})

// TSX 调用时让 data、columns 和跨页选中回调共享同一个行类型。
type DataTablePublicProps<T extends DefaultRow> =
  Omit<InstanceType<typeof DataTable>['$props'], keyof DataTableProps> &
  TableProps<T> & DataTableProps<T> & {
    onPreservedSelectionChange?: (rows: T[], keys: SelectionKey[]) => void
  }

export default DataTable as new <T extends DefaultRow = DefaultRow>() => {
  $props: DataTablePublicProps<T>
}

export * from './types'
