import { createApp } from 'vue'
import { router, routerGuard, dynamicRoutes } from '@/router' // 一定要放在样式前面
import App from './App.vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/theme-chalk/index.css'
import '@/assets/style/index.scss'
async function bootstrap () {
  const app = createApp(App)
  app.use(createPinia())
  // 加载动态路由（确保 layout 子路由已注册）
  await dynamicRoutes(router)
  // 注册路由守卫（如权限判断）
  routerGuard(router)
  app.use(router)
  app.use(ElementPlus, { locale: zhCn })
  app.mount('#app')
}
bootstrap()
