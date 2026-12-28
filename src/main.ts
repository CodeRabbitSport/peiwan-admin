// 引入unocss css
import '@/plugins/unocss'

// 导入全局的svg图标
import '@/plugins/svgIcon'

// 初始化多语言
import { setupI18n } from '@/plugins/vueI18n'

// 引入状态管理
import { setupStore } from '@/store'
import { CACHE_KEY, useCache } from '@/hooks/web/useCache'

// 全局组件
import { setupGlobCom } from '@/components'

// 引入 element-plus
import { setupElementPlus } from '@/plugins/elementPlus'

// 引入 form-create
import { setupFormCreate } from '@/plugins/formCreate'

// 引入全局样式
import '@/styles/index.scss'

// 引入动画
import '@/plugins/animate.css'

// 路由
import router, { setupRouter } from '@/router'

// 指令
import { setupAuth, setupMountedFocus } from '@/directives'

import { createApp } from 'vue'

import App from './App.vue'

import './permission'

// import '@/plugins/tongji' // 百度统计
import Logger from '@/utils/Logger'

import VueDOMPurifyHTML from 'vue-dompurify-html' // 解决v-html 的安全隐患

// 创建实例
const setupAll = async () => {
  const app = createApp(App)

  await setupI18n(app)

  setupStore(app)

  // 旧版巡检会缓存访问租户，登录账号固定视角后不再代入其他租户。
  useCache().wsCache.delete(CACHE_KEY.VisitTenantId)

  // 获取租户信息和网站配置
  const { useAppStoreWithOut } = await import('@/store/modules/app')
  const appStore = useAppStoreWithOut()

  // 在应用挂载前清理历史暗色状态，避免系统暗色或旧缓存影响全站样式。
  appStore.setIsDark(false)

  // 先加载租户信息
  await appStore.loadTenantByWebsite()

  // 加载网站配置（Logo和名称）
  await appStore.loadSiteConfig()

  setupGlobCom(app)

  setupElementPlus(app)

  setupFormCreate(app)

  setupRouter(app)

  // directives 指令
  setupAuth(app)
  setupMountedFocus(app)

  await router.isReady()

  app.use(VueDOMPurifyHTML)

  app.mount('#app')
}

setupAll()

Logger.prettyPrimary(`欢迎使用`, import.meta.env.VITE_APP_TITLE)
