<script setup lang="ts">
import AccOrderComplaintPage from '@/views/gamer/accordercomplaint/index.vue'
import AccOrderReviewPage from '@/views/gamer/accorderreview/index.vue'
import ServiceOrderComplaintPage from '@/views/gamer/serviceordercomplaint/index.vue'
import ServiceOrderReviewPage from '@/views/gamer/serviceorderreview/index.vue'

defineOptions({ name: 'GamerComplaintsCenter' })

const route = useRoute()

const allTabs = [
  { key: 'service', label: '打手订单投诉', icon: 'ep:warning', component: ServiceOrderComplaintPage },
  { key: 'companion', label: '陪玩订单投诉', icon: 'ep:headset', component: AccOrderComplaintPage },
  { key: 'serviceReview', label: '打手订单评价', icon: 'ep:star', component: ServiceOrderReviewPage },
  { key: 'companionReview', label: '陪玩订单评价', icon: 'ep:chat-dot-round', component: AccOrderReviewPage },
] as const

const availableTabs = computed(() => {
  const raw = String((route.meta.query as Record<string, unknown> | undefined)?.tabs || '')
  if (!raw) return allTabs
  const allowed = new Set(raw.split(',').filter(Boolean))
  const filtered = allTabs.filter(item => allowed.has(item.key))
  return filtered.length ? filtered : allTabs
})

const activeTab = shallowRef<string>('service')

watch(
  () => [route.query.tab, availableTabs.value],
  () => {
    const requested = String(route.query.tab || '')
    if (availableTabs.value.some(t => t.key === requested)) {
      activeTab.value = requested
    }
    else if (!availableTabs.value.some(t => t.key === activeTab.value)) {
      activeTab.value = availableTabs.value[0]?.key || 'service'
    }
  },
  { immediate: true },
)

const currentComponent = computed(
  () => availableTabs.value.find(item => item.key === activeTab.value)?.component || ServiceOrderComplaintPage,
)
</script>

<template>
  <section class="complaints-center">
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
