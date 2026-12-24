import type { PaginationProps } from 'element-plus'
import type { TableInstance } from 'element-plus/es/components/table'
import type { TableColumnProps } from 'element-plus/es/components/table/src/table-column/defaults'
import type { DefaultRow, TableColumnCtx } from 'element-plus/es/components/table/src/table/defaults'
import type { VNodeChild } from 'vue'

/** TSX 单元格渲染函数接收的上下文 */
export type CellRenderScope<T extends DefaultRow = DefaultRow> = {
  row: T
  column: TableColumnCtx<T>
  $index: number
  cellValue: unknown
}

/** 列 header 插槽的上下文 */
export type HeaderRenderScope<T extends DefaultRow = DefaultRow> = {
  column: TableColumnCtx<T>
  $index: number
}

/** 列 filter 插槽的上下文 */
export type FilterRenderScope<T extends DefaultRow = DefaultRow> = {
  column: TableColumnCtx<T>
  $index: number
}

type PaginationEventHandler = (...args: any[]) => unknown

/** Element Plus 原生列属性，加上表格配置需要的扩展字段 */
export type DataTableColumn<T extends DefaultRow = DefaultRow> = TableColumnProps<T> & {
  hidden?: boolean
  children?: DataTableColumn<T>[]
  render?: (scope: CellRenderScope<T>) => VNodeChild
  slots?: {
    default?: (scope: CellRenderScope<T>) => VNodeChild
    header?: (scope: HeaderRenderScope<T>) => VNodeChild
    filter?: (scope: FilterRenderScope<T>) => VNodeChild
  }
}

/** 分页配置。false 表示不渲染分页，其余字段会传给 ElPagination */
export type DataTablePagination = false | (
  Omit<Partial<PaginationProps>, 'currentPage' | 'pageSize' | 'total'> & {
    currentPage?: number
    pageSize?: number
    total?: number
    autoClampPage?: boolean
    onCurrentChange?: (currentPage: number) => void
    onSizeChange?: (pageSize: number) => void
    onPrevClick?: (page: number) => void
    onNextClick?: (page: number) => void
    onChange?: (currentPage: number, pageSize: number) => void
    'onUpdate:current-page'?: (currentPage: number) => void
    'onUpdate:page-size'?: (pageSize: number) => void
    [key: `on${string}`]: PaginationEventHandler | undefined
  }
)

/** 列设置配置。storageKey 存在时才会保存到 localStorage */
export type ColumnSettings = false | {
  draggable?: boolean
  storageKey?: string
}

/** 表格自身的扩展属性 */
export type DataTableProps<T extends DefaultRow = DefaultRow> = {
  data?: T[]
  columns?: DataTableColumn<T>[]
  pagination?: DataTablePagination
  loading?: boolean
  preserveSelection?: boolean
  columnSettings?: ColumnSettings
}

/** 组件 ref 类型，包含 Element Plus 表格方法和跨页能力 */
export type DataTableInstance<T extends DefaultRow = DefaultRow> = TableInstance & {
  getPreservedSelectionRows: () => T[]
  getPreservedSelectionKeys: () => Array<string | number>
  resetColumnSettings: () => void
}
