<script setup lang="ts">
import type { EChartsOption } from 'echarts'

import dayjs from 'dayjs'

import { DepositRechargeApi } from '@/api/gamer/depositrecharge'
import type { StaticsDashboardRespVO } from '@/api/gamer/statics'
import { getStaticDashboard } from '@/api/gamer/statics'
import { WithdrawOrderApi } from '@/api/gamer/withdraworder'
import { Echart } from '@/components/Echart'
import SummaryCard from '@/components/SummaryCard/index.vue'
import { fenToYuan } from '@/utils'
import DepositRechargePage from '@/views/gamer/depositrecharge/index.vue'
import UserIncomeExpensePage from '@/views/gamer/userincomeexpensedetail/index.vue'
import WithdrawOrderPage from '@/views/gamer/withdraworder/index.vue'

defineOptions({ name: 'GamerFinanceOverview' })

type DatePreset = 'today' | 'yesterday' | 'last7days' | 'thisMonth' | 'lastMonth' | 'custom'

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

const kpis = computed(() => {
  const d = dashboard.value
  const totalAmount = Number(fenToYuan(d.totalOrderAmount || 0))
  const refundAmount = Number(fenToYuan(d.refundAmount || 0))
  const netProfit = Number(fenToYuan((d.totalFeeAmount || 0) + (d.giftFeeAmount || 0)))
  const todayWithdraw = Number(fenToYuan(d.todayPaidWithdrawAmount || 0))
  const yesterdayWithdraw = Number(fenToYuan(d.yesterdayPaidWithdrawAmount || 0))
  return { totalAmount, refundAmount, netProfit, todayWithdraw, yesterdayWithdraw }
})

const channelRows = computed(() => {
  const d = dashboard.value
  return [
    {
      channel: '手机端订单消费（小程序 / H5）',
      amount: fenToYuan(d.mobileOrderAmount || 0),
      note: '移动端已支付订单金额汇总',
      drill: 'income' as const,
    },
    {
      channel: '电脑端订单消费（PC / 端游）',
      amount: fenToYuan(d.computerOrderAmount || 0),
      note: '电脑端已支付订单金额汇总',
      drill: 'income' as const,
    },
    {
      channel: '打手/陪玩订单服务费抽成',
      amount: fenToYuan(d.totalFeeAmount || 0),
      note: '已结算订单平台抽成净收入',
      drill: 'income' as const,
    },
    {
      channel: '礼物打赏平台抽成',
      amount: fenToYuan(d.giftFeeAmount || 0),
      note: '礼物打赏订单平台分成收入',
      drill: 'income' as const,
    },
    {
      channel: '订单退款支出',
      amount: fenToYuan(d.refundAmount || 0),
      note: `共 ${d.totalRefundCount || 0} 笔退款成功订单`,
      drill: 'income' as const,
    },
  ]
})

const compositionChartOptions = computed<EChartsOption>(() => {
  const d = dashboard.value
  return {
    tooltip: { trigger: 'item' },
    legend: { bottom: 0 },
    series: [
      {
        name: '金额构成',
        type: 'pie',
        radius: ['45%', '72%'],
        center: ['50%', '44%'],
        itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
        data: [
          { name: '手机端消费', value: Number(fenToYuan(d.mobileOrderAmount || 0)) },
          { name: '电脑端消费', value: Number(fenToYuan(d.computerOrderAmount || 0)) },
          { name: '服务费利润', value: Number(fenToYuan(d.totalFeeAmount || 0)) },
          { name: '打赏抽成', value: Number(fenToYuan(d.giftFeeAmount || 0)) },
        ],
      },
    ],
  }
})

async function loadData() {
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
    <!-- 顶部时间范围与快捷对账入口 -->
    <ContentWrap class="mb-3">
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
            class="!w-[250px]"
            @change="handleCustomRangeChange"
          />
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <el-button type="primary" plain @click="detailModalType = 'income'">
            <Icon icon="ep:tickets" class="mr-1" />收支流水弹窗
          </el-button>
          <el-button @click="detailModalType = 'recharge'">
            <Icon icon="ep:coin" class="mr-1" />存单充值（{{ rechargePaidTotalCount }}）
          </el-button>
          <el-badge :value="pendingWithdrawCount" :hidden="!pendingWithdrawCount" :max="99">
            <el-button @click="detailModalType = 'withdraw'">
              <Icon icon="ep:wallet" class="mr-1" />待审提现
            </el-button>
          </el-badge>
        </div>
      </div>
    </ContentWrap>

    <!-- 财务核心 4 格 KPI 汇总条（按确认规范保留在财务页） -->
    <el-row :gutter="14" class="mb-3">
      <el-col :xs="24" :sm="12" :lg="6" class="mb-3">
        <el-card shadow="never" :loading="loading">
          <SummaryCard
            title="订单实收总额"
            icon="ep:money"
            icon-color="bg-blue-50"
            icon-bg-color="text-blue-600"
            prefix="¥ "
            :decimals="2"
            :value="kpis.totalAmount"
          />
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :lg="6" class="mb-3">
        <el-card shadow="never" :loading="loading">
          <SummaryCard
            title="退款总金额"
            icon="ep:refresh-left"
            icon-color="bg-rose-50"
            icon-bg-color="text-rose-600"
            prefix="¥ "
            :decimals="2"
            :value="kpis.refundAmount"
          />
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :lg="6" class="mb-3">
        <el-card shadow="never" :loading="loading">
          <SummaryCard
            title="平台净收益（服务费+打赏）"
            icon="ep:trend-charts"
            icon-color="bg-emerald-50"
            icon-bg-color="text-emerald-600"
            prefix="¥ "
            :decimals="2"
            :value="kpis.netProfit"
          />
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :lg="6" class="mb-3">
        <el-card shadow="never" :loading="loading">
          <SummaryCard
            title="今日已打款提现"
            icon="ep:wallet"
            icon-color="bg-amber-50"
            icon-bg-color="text-amber-600"
            prefix="¥ "
            :decimals="2"
            :value="kpis.todayWithdraw"
          />
          <div class="mt-2 text-xs text-[var(--el-text-color-secondary)]">
            昨日打款：¥{{ kpis.yesterdayWithdraw.toFixed(2) }}
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 渠道与终端收款对账表 + 构成分布图 -->
    <el-row :gutter="14">
      <el-col :xs="24" :lg="15" class="mb-3">
        <el-card shadow="never" :loading="loading">
          <template #header>
            <div class="flex items-center justify-between">
              <span class="text-[15px] font-semibold">收款与利润分项对账</span>
              <el-button link type="primary" @click="detailModalType = 'income'">
                钻取全部流水
              </el-button>
            </div>
          </template>
          <el-table :data="channelRows" stripe>
            <el-table-column prop="channel" label="收支分项" min-width="220" />
            <el-table-column prop="amount" label="金额（元）" width="150" align="right">
              <template #default="{ row }">
                <span class="font-semibold">¥{{ row.amount }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="note" label="口径说明" min-width="210" />
            <el-table-column label="明细钻取" width="110" align="center">
              <template #default="{ row }">
                <el-button link type="primary" @click="detailModalType = row.drill">
                  查明细
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
      <el-col :xs="24" :lg="9" class="mb-3">
        <el-card shadow="never" :loading="loading">
          <template #header>
            <span class="text-[15px] font-semibold">终端消费与抽成结构</span>
          </template>
          <Echart :height="285" :options="compositionChartOptions" />
        </el-card>
      </el-col>
    </el-row>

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
