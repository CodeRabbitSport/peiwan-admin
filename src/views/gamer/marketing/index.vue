<script setup lang="ts">
import CouponPage from '@/views/gamer/coupon/index.vue'
import PrizeGroupPage from '@/views/gamer/prizegroup/index.vue'
import UserCouponPage from '@/views/gamer/usercoupon/index.vue'
import UserCouponUsagePage from '@/views/gamer/usercouponusage/index.vue'

defineOptions({ name: 'GamerMarketingCenter' })

const route = useRoute()

const allTabs = [
  { key: 'coupon', label: '优惠券与发券', icon: 'ep:ticket', component: CouponPage },
  { key: 'usercoupon', label: '用户领券明细', icon: 'ep:Postcard', component: UserCouponPage },
  { key: 'usage', label: '核销记录', icon: 'ep:circle-check', component: UserCouponUsagePage },
  { key: 'prizegroup', label: '盲盒奖品组与奖池', icon: 'ep:present', component: PrizeGroupPage },
] as const

const availableTabs = computed(() => {
  const raw = String((route.meta.query as Record<string, unknown> | undefined)?.tabs || '')
  if (!raw) return allTabs
  const allowed = new Set(raw.split(',').filter(Boolean))
  const filtered = allTabs.filter(item => allowed.has(item.key))
  return filtered.length ? filtered : allTabs
})

const activeTab = shallowRef<string>('coupon')

watch(
  () => [route.query.tab, availableTabs.value],
  () => {
    const requested = String(route.query.tab || '')
    if (availableTabs.value.some(t => t.key === requested)) {
      activeTab.value = requested
    }
    else if (!availableTabs.value.some(t => t.key === activeTab.value)) {
      activeTab.value = availableTabs.value[0]?.key || 'coupon'
    }
  },
  { immediate: true },
)

const currentComponent = computed(
  () => availableTabs.value.find(item => item.key === activeTab.value)?.component || CouponPage,
)
</script>

<template>
  <section class="marketing-center">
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
