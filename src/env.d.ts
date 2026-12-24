/// <reference types="vite/client" />
declare const __APP_BUILD_ID__: string

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<object, object, any>
  export default component
}

declare module 'mockjs'

declare module 'vite-plugin-eslint' {
  import type { Plugin } from 'vite'

  type EslintPluginOptions = Record<string, unknown>

  const eslintPlugin: (options?: EslintPluginOptions) => Plugin

  export default eslintPlugin
}

declare module 'postcss-import' {
  import type { AcceptedPlugin } from 'postcss'

  const postcssImport: AcceptedPlugin

  export default postcssImport
}
