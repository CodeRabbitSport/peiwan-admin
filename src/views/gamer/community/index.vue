<script setup lang="ts">
import ArticlePage from '@/views/gamer/article/index.vue'
import ArticleCategoryPage from '@/views/gamer/articlecategory/index.vue'
import ConversationPage from '@/views/gamer/conversation/index.vue'
import UserMomentPage from '@/views/gamer/usermoment/index.vue'

defineOptions({ name: 'GamerCommunityCenter' })

const route = useRoute()

const allTabs = [
  { key: 'moment', label: '动态管理（含互动明细抽屉）', icon: 'ep:chat-line-square', component: UserMomentPage },
  { key: 'article', label: '文章与公告', icon: 'ep:document', component: ArticlePage },
  { key: 'articlecategory', label: '文章分类', icon: 'ep:folder', component: ArticleCategoryPage },
  { key: 'conversation', label: '私信会话巡检', icon: 'ep:message', component: ConversationPage },
] as const

const availableTabs = computed(() => {
  const raw = String((route.meta.query as Record<string, unknown> | undefined)?.tabs || '')
  if (!raw) return allTabs
  const allowed = new Set(raw.split(',').filter(Boolean))
  const filtered = allTabs.filter(item => allowed.has(item.key))
  return filtered.length ? filtered : allTabs
})

const activeTab = shallowRef<string>('moment')

watch(
  () => [route.query.tab, availableTabs.value],
  () => {
    const requested = String(route.query.tab || '')
    if (availableTabs.value.some(t => t.key === requested)) {
      activeTab.value = requested
    }
    else if (!availableTabs.value.some(t => t.key === activeTab.value)) {
      activeTab.value = availableTabs.value[0]?.key || 'moment'
    }
  },
  { immediate: true },
)

const currentComponent = computed(
  () => availableTabs.value.find(item => item.key === activeTab.value)?.component || UserMomentPage,
)
</script>

<template>
  <section class="community-center">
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
