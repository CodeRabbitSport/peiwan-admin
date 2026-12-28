<script setup lang="ts">
import type { StaticsDashboardRespVO } from '@/api/gamer/statics'
import SummaryCard from '@/components/SummaryCard/index.vue'
import { fenToYuan } from '@/utils'
import { formatYuan } from '@/utils/formatter'

const props = defineProps<{ data: StaticsDashboardRespVO }>()

const withdrawChannels = computed(() => {
  const channels = [
    { channel: 1, name: '微信收款' },
    { channel: 2, name: '支付宝收款' },
    { channel: 3, name: '银行卡收款' },
    { channel: 4, name: '支付宝账号收款' },
  ]
  const statistics = props.data.paidWithdrawChannelStatistics || []
  const byChannel = new Map(statistics.map(item => [item.channel, item]))
  return [
    ...channels.map(channel => ({
      todayAmount: 0,
      todayCount: 0,
      yesterdayAmount: 0,
      yesterdayCount: 0,
      ...byChannel.get(channel.channel),
      ...channel,
    })),
    ...statistics
      .filter(item => !channels.some(channel => channel.channel === item.channel))
      .map(item => ({ ...item, name: item.channel == null ? '其他渠道' : `其他渠道（${item.channel}）` })),
  ]
})

const cards = computed(() => {
  const d = props.data
  return [
    {
      key: 'totalOrderAmount',
      title: '总订单金额',
      icon: 'ep:money',
      value: Number(fenToYuan(d.totalOrderAmount || 0)),
      money: true,
      detail: '所选时间内的订单金额',
    },
    {
      key: 'todayOrderAmount',
      title: '今日订单金额',
      icon: 'ep:calendar',
      value: Number(fenToYuan(d.todayOrderAmount || 0)),
      money: true,
      detail: '今日订单金额汇总',
    },
    {
      key: 'totalUserCount',
      title: '总用户数',
      icon: 'ep:user',
      value: d.totalUserCount || 0,
      suffix: ' 人',
      detail: '本站累计注册用户',
    },
    {
      key: 'totalProfit',
      title: '总利润',
      icon: 'ep:trend-charts',
      value: Number(fenToYuan((d.totalFeeAmount || 0) + (d.giftFeeAmount || 0))),
      money: true,
      detail: '订单服务费与礼物打赏抽成',
    },
    {
      key: 'refundAmount',
      title: '退款金额',
      icon: 'ep:refresh-left',
      value: Number(fenToYuan(d.refundAmount || 0)),
      money: true,
      detail: `退款成功 ${(d.totalRefundCount || 0).toLocaleString()} 笔`,
    },
    {
      key: 'todayUserCount',
      title: '今日新增用户数',
      icon: 'ep:circle-plus',
      value: d.todayUserCount || 0,
      suffix: ' 人',
      detail: '本站新增注册用户',
    },
    {
      key: 'repeatPurchaseRate',
      title: '复购率',
      icon: 'ep:refresh',
      value: (d.repeatPurchaseRate || 0) * 100,
      suffix: '%',
      decimals: 2,
      detail: '所选时间内的复购情况',
    },
    {
      key: 'newUserOrderAmount',
      title: '新用户消费金额',
      icon: 'ep:shopping-bag',
      value: Number(fenToYuan(d.newUserOrderAmount || 0)),
      money: true,
    },
    {
      key: 'mobileOrderAmount',
      title: '手机端消费',
      icon: 'ep:cellphone',
      value: Number(fenToYuan(d.mobileOrderAmount || 0)),
      money: true,
      detail: '手机端已支付订单',
    },
    {
      key: 'computerOrderAmount',
      title: '电脑端消费',
      icon: 'ep:monitor',
      value: Number(fenToYuan(d.computerOrderAmount || 0)),
      money: true,
      detail: '电脑端已支付订单',
    },
    {
      key: 'todayPaidWithdrawAmount',
      payoutDay: 'today' as const,
      title: '今日打款',
      icon: 'ep:wallet',
      value: Number(fenToYuan(d.todayPaidWithdrawAmount || 0)),
      money: true,
      detail: '按今日打款时间统计',
    },
    {
      key: 'yesterdayPaidWithdrawAmount',
      payoutDay: 'yesterday' as const,
      title: '昨日打款',
      icon: 'ep:credit-card',
      value: Number(fenToYuan(d.yesterdayPaidWithdrawAmount || 0)),
      money: true,
      detail: '按昨日打款时间统计',
    },
  ]
})
</script>

<template>
  <div class="dashboard-metrics">
    <SummaryCard
      v-for="card in cards"
      :key="card.key"
      :title="card.title"
      :icon="card.icon"
      :prefix="card.money ? '¥ ' : undefined"
      :suffix="card.suffix"
      :decimals="card.money ? 2 : card.decimals"
      :value="card.value"
      :data-metric="card.key"
      class="metric-card"
      :class="{ 'payout-card': card.payoutDay }"
    >
      <span v-if="card.key === 'newUserOrderAmount'" class="new-user-orders">
        新用户下单人数
        <strong>{{ (data.newUserOrderCount || 0).toLocaleString() }} <span>人</span></strong>
      </span>
      <span v-else>{{ card.detail }}</span>
      <div v-if="card.payoutDay" class="withdraw-breakdown">
        <span v-if="data.paidWithdrawChannelStatistics === undefined">暂无渠道明细</span>
        <dl v-else :aria-label="`${card.title}渠道明细`">
          <div v-for="channel in withdrawChannels" :key="channel.channel ?? 'other'" class="withdraw-channel" :data-channel="channel.channel ?? 'other'">
            <dt :title="channel.name">
              {{ channel.name }}
            </dt>
            <dd>
              <strong>
                ¥ {{ formatYuan(card.payoutDay === 'today' ? channel.todayAmount : channel.yesterdayAmount) }}
              </strong>
              <span>{{ (card.payoutDay === 'today' ? channel.todayCount : channel.yesterdayCount).toLocaleString() }} 笔</span>
            </dd>
          </div>
        </dl>
      </div>
    </SummaryCard>
  </div>
</template>

<style scoped>
.dashboard-metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}
.metric-card {
  min-height: 128px;
}
.withdraw-breakdown {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--el-border-color-lighter);
}
.withdraw-breakdown dl {
  display: grid;
  gap: 10px;
  margin: 0;
}
.withdraw-channel {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: baseline;
  gap: 8px;
}
.withdraw-channel dt {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.withdraw-channel dd {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin: 0;
  white-space: nowrap;
}
.withdraw-channel strong {
  color: var(--el-text-color-primary);
  font-weight: 500;
}
.withdraw-channel dd span {
  min-width: 26px;
  text-align: right;
  font-size: 12px;
}
.new-user-orders {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.new-user-orders strong {
  color: var(--el-text-color-primary);
  font-size: 17px;
  font-weight: 600;
  white-space: nowrap;
}
.new-user-orders strong span {
  font-size: 12px;
  font-weight: 400;
}
@container (min-width: 961px) {
  .dashboard-metrics {
    grid-template-columns: repeat(12, minmax(0, 1fr));
  }
  .metric-card {
    grid-column: span 3;
  }
  .metric-card[data-metric='mobileOrderAmount'] {
    grid-column: 1 / span 4;
    grid-row: 3;
  }
  .metric-card[data-metric='computerOrderAmount'] {
    grid-column: 1 / span 4;
    grid-row: 4;
  }
  .payout-card {
    grid-column: span 4;
    grid-row: 3 / span 2;
  }
}
@container (max-width: 450px) {
  .dashboard-metrics {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
