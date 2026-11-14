<script setup lang="ts">
import { ElMessage } from 'element-plus'
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { SystemConfigApi } from '@/api/gamer/systemconfig'
import { useAppStore } from '@/store/modules/app'

import { resolveView, routeNameOf } from './catalog'
import CategoryPage from './components/CategoryPage.vue'
import Overview from './components/Overview.vue'
import { createSettings } from './useSettings'

/** 设置中心：合并「系统配置」与「页面设置」。菜单 component = system/settings/index?cat=<分类 id>。 */
defineOptions({ name: 'SettingsCenter' })

const route = useRoute()
const router = useRouter()
const appStore = useAppStore()
const store = createSettings({
  list: () => SystemConfigApi.getSystemConfigPage(),
  update: params => SystemConfigApi.updateSystem(params),
})

const view = computed(() => resolveView({ cat: (route.meta?.query as any)?.cat, tab: route.query.tab }))

/** 切到某分类的某个 Tab：同一分类只改地址参数，不同分类打开对应菜单。 */
function go(cat: string, tab?: string) {
  const name = routeNameOf(cat)
  const query = tab ? { tab } : {}
  if (router.hasRoute(name)) router.push({ name, query })
  else ElMessage.warning('当前账号没有该分类的菜单权限')
}
function home() {
  go('overview')
}
function onSaved(key: string, value: unknown) {
  if (key === 'siteConfigSiteName' && value) appStore.setSiteName(String(value))
  if (key === 'siteConfigLogoUrl' && value) appStore.setSiteLogoUrl(String(value))
}

async function load() {
  try {
    await store.load()
  }
  catch (error) {
    console.error('加载配置失败:', error)
    ElMessage.error('加载配置失败')
  }
}
onMounted(load)
</script>

<template>
  <ContentWrap>
    <div v-loading="store.loading.value" class="settings-center">
      <Overview v-if="view.view === 'overview'" :store="store" @go="go" />
      <CategoryPage
        v-else :store="store" :category="view.category" :tab="view.tab"
        @go="go" @home="home" @saved="onSaved"
      />
    </div>
  </ContentWrap>
</template>

<style scoped>
.settings-center {
  min-height: 480px;
}
</style>
