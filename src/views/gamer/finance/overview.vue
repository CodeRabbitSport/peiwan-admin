<script setup lang="ts">
import type { EChartsOption } from 'echarts'

import dayjs from 'dayjs'

import { DepositRechargeApi } from '@/api/gamer/depositrecharge'
import type { StaticsDashboardRespVO } from '@/api/gamer/statics'
import { getStaticDashboard } from '@/api/gamer/statics'
import { WithdrawOrderApi } from '@/api/gamer/withdraworder'
import { Echart } from '@/components/Echart'
import { useAppStore } from '@/store/modules/app'
import { fenToYuan } from '@/utils'
import { formatYuan } from '@/utils/formatter'
import DepositRechargePage from '@/views/gamer/depositrecharge/index.vue'
import UserIncomeExpensePage from '@/views/gamer/userincomeexpensedetail/index.vue'
import WithdrawOrderPage from '@/views/gamer/withdraworder/index.vue'

import FinanceSummary from './FinanceSummary.vue'
import PaidWithdrawChannels from './PaidWithdrawChannels.vue'

defineOptions({ name: 'GamerFinanceOverview' })

type DatePreset = 'today' | 'yesterday' | 'last7days' | 'thisMonth' | 'lastMonth' | 'custom'

const appStore = useAppStore()
const datePreset = shallowRef<DatePreset>('thisMonth')
const customRange = ref<[string, string] | null>(null)
const loading = shallowRef(false)

const dashboard = ref<StaticsDashboardRespVO>({})
const pendingWithdrawCount = shallowRef(0)
const rechargePaidTotalCount = shallowRef(0)

const detailModalType = shallowRef<'income' | 'recharge' | 'withdraw' | null>(null)
const detailModalVisible = computed({
  get: () => detailModalType.value !== null,
  set: (v) => {
    if (!v) detailModalType.value = null
  },
})

const detailModalTitle = computed(() => {
  switch (detailModalType.value) {
    case 'income':
      return '资金收支流水明细'
    case 'recharge':
      return '保证金 / 存单充值明细'
    case 'withdraw':
      return '提现打款审核明细'
    default:
      return '财务明细'
  }
})

function resolveRange() {
  const now = dayjs()
  switch (datePreset.value) {
    case 'today':
      return {
        startTime: now.startOf('day').format('YYYY-MM-DD HH:mm:ss'),
        endTime: now.endOf('day').format('YYYY-MM-DD HH:mm:ss'),
      }
    case 'yesterday':
      return {
        startTime: now.subtract(1, 'day').startOf('day').format('YYYY-MM-DD HH:mm:ss'),
        endTime: now.subtract(1, 'day').endOf('day').format('YYYY-MM-DD HH:mm:ss'),
      }
    case 'last7days':
      return {
        startTime: now.subtract(7, 'day').startOf('day').format('YYYY-MM-DD HH:mm:ss'),
        endTime: now.endOf('day').format('YYYY-MM-DD HH:mm:ss'),
      }
    case 'lastMonth':
      return {
        startTime: now.subtract(1, 'month').startOf('month').format('YYYY-MM-DD HH:mm:ss'),
        endTime: now.subtract(1, 'month').endOf('month').format('YYYY-MM-DD HH:mm:ss'),
      }
    case 'custom':
      if (customRange.value?.[0] && customRange.value?.[1]) {
        return {
          startTime: dayjs(customRange.value[0]).startOf('day').format('YYYY-MM-DD HH:mm:ss'),
          endTime: dayjs(customRange.value[1]).endOf('day').format('YYYY-MM-DD HH:mm:ss'),
        }
      }
      return {
        startTime: now.startOf('month').format('YYYY-MM-DD HH:mm:ss'),
        endTime: now.endOf('day').format('YYYY-MM-DD HH:mm:ss'),
      }
    case 'thisMonth':
    default:
      return {
        startTime: now.startOf('month').format('YYYY-MM-DD HH:mm:ss'),
        endTime: now.endOf('day').format('YYYY-MM-DD HH:mm:ss'),
      }
  }
}

const channelRows = computed(() => {
  const d = dashboard.value
  return [
    { group: 'consumption', channel: '手机端消费', amount: d.mobileOrderAmount, note: '移动端已支付订单' },
    { group: 'consumption', channel: '电脑端消费', amount: d.computerOrderAmount, note: '电脑端已支付订单' },
    { group: 'profit', channel: '订单服务费', amount: d.totalFeeAmount, note: '打手与陪玩订单抽成' },
    { group: 'profit', channel: '礼物打赏抽成', amount: d.giftFeeAmount, note: '礼物打赏平台分成' },
    { channel: '订单退款', amount: d.refundAmount, note: `退款成功 ${d.totalRefundCount || 0} 笔` },
  ]
})

const composition = shallowRef<'consumption' | 'profit'>('consumption')
const compositionData = computed(() => channelRows.value
  .filter(row => row.group === composition.value)
  .map(row => ({ name: row.channel, value: Number(fenToYuan(row.amount || 0)) })))

const compositionChartOptions = computed<EChartsOption>(() => {
  return {
    color: ['#2563EB', '#14B8A6'],
    tooltip: { trigger: 'item', valueFormatter: value => `¥ ${Number(value).toFixed(2)}` },
    legend: { bottom: 0, icon: 'circle' },
    series: [
      {
        type: 'pie',
        radius: ['47%', '73%'],
        center: ['50%', '43%'],
        label: { formatter: '{d}%', fontWeight: 600 },
        labelLine: { length: 9, length2: 8 },
        itemStyle: { borderColor: '#fff', borderWidth: 2 },
        data: compositionData.value,
      },
    ],
  }
})

async function loadData() {
  if (datePreset.value !== 'custom') customRange.value = null
  loading.value = true
  try {
    const { startTime, endTime } = resolveRange()
    const [dashData, withdrawRes, rechargeRes] = await Promise.all([
      getStaticDashboard({ startTime, endTime }).catch(() => ({})),
      WithdrawOrderApi.getWithdrawOrderPage({ pageNo: 1, pageSize: 1, status: 0 }).catch(() => ({ total: 0 })),
      DepositRechargeApi.getDepositRechargePage({ pageNo: 1, pageSize: 1, payStatus: 1 }).catch(() => ({ total: 0 })),
    ])
    dashboard.value = dashData || {}
    pendingWithdrawCount.value = Number(withdrawRes?.total || 0)
    rechargePaidTotalCount.value = Number(rechargeRes?.total || 0)
  }
  finally {
    loading.value = false
  }
}

function handleCustomRangeChange() {
  datePreset.value = customRange.value?.[0] && customRange.value?.[1] ? 'custom' : 'thisMonth'
  loadData()
}

onMounted(loadData)
</script>

<template>
  <div class="finance-overview">
    <el-card shadow="never" class="finance-toolbar mb-3">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-3">
          <el-radio-group v-model="datePreset" @change="loadData">
            <el-radio-button value="today">
              今天
            </el-radio-button>
            <el-radio-button value="yesterday">
              昨天
            </el-radio-button>
            <el-radio-button value="last7days">
              最近7天
            </el-radio-button>
            <el-radio-button value="thisMonth">
              本月
            </el-radio-button>
            <el-radio-button value="lastMonth">
              上月
            </el-radio-button>
          </el-radio-group>
          <el-date-picker
            v-model="customRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD"
            class="!w-[250px] !flex-none"
            @change="handleCustomRangeChange"
          />
        </div>

        <div class="finance-actions flex flex-wrap items-center gap-3">
          <el-button type="primary" link @click="detailModalType = 'income'">
            <Icon icon="ep:tickets" class="mr-1" />收支流水
          </el-button>
          <el-button type="primary" link @click="detailModalType = 'recharge'">
            <Icon icon="ep:coin" class="mr-1" />存单充值 ({{ rechargePaidTotalCount }})
          </el-button>
          <el-badge :value="pendingWithdrawCount" :hidden="!pendingWithdrawCount" :max="99">
            <el-button type="primary" link @click="detailModalType = 'withdraw'">
              <Icon icon="ep:wallet" class="mr-1" />待审提现
            </el-button>
          </el-badge>
        </div>
      </div>
    </el-card>

    <FinanceSummary v-loading="loading" :data="dashboard" />

    <div class="finance-panels">
      <el-card v-loading="loading" shadow="never">
        <template #header>
          <div class="panel-heading">
            收支分项
          </div>
        </template>
        <el-table :data="channelRows">
          <el-table-column prop="channel" label="项目" min-width="120">
            <template #default="{ row }">
              {{ row.channel }}
              <div v-if="appStore.getMobile" class="text-xs text-[var(--el-text-color-secondary)]">
                {{ row.note }}
              </div>
            </template>
          </el-table-column>
          <el-table-column v-if="!appStore.getMobile" prop="note" label="统计说明" min-width="165" />
          <el-table-column prop="amount" label="金额（元）" min-width="145" align="right">
            <template #default="{ row }">
              <span class="font-semibold tabular-nums">{{ formatYuan(row.amount) }}</span>
            </template>
          </el-table-column>
        </el-table>
      </el-card>
      <el-card v-loading="loading" shadow="never">
        <template #header>
          <div class="panel-heading">
            金额构成
            <el-radio-group v-model="composition" size="small" aria-label="金额构成">
              <el-radio-button value="consumption">
                终端消费
              </el-radio-button>
              <el-radio-button value="profit">
                平台抽成
              </el-radio-button>
            </el-radio-group>
          </div>
        </template>
        <Echart v-if="compositionData.some(item => item.value > 0)" :height="245" :options="compositionChartOptions" />
        <el-empty v-else :image-size="92" description="所选时间内暂无数据" />
      </el-card>
    </div>

    <PaidWithdrawChannels v-loading="loading" class="mt-3" :statistics="dashboard.paidWithdrawChannelStatistics" />

    <!-- 页内弹窗钻取流水明细 -->
    <el-dialog
      v-model="detailModalVisible"
      :title="detailModalTitle"
      width="86%"
      top="4vh"
      destroy-on-close
      append-to-body
    >
      <UserIncomeExpensePage v-if="detailModalType === 'income'" />
      <DepositRechargePage v-else-if="detailModalType === 'recharge'" />
      <WithdrawOrderPage v-else-if="detailModalType === 'withdraw'" />
    </el-dialog>
  </div>
</template>

<style scoped>
.finance-overview {
  container-type: inline-size;
}
.finance-toolbar :deep(.el-card__body) {
  padding: 12px 16px;
}
.finance-actions .el-button + .el-button {
  margin-left: 0;
}
.finance-panels {
  display: grid;
  gap: 12px;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
}
.finance-panels :deep(.el-card__header) {
  padding: 14px 16px;
}
.finance-panels :deep(.el-card__body) {
  padding: 16px;
}
.panel-heading {
  display: flex;
  min-height: 24px;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 15px;
  font-weight: 600;
}
@container (max-width: 920px) {
  .finance-panels {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
