<script setup lang="ts">
import DepositRechargePage from '@/views/gamer/depositrecharge/index.vue'
import DepositTransferPage from '@/views/gamer/deposittransfer/index.vue'
import UserIncomeExpensePage from '@/views/gamer/userincomeexpensedetail/index.vue'
import VirtualPaymentPage from '@/views/gamer/virtualpayment/index.vue'

defineOptions({ name: 'GamerFinanceFunds' })

const route = useRoute()

const allTabs = [
  { key: 'income', label: '资金收支流水', icon: 'ep:tickets', component: UserIncomeExpensePage },
  { key: 'recharge', label: '保证金 / 存单充值', icon: 'ep:coin', component: DepositRechargePage },
  { key: 'transfer', label: '存单划转记录', icon: 'ep:switch', component: DepositTransferPage },
  { key: 'virtual', label: 'iOS 虚拟支付', icon: 'ep:iphone', component: VirtualPaymentPage },
] as const

const availableTabs = computed(() => {
  const raw = String((route.meta.query as Record<string, unknown> | undefined)?.tabs || '')
  if (!raw) return allTabs
  const allowed = new Set(raw.split(',').filter(Boolean))
  const filtered = allTabs.filter(item => allowed.has(item.key))
  return filtered.length ? filtered : allTabs
})

const activeTab = shallowRef<string>('income')

watch(
  () => [route.query.tab, availableTabs.value],
  () => {
    const requested = String(route.query.tab || '')
    if (availableTabs.value.some(t => t.key === requested)) {
      activeTab.value = requested
    }
    else if (!availableTabs.value.some(t => t.key === activeTab.value)) {
      activeTab.value = availableTabs.value[0]?.key || 'income'
    }
  },
  { immediate: true },
)

const currentComponent = computed(
  () => availableTabs.value.find(item => item.key === activeTab.value)?.component || UserIncomeExpensePage,
)
</script>

<template>
  <section class="finance-funds">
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
