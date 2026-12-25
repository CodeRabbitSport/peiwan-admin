<script setup lang="ts">
import AreaPage from '@/views/system/area/index.vue'
import DictPage from '@/views/system/dict/index.vue'
import MenuPage from '@/views/system/menu/index.vue'
import NoticePage from '@/views/system/notice/index.vue'
import NotifyMessagePage from '@/views/system/notify/message/index.vue'
import NotifyTemplatePage from '@/views/system/notify/template/index.vue'
import RolePage from '@/views/system/role/index.vue'
import SensitiveWordPage from '@/views/system/sensitiveword/index.vue'

defineOptions({ name: 'HqPlatformSettings' })

const route = useRoute()

const allTabs = [
  { key: 'menu', label: '全局菜单树', icon: 'ep:menu', component: MenuPage },
  { key: 'role', label: '全局角色管理', icon: 'ep:lock', component: RolePage },
  { key: 'dict', label: '数据字典配置', icon: 'ep:collection', component: DictPage },
  { key: 'notice', label: '系统通知公告', icon: 'ep:bell', component: NoticePage },
  { key: 'sensitiveword', label: '敏感词风控', icon: 'ep:warning', component: SensitiveWordPage },
  { key: 'area', label: '行政地区库', icon: 'ep:location', component: AreaPage },
  { key: 'notifyTemplate', label: '站内信模板', icon: 'ep:message', component: NotifyTemplatePage },
  { key: 'notifyMessage', label: '站内信发送记录', icon: 'ep:chat-dot-round', component: NotifyMessagePage },
] as const

const availableTabs = computed(() => {
  const raw = String((route.meta.query as Record<string, unknown> | undefined)?.tabs || '')
  if (!raw) return allTabs
  const allowed = new Set(raw.split(',').filter(Boolean))
  const filtered = allTabs.filter(item => allowed.has(item.key))
  return filtered.length ? filtered : allTabs
})

const activeTab = shallowRef<string>('menu')

watch(
  () => [route.query.tab, availableTabs.value],
  () => {
    const requested = String(route.query.tab || '')
    if (availableTabs.value.some(t => t.key === requested)) {
      activeTab.value = requested
    }
    else if (!availableTabs.value.some(t => t.key === activeTab.value)) {
      activeTab.value = availableTabs.value[0]?.key || 'menu'
    }
  },
  { immediate: true },
)

const currentComponent = computed(
  () => availableTabs.value.find(item => item.key === activeTab.value)?.component || MenuPage,
)
</script>

<template>
  <section class="hq-platform-settings">
    <el-tabs v-model="activeTab" class="hub-tabs">
      <el-tab-pane v-for="tab in availableTabs" :key="tab.key" :name="tab.key">
        <template #label>
          <span class="flex items-center gap-1.5">
            <Icon :icon="tab.icon" />
            {{ tab.label }}
          </span>
        </template>
      </el-tab-pane>
    </el-tabs>

    <KeepAlive>
      <component :is="currentComponent" :key="activeTab" />
    </KeepAlive>
  </section>
</template>

<style scoped>
.hub-tabs {
  margin-bottom: 14px;
  padding: 0 18px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
}
.hub-tabs :deep(.el-tabs__header) {
  margin-bottom: 0;
}
.hub-tabs :deep(.el-tabs__nav-wrap::after) {
  display: none;
}
.hub-tabs :deep(.el-tabs__item) {
  height: 46px;
  font-size: 14px;
  font-weight: 500;
}
</style>
