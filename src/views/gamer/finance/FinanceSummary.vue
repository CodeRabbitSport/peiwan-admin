<script setup lang="ts">
import type { StaticsDashboardRespVO } from '@/api/gamer/statics'
import SummaryCard from '@/components/SummaryCard/index.vue'
import { fenToYuan } from '@/utils'
import { formatYuan } from '@/utils/formatter'

defineProps<{ data: StaticsDashboardRespVO }>()
</script>

<template>
  <div class="finance-summary">
    <SummaryCard
      title="总订单金额"
      icon="ep:money"
      icon-color="text-blue-600"
      icon-bg-color="bg-blue-50"
      prefix="¥ "
      :decimals="2"
      :value="Number(fenToYuan(data.totalOrderAmount || 0))"
    >
      今日订单 ¥ {{ formatYuan(data.todayOrderAmount) }}
    </SummaryCard>
    <SummaryCard
      title="总利润"
      icon="ep:trend-charts"
      icon-color="text-emerald-600"
      icon-bg-color="bg-emerald-50"
      prefix="¥ "
      :decimals="2"
      :value="Number(fenToYuan((data.totalFeeAmount || 0) + (data.giftFeeAmount || 0)))"
    >
      订单服务费与礼物打赏抽成
    </SummaryCard>
    <SummaryCard
      title="退款金额"
      icon="ep:refresh-left"
      icon-color="text-rose-600"
      icon-bg-color="bg-rose-50"
      prefix="¥ "
      :decimals="2"
      :value="Number(fenToYuan(data.refundAmount || 0))"
    >
      退款成功 {{ (data.totalRefundCount || 0).toLocaleString() }} 笔
    </SummaryCard>
    <SummaryCard
      title="今日打款"
      icon="ep:wallet"
      icon-color="text-amber-600"
      icon-bg-color="bg-amber-50"
      prefix="¥ "
      :decimals="2"
      :value="Number(fenToYuan(data.todayPaidWithdrawAmount || 0))"
    >
      昨日打款 ¥ {{ formatYuan(data.yesterdayPaidWithdrawAmount) }}
    </SummaryCard>
  </div>
</template>

<style scoped>
.finance-summary {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}
@container (max-width: 920px) {
  .finance-summary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@container (max-width: 450px) {
  .finance-summary {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
