import { defineConfig, loadEnv, UserConfigExport, ConfigEnv } from 'vite'
import { viteMockServe } from 'vite-plugin-mock'
import vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'
import { randomUUID } from 'node:crypto'
import { resolve } from 'path'
import eslintPlugin from 'vite-plugin-eslint'
import { createHtmlPlugin } from 'vite-plugin-html'
import compression from 'vite-plugin-compression'
import { visualizer } from 'rollup-plugin-visualizer' // 性能分析，打开stats.html，查看打包情况
import legacy from '@vitejs/plugin-legacy'
import AutoImport from 'unplugin-auto-import/vite'
import postcssImport from 'postcss-import'
import autoprefixer from 'autoprefixer'
import browserslist from 'browserslist' // 统一js/css兼容性
import checker from 'vite-plugin-checker'
import externalGlobals from 'rollup-plugin-external-globals'
const browserslistConfig = browserslist.loadConfig({ path: '.' }) // npx browserslist "> 0.02%, last 2 versions,Firefox ESR,not dead" 查询兼容的浏览器
const externalGlobalsConfig = {
  vue: 'Vue',
  axios: 'axios',
  'vue-demi': 'VueDemi', // 用了pinia必须配置
  'vue-router': 'VueRouter',
  qs: 'Qs',
  pinia: 'Pinia'
}

const cdn = {
  css: [],
  js: [
    {
      // vue
      url: 'https://cdn.jsdelivr.net/npm/vue@3.5.45/dist/vue.global.prod.js',
      rel: 'preload' // preload | prefetch
    },
    {
      // vue-demi pinia 前置插件
      url: 'https://cdn.jsdelivr.net/npm/vue-demi@0.14.10/lib/index.iife.js',
      rel: 'preload'
    },
    {
      // pinia
      url: 'https://cdn.jsdelivr.net/npm/pinia@3.0.4/dist/pinia.iife.prod.js',
      rel: 'preload'
    },
    {
      // vue-router
      url: 'https://cdn.jsdelivr.net/npm/vue-router@4.5.0/dist/vue-router.global.prod.js',
      rel: 'preload'
    },
    {
      // axios
      url: 'https://cdn.jsdelivr.net/npm/axios@1.21.1/dist/axios.min.js',
      rel: 'preload'
    },
    {
      // qs
      url: 'https://cdn.jsdelivr.net/npm/qs@6.14.3/dist/qs.min.js',
      rel: 'preload'
    }
  ]
}

export default ({ mode, command }: ConfigEnv): UserConfigExport => {
  // CDN dependencies are opt-in so local previews do not depend on external network access.
  const env = loadEnv(mode, process.cwd())
  const useCdn = env.VITE_APP_USE_CDN === 'true'
  const buildId = command === 'build' ? randomUUID() : ''
  return defineConfig({
    // 部署在二级目录下，也需要加个二级目录
    base: env.VITE_APP_PUBLIC_PATH,
    define: { __APP_BUILD_ID__: JSON.stringify(buildId) },
    plugins: [
      {
        name: 'app-build-version',
        apply: 'build',
        generateBundle () {
          this.emitFile({
            type: 'asset',
            fileName: 'version.json',
            source: JSON.stringify({ buildId })
          })
        }
      },
      vue(),
      createHtmlPlugin({
        minify: true,
        entry: 'src/main.ts',
        // template: 'public/index.html',
        inject: {
          data: {
            title: 'Vue App',
            //  出现souceMap找不情况，需换链接, 如果是把资源文件放在自己的库中，需下载对应的map文件。
            cdn: {
              css: useCdn ? cdn.css : [],
              js: useCdn ? cdn.js : []
            }
          }
        }
      }),
      vueJsx(),
      ...(command === 'serve'
        ? [eslintPlugin({
            include: ['src/**/*.{js,ts,jsx,tsx,vue}'],
            exclude: ['./node\_modules/**', './dist'],
            cache: true
          })]
        : []),
      compression(),
      visualizer(),
      legacy({
        targets: browserslistConfig,
        additionalLegacyPolyfills: [
          'regenerator-runtime/runtime',
          'core-js/modules/es.array.flat-map.js', // Chrome 63 的刚需
          'core-js/modules/es.object.values.js', //  51-53 版本的刚需
          'core-js/modules/es.promise.finally.js' // 许多 UI 库会用到
        ],
        // 关键：现代模式补丁（针对那些支持 ESM 但 API 不全的浏览器，如 Chrome 63）
        modernPolyfills: [
          'es.array.flat-map',
          'es.object.values'
        ],
        polyfills: true
      }),
      AutoImport({
        include: [
          /\.[tj]sx?$/, // .ts, .tsx, .js, .jsx
          /\.vue$/, /\.vue\?vue/, // .vue
          /\.md$/ // .md
        ],
        imports: [
          'vue',
          {
            'vue-router': [
              'useLink',
              'useRoute',
              'useRouter',
              'onBeforeRouteLeave',
              'onBeforeRouteUpdate',
              'createRouter',
              'createWebHistory'
            ]
          },
          {
            '@vueuse/core': [
              'useStorage'
            ]
          }
        ],
        dts: 'src/auto-import.d.ts',
        vueTemplate: false,
        eslintrc: {
          enabled: true,
          filepath: './.eslintrc-auto-import.json',
          globalsPropValue: true
        }
      }),
      viteMockServe({
        // default
        mockPath: 'src/mock',
        watchFiles: true,
        enable: env.VITE_APP_CURRENT_MODE === 'development'
      }),
      ...(command === 'serve'
        ? [checker({
            typescript: true
          })]
        : []),
      ...(useCdn
        ? [{
            ...externalGlobals(externalGlobalsConfig),
            enforce: 'post',
            apply: 'build'
          }]
        : [])
    ],
    // optimizeDeps: {
    //   // 开发中预先打包，加速这些依赖项的加载和解析，提升开发体验
    //   include: Object.keys(externalGlobalsConfig)
    // },
    css: {
      preprocessorOptions: {
        scss: {
          // 去除 @charset utf-8警告
          charset: false
        }
      },
      postcss: {
        plugins: [
          postcssImport,
          autoprefixer
        ]
      }
    },
    resolve: { alias: { '@': resolve(import.meta.dirname, 'src') } },
    server: {
      // 指定服务网络,不然只会显示本地的
      host: '0.0.0.0',
      proxy: {
        '/api': {
          target: '127.0.0.1',
          changeOrigin: true,
          rewrite: path => path.replace(/^\/api/, '')
        }
      }
    },
    build: {
      // cssMinify: false, //打包不会压缩 CSS，会保留原始结构，可查看css打包异常
      outDir: './dist/',
      sourcemap: false,
      cssCodeSplit: true, // 开发环境和测试环境样式不一致可尝试设置false，紧急上线时用
      minify: 'oxc',
      chunkSizeWarningLimit: 2000, // chunks 大小限制
      rolldownOptions: {
        output: {
          chunkFileNames: 'static/js/[name]-[hash].js',
          entryFileNames: 'static/js/[name]-[hash].js',
          assetFileNames: 'static/[ext]/[name]-[hash].[ext]',
          minify: {
            compress: {
              dropConsole: env.VITE_APP_CURRENT_MODE === 'production',
              dropDebugger: env.VITE_APP_CURRENT_MODE === 'production'
            }
          },
          manualChunks: id => {
            if (id.includes('node_modules')) { // 超大静态资源拆分
              return id.toString().split('node_modules/')[1].split('/')[0].toString()
            }
          }
        },
        external: useCdn ? Object.keys(externalGlobalsConfig) : [],
        checks: {
          bundlerTimings: false
        }
      }
    }
  })
}
