<script setup lang="ts">
import { DepositRechargeApi } from '@/api/gamer/depositrecharge'
import { DepositTransferApi } from '@/api/gamer/deposittransfer'
import { UserIncomeExpenseDetailApi } from '@/api/gamer/userincomeexpensedetail'
import SummaryCard from '@/components/SummaryCard/index.vue'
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

const summaryLoading = shallowRef(false)
const counts = reactive({
  incomeTotal: 0,
  rechargePaidTotal: 0,
  rechargePendingTotal: 0,
  transferTotal: 0,
})

async function loadCounts() {
  summaryLoading.value = true
  try {
    const [inc, recPaid, recUnpaid, trans] = await Promise.all([
      UserIncomeExpenseDetailApi.getUserIncomeExpenseDetailPage({ pageNo: 1, pageSize: 1 }).catch(() => ({ total: 0 })),
      DepositRechargeApi.getDepositRechargePage({ pageNo: 1, pageSize: 1, payStatus: 1 }).catch(() => ({ total: 0 })),
      DepositRechargeApi.getDepositRechargePage({ pageNo: 1, pageSize: 1, payStatus: 0 }).catch(() => ({ total: 0 })),
      DepositTransferApi.getDepositTransferPage({ pageNo: 1, pageSize: 1 }).catch(() => ({ total: 0 })),
    ])
    counts.incomeTotal = Number(inc?.total || 0)
    counts.rechargePaidTotal = Number(recPaid?.total || 0)
    counts.rechargePendingTotal = Number(recUnpaid?.total || 0)
    counts.transferTotal = Number(trans?.total || 0)
  }
  finally {
    summaryLoading.value = false
  }
}

onMounted(loadCounts)
</script>

<template>
  <section class="finance-funds">
    <!-- 财务资金页保留 4 格 KPI 汇总条 -->
    <el-row :gutter="14" class="mb-2">
      <el-col :xs="24" :sm="12" :lg="6" class="mb-3">
        <el-card shadow="never" :loading="summaryLoading">
          <SummaryCard
            title="收支流水总笔数"
            icon="ep:tickets"
            icon-color="bg-blue-50"
            icon-bg-color="text-blue-600"
            :value="counts.incomeTotal"
            suffix=" 笔"
          />
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :lg="6" class="mb-3">
        <el-card shadow="never" :loading="summaryLoading">
          <SummaryCard
            title="已支付存单充值"
            icon="ep:coin"
            icon-color="bg-emerald-50"
            icon-bg-color="text-emerald-600"
            :value="counts.rechargePaidTotal"
            suffix=" 笔"
          />
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :lg="6" class="mb-3">
        <el-card shadow="never" :loading="summaryLoading">
          <SummaryCard
            title="未支付充值单"
            icon="ep:clock"
            icon-color="bg-amber-50"
            icon-bg-color="text-amber-600"
            :value="counts.rechargePendingTotal"
            suffix=" 笔"
          />
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :lg="6" class="mb-3">
        <el-card shadow="never" :loading="summaryLoading">
          <SummaryCard
            title="存单划转记录"
            icon="ep:switch"
            icon-color="bg-indigo-50"
            icon-bg-color="text-indigo-600"
            :value="counts.transferTotal"
            suffix=" 笔"
          />
        </el-card>
      </el-col>
    </el-row>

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
