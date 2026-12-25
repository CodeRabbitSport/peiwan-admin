<script lang="ts" setup>
import type { EChartsOption } from 'echarts'

import dayjs from 'dayjs'

import type { StaticsDashboardRespVO, StaticsOrderPeriodRespVO } from '@/api/gamer/statics'
import {
  getOrderAmountPeriod,
  getOrderSizePeriod,
  getStaticDashboard,
} from '@/api/gamer/statics'
import { CountTo } from '@/components/CountTo'
import { Echart } from '@/components/Echart'
import SummaryCard from '@/components/SummaryCard/index.vue'
import { fenToYuan } from '@/utils'
import { checkPermi } from '@/utils/permission'

import LinkedTenantStatistics from './components/LinkedTenantStatistics.vue'
import OrderCountStatistics from './components/OrderCountStatistics.vue'
import ProductSalesRank from './components/ProductSalesRank.vue'

defineOptions({ name: 'Dashboard' })

type DateFilterKey = 'today' | 'yesterday' | 'last7days' | 'last30days' | 'lastMonth' | 'thisMonth' | 'custom'

const tenantScope = shallowRef<'local' | 'related'>('local')
const canViewStatistics = computed(() => checkPermi(['gamer:statics:query']))
const canViewRelatedStatistics = computed(
  () => canViewStatistics.value && checkPermi(['gamer:service-order:query']),
)

const message = useMessage()

const dashboardLoading = shallowRef(false)
const dashboardFailed = shallowRef(false)
let dashboardRequestId = 0
const amountChartLoading = shallowRef(false)
const sizeChartLoading = shallowRef(false)

const dashboardData = ref<StaticsDashboardRespVO>({})
const levelType = shallowRef<1 | 2>(2)
const dateFilter = shallowRef<DateFilterKey>('today')
const customDate = ref<[string, string] | null>(null)
const customDatePickerRef = ref()

const orderAmountData = ref<{
  amountList: StaticsOrderPeriodRespVO[]
  refundAmountList: StaticsOrderPeriodRespVO[]
  inProgressAmountList: StaticsOrderPeriodRespVO[]
}>({ amountList: [], refundAmountList: [], inProgressAmountList: [] })

const orderSizeData = ref<{
  amountList: StaticsOrderPeriodRespVO[]
  refundAmountList: StaticsOrderPeriodRespVO[]
  inProgressAmountList: StaticsOrderPeriodRespVO[]
}>({ amountList: [], refundAmountList: [], inProgressAmountList: [] })

function getDateRange() {
  const now = dayjs()
  let startTime: string
  let endTime: string

  switch (dateFilter.value) {
    case 'today':
      startTime = now.startOf('day').format('YYYY-MM-DD HH:mm:ss')
      endTime = now.endOf('day').format('YYYY-MM-DD HH:mm:ss')
      break
    case 'yesterday':
      startTime = now.subtract(1, 'day').startOf('day').format('YYYY-MM-DD HH:mm:ss')
      endTime = now.subtract(1, 'day').endOf('day').format('YYYY-MM-DD HH:mm:ss')
      break
    case 'last7days':
      startTime = now.subtract(7, 'day').startOf('day').format('YYYY-MM-DD HH:mm:ss')
      endTime = now.subtract(1, 'day').endOf('day').format('YYYY-MM-DD HH:mm:ss')
      break
    case 'last30days':
      startTime = now.subtract(30, 'day').startOf('day').format('YYYY-MM-DD HH:mm:ss')
      endTime = now.subtract(1, 'day').endOf('day').format('YYYY-MM-DD HH:mm:ss')
      break
    case 'lastMonth':
      startTime = now.subtract(1, 'month').startOf('month').format('YYYY-MM-DD HH:mm:ss')
      endTime = now.subtract(1, 'month').endOf('month').format('YYYY-MM-DD HH:mm:ss')
      break
    case 'thisMonth':
      startTime = now.startOf('month').format('YYYY-MM-DD HH:mm:ss')
      endTime = now.endOf('day').format('YYYY-MM-DD HH:mm:ss')
      break
    case 'custom':
      if (customDate.value?.[0] && customDate.value?.[1]) {
        startTime = dayjs(customDate.value[0]).startOf('day').format('YYYY-MM-DD HH:mm:ss')
        endTime = dayjs(customDate.value[1]).endOf('day').format('YYYY-MM-DD HH:mm:ss')
      }
      else {
        startTime = now.startOf('day').format('YYYY-MM-DD HH:mm:ss')
        endTime = now.endOf('day').format('YYYY-MM-DD HH:mm:ss')
      }
      break
    default:
      startTime = now.startOf('day').format('YYYY-MM-DD HH:mm:ss')
      endTime = now.endOf('day').format('YYYY-MM-DD HH:mm:ss')
  }

  return { startTime, endTime }
}

const selectedDateRange = computed(getDateRange)

const kpiItems = computed(() => {
  const d = dashboardData.value
  return [
    {
      key: 'totalOrderAmount',
      title: '总订单金额',
      icon: 'ep:money',
      iconColor: 'bg-blue-50',
      iconBgColor: 'text-blue-600',
      prefix: '¥ ',
      decimals: 2,
      value: Number(fenToYuan(d.totalOrderAmount || 0)),
    },
    {
      key: 'todayOrderAmount',
      title: '今日订单金额',
      icon: 'ep:coin',
      iconColor: 'bg-emerald-50',
      iconBgColor: 'text-emerald-600',
      prefix: '¥ ',
      decimals: 2,
      value: Number(fenToYuan(d.todayOrderAmount || 0)),
    },
    {
      key: 'totalProfit',
      title: '总利润',
      icon: 'ep:trend-charts',
      iconColor: 'bg-amber-50',
      iconBgColor: 'text-amber-600',
      prefix: '¥ ',
      decimals: 2,
      value: Number(fenToYuan((d.totalFeeAmount || 0) + (d.giftFeeAmount || 0))),
    },
    {
      key: 'refundAmount',
      title: '退款金额',
      icon: 'ep:refresh-left',
      iconColor: 'bg-rose-50',
      iconBgColor: 'text-rose-600',
      prefix: '¥ ',
      decimals: 2,
      value: Number(fenToYuan(d.refundAmount || 0)),
    },
    {
      key: 'mobileOrderAmount',
      title: '手机端消费',
      icon: 'ep:iphone',
      iconColor: 'bg-sky-50',
      iconBgColor: 'text-sky-600',
      prefix: '¥ ',
      decimals: 2,
      value: Number(fenToYuan(d.mobileOrderAmount || 0)),
    },
    {
      key: 'computerOrderAmount',
      title: '电脑端消费',
      icon: 'ep:monitor',
      iconColor: 'bg-indigo-50',
      iconBgColor: 'text-indigo-600',
      prefix: '¥ ',
      decimals: 2,
      value: Number(fenToYuan(d.computerOrderAmount || 0)),
    },
    {
      key: 'totalUserCount',
      title: '总用户数',
      icon: 'ep:user',
      iconColor: 'bg-violet-50',
      iconBgColor: 'text-violet-600',
      decimals: 0,
      value: Number(d.totalUserCount || 0),
    },
    {
      key: 'todayUserCount',
      title: '今日新增用户数',
      icon: 'ep:user-filled',
      iconColor: 'bg-cyan-50',
      iconBgColor: 'text-cyan-600',
      decimals: 0,
      value: Number(d.todayUserCount || 0),
    },
    {
      key: 'newUserComposite',
      title: '新用户消费金额/新用户下单人数',
      icon: 'ep:shopping-bag',
      iconColor: 'bg-teal-50',
      iconBgColor: 'text-teal-600',
      composite: true,
      newUserAmount: Number(fenToYuan(d.newUserOrderAmount || 0)),
      newUserCount: Number(d.newUserOrderCount || 0),
    },
    {
      key: 'repeatPurchaseRate',
      title: '复购率',
      icon: 'ep:refresh',
      iconColor: 'bg-orange-50',
      iconBgColor: 'text-orange-600',
      decimals: 2,
      suffix: '%',
      value: Number((d.repeatPurchaseRate || 0) * 100),
    },
    {
      key: 'todayPaidWithdrawAmount',
      title: '今日打款',
      icon: 'ep:wallet',
      iconColor: 'bg-green-50',
      iconBgColor: 'text-green-600',
      prefix: '¥ ',
      decimals: 2,
      value: Number(fenToYuan(d.todayPaidWithdrawAmount || 0)),
    },
    {
      key: 'yesterdayPaidWithdrawAmount',
      title: '昨日打款',
      icon: 'ep:wallet-filled',
      iconColor: 'bg-slate-100',
      iconBgColor: 'text-slate-600',
      prefix: '¥ ',
      decimals: 2,
      value: Number(fenToYuan(d.yesterdayPaidWithdrawAmount || 0)),
    },
  ]
})

async function fetchDashboardData() {
  if (!canViewStatistics.value) return
  const requestId = ++dashboardRequestId
  dashboardLoading.value = true
  dashboardFailed.value = false
  try {
    const { startTime, endTime } = getDateRange()
    const data = await getStaticDashboard({ startTime, endTime })
    if (requestId === dashboardRequestId) dashboardData.value = data
  }
  catch (error) {
    if (requestId === dashboardRequestId) dashboardFailed.value = true
    console.error('获取大屏数据失败:', error)
  }
  finally {
    if (requestId === dashboardRequestId) dashboardLoading.value = false
  }
}

async function fetchAmountChartData() {
  if (!canViewStatistics.value) return
  amountChartLoading.value = true
  try {
    const { startTime, endTime } = getDateRange()
    const amountData = (await getOrderAmountPeriod({
      levelType: levelType.value,
      startTime,
      endTime,
    })) as any
    orderAmountData.value = {
      amountList: amountData.amount || amountData.amountList || [],
      refundAmountList: amountData.refundAmount || amountData.refundAmountList || [],
      inProgressAmountList: amountData.inProgressAmount || amountData.inProgressAmountList || [],
    }
  }
  catch (error) {
    console.error('获取订单金额图表数据失败:', error)
    message.error('获取订单金额图表数据失败')
  }
  finally {
    amountChartLoading.value = false
  }
}

async function fetchSizeChartData() {
  if (!canViewStatistics.value) return
  sizeChartLoading.value = true
  try {
    const { startTime, endTime } = getDateRange()
    const sizeData = (await getOrderSizePeriod({
      levelType: levelType.value,
      startTime,
      endTime,
    })) as any
    orderSizeData.value = {
      amountList: sizeData.size || sizeData.amountList || [],
      refundAmountList: sizeData.refundSize || sizeData.refundAmountList || [],
      inProgressAmountList: sizeData.inProgressSize || sizeData.inProgressAmountList || [],
    }
  }
  catch (error) {
    console.error('获取订单数量图表数据失败:', error)
    message.error('获取订单数量图表数据失败')
  }
  finally {
    sizeChartLoading.value = false
  }
}

function handleDateFilterChange() {
  fetchDashboardData()
  fetchAmountChartData()
  fetchSizeChartData()
}

function handleCustomDateChange() {
  dateFilter.value = customDate.value?.[0] && customDate.value?.[1] ? 'custom' : 'today'
  handleDateFilterChange()
}

function handleLevelTypeChange() {
  fetchAmountChartData()
  fetchSizeChartData()
}

function generate24Hours() {
  return Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`)
}

function parsePeriod(period: string | number | undefined, isHourMode: boolean): string {
  if (!period) return ''
  let date: dayjs.Dayjs
  if (typeof period === 'string') {
    date = period.includes('-') || period.includes('/')
      ? dayjs(period)
      : dayjs(Number.parseInt(period))
  }
  else {
    date = dayjs(period)
  }
  return isHourMode ? date.format('HH:00') : date.format('MM-DD')
}

function processChartData(data: StaticsOrderPeriodRespVO[], currentFilter: DateFilterKey) {
  const isHourMode = currentFilter === 'today' || currentFilter === 'yesterday'
  if (isHourMode) {
    const hours = generate24Hours()
    const dataMap = new Map<string, number>()
    data.forEach((item) => {
      if (item.period) {
        const hourKey = parsePeriod(item.period, true)
        if (hourKey) dataMap.set(hourKey, item.count || 0)
      }
    })
    return {
      labels: hours,
      values: hours.map(hour => dataMap.get(hour) || 0),
    }
  }

  const dataMap = new Map<string, number>()
  const dateSet = new Set<string>()
  data.forEach((item) => {
    if (item.period) {
      const dateKey = parsePeriod(item.period, false)
      if (dateKey) {
        dateSet.add(dateKey)
        dataMap.set(dateKey, (dataMap.get(dateKey) || 0) + (item.count || 0))
      }
    }
  })
  const sortedDates = Array.from(dateSet).sort(
    (a, b) => dayjs(a, 'MM-DD').valueOf() - dayjs(b, 'MM-DD').valueOf(),
  )
  return {
    labels: sortedDates,
    values: sortedDates.map(date => dataMap.get(date) || 0),
  }
}

function buildTrendSeriesLabels(
  first: { labels: string[], values: number[] },
  second: { labels: string[], values: number[] },
  third: { labels: string[], values: number[] },
  currentFilter: DateFilterKey,
) {
  const isHourMode = currentFilter === 'today' || currentFilter === 'yesterday'
  const firstMap = new Map<string, number>()
  const secondMap = new Map<string, number>()
  const thirdMap = new Map<string, number>()
  first.labels.forEach((l, i) => firstMap.set(l, first.values[i]))
  second.labels.forEach((l, i) => secondMap.set(l, second.values[i]))
  third.labels.forEach((l, i) => thirdMap.set(l, third.values[i]))

  const labels = isHourMode
    ? generate24Hours()
    : Array.from(new Set([...first.labels, ...second.labels, ...third.labels])).sort(
        (a, b) => dayjs(a, 'MM-DD').valueOf() - dayjs(b, 'MM-DD').valueOf(),
      )

  return { labels, isHourMode, firstMap, secondMap, thirdMap }
}

const orderAmountChartOptions = computed<EChartsOption>(() => {
  const amountProcessed = processChartData(orderAmountData.value.amountList || [], dateFilter.value)
  const refundProcessed = processChartData(orderAmountData.value.refundAmountList || [], dateFilter.value)
  const inProgressProcessed = processChartData(orderAmountData.value.inProgressAmountList || [], dateFilter.value)

  const { labels, isHourMode, firstMap, secondMap, thirdMap } = buildTrendSeriesLabels(
    amountProcessed,
    refundProcessed,
    inProgressProcessed,
    dateFilter.value,
  )

  const toYuanNum = (val: number) => {
    const parsed = Number(fenToYuan(val || 0))
    return Number.isNaN(parsed) ? 0 : parsed
  }

  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
    legend: { data: ['订单完成金额', '退款金额', '进行中订单金额'], top: 4 },
    grid: { left: '3%', right: '3%', bottom: '3%', top: 42, containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: labels,
      axisLabel: {
        interval: isHourMode ? 2 : 'auto',
        rotate: isHourMode ? 0 : 35,
      },
    },
    yAxis: {
      type: 'value',
      axisLabel: { formatter: (value: number) => `¥${value.toFixed(0)}` },
    },
    series: [
      {
        name: '订单完成金额',
        type: 'line',
        smooth: true,
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(37, 99, 235, 0.24)' },
              { offset: 1, color: 'rgba(37, 99, 235, 0.02)' },
            ],
          },
        },
        itemStyle: { color: '#2563EB' },
        data: labels.map(l => toYuanNum(firstMap.get(l) || 0)),
      },
      {
        name: '退款金额',
        type: 'line',
        smooth: true,
        itemStyle: { color: '#DC2626' },
        data: labels.map(l => toYuanNum(secondMap.get(l) || 0)),
      },
      {
        name: '进行中订单金额',
        type: 'line',
        smooth: true,
        itemStyle: { color: '#D97706' },
        data: labels.map(l => toYuanNum(thirdMap.get(l) || 0)),
      },
    ],
  }
})

const orderSizeChartOptions = computed<EChartsOption>(() => {
  const sizeProcessed = processChartData(orderSizeData.value.amountList || [], dateFilter.value)
  const refundSizeProcessed = processChartData(orderSizeData.value.refundAmountList || [], dateFilter.value)
  const inProgressSizeProcessed = processChartData(orderSizeData.value.inProgressAmountList || [], dateFilter.value)

  const { labels, isHourMode, firstMap, secondMap, thirdMap } = buildTrendSeriesLabels(
    sizeProcessed,
    refundSizeProcessed,
    inProgressSizeProcessed,
    dateFilter.value,
  )

  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
    legend: { data: ['订单完成数量', '退款数量', '进行中订单数量'], top: 4 },
    grid: { left: '3%', right: '3%', bottom: '3%', top: 42, containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: labels,
      axisLabel: {
        interval: isHourMode ? 2 : 'auto',
        rotate: isHourMode ? 0 : 35,
      },
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
    },
    series: [
      {
        name: '订单完成数量',
        type: 'line',
        smooth: true,
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(37, 99, 235, 0.24)' },
              { offset: 1, color: 'rgba(37, 99, 235, 0.02)' },
            ],
          },
        },
        itemStyle: { color: '#2563EB' },
        data: labels.map(l => firstMap.get(l) || 0),
      },
      {
        name: '退款数量',
        type: 'line',
        smooth: true,
        itemStyle: { color: '#DC2626' },
        data: labels.map(l => secondMap.get(l) || 0),
      },
      {
        name: '进行中订单数量',
        type: 'line',
        smooth: true,
        itemStyle: { color: '#D97706' },
        data: labels.map(l => thirdMap.get(l) || 0),
      },
    ],
  }
})

const amountChartKey = shallowRef(0)
const sizeChartKey = shallowRef(0)

function refreshCharts() {
  nextTick(() => {
    amountChartKey.value++
    sizeChartKey.value++
  })
}

onMounted(() => {
  fetchDashboardData()
  fetchAmountChartData()
  fetchSizeChartData()
})

onActivated(async () => {
  await Promise.all([
    fetchDashboardData(),
    fetchAmountChartData(),
    fetchSizeChartData(),
  ])
  refreshCharts()
})
</script>

<template>
  <el-empty v-if="!canViewStatistics" description="暂无首页统计权限，请联系本站管理员分配权限" />

  <div v-else class="dashboard-page">
    <!-- 顶栏：范围切换（本站 / 关联租户）+ 统一时间预设与业务类型控制 -->
    <el-card shadow="never" class="dashboard-toolbar mb-3">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-3">
          <el-radio-group
            v-if="canViewRelatedStatistics"
            v-model="tenantScope"
            size="default"
          >
            <el-radio-button value="local">
              本站数据
            </el-radio-button>
            <el-radio-button value="related">
              关联的租户
            </el-radio-button>
          </el-radio-group>

          <template v-if="tenantScope === 'local' || !canViewRelatedStatistics">
            <el-radio-group v-model="dateFilter" size="default" @change="handleDateFilterChange">
              <el-radio-button value="today">
                今天
              </el-radio-button>
              <el-radio-button value="yesterday">
                昨天
              </el-radio-button>
              <el-radio-button value="last7days">
                最近7天
              </el-radio-button>
              <el-radio-button value="last30days">
                最近30天
              </el-radio-button>
              <el-radio-button value="thisMonth">
                本月
              </el-radio-button>
              <el-radio-button value="lastMonth">
                上月
              </el-radio-button>
            </el-radio-group>

            <el-date-picker
              ref="customDatePickerRef"
              v-model="customDate"
              type="daterange"
              range-separator="至"
              start-placeholder="开始日期"
              end-placeholder="结束日期"
              value-format="YYYY-MM-DD"
              format="YYYY-MM-DD"
              class="!w-[250px]"
              @change="handleCustomDateChange"
            />
          </template>
        </div>

        <div
          v-if="tenantScope === 'local' || !canViewRelatedStatistics"
          class="flex items-center gap-2"
        >
          <span class="text-xs text-[var(--el-text-color-secondary)]">趋势类型</span>
          <el-radio-group v-model="levelType" size="default" @change="handleLevelTypeChange">
            <el-radio-button :value="2">
              打手
            </el-radio-button>
            <el-radio-button :value="1">
              陪玩
            </el-radio-button>
          </el-radio-group>
        </div>
      </div>
    </el-card>

    <!-- 关联租户统计视图 -->
    <LinkedTenantStatistics v-if="canViewRelatedStatistics && tenantScope === 'related'" />

    <!-- 本站核心经营大盘（完整保留全部 12 项核心指标，紧凑 6 列/4 列自适应，无冗余快捷入口） -->
    <div v-show="tenantScope === 'local' || !canViewRelatedStatistics">
      <el-alert
        v-if="dashboardFailed"
        title="统计数据加载失败，请刷新后重试"
        type="error"
        :closable="false"
        class="mb-3"
      />

      <el-row :gutter="12" class="kpi-grid mb-1">
        <el-col
          v-for="item in kpiItems"
          :key="item.key"
          :xs="24"
          :sm="12"
          :md="8"
          :lg="6"
          :xl="4"
        >
          <el-card shadow="never" class="kpi-card" :loading="dashboardLoading">
            <SummaryCard
              v-if="item.composite"
              :title="item.title"
              :icon="item.icon"
              :icon-color="item.iconColor"
              :icon-bg-color="item.iconBgColor"
            >
              <template #value>
                <CountTo prefix="¥ " :decimals="2" :end-val="item.newUserAmount || 0" />
                <span class="mx-1 text-[var(--el-text-color-secondary)]">/</span>
                <CountTo :end-val="item.newUserCount || 0" suffix="人" />
              </template>
            </SummaryCard>
            <SummaryCard
              v-else
              :title="item.title"
              :icon="item.icon"
              :icon-color="item.iconColor"
              :icon-bg-color="item.iconBgColor"
              :prefix="item.prefix"
              :suffix="item.suffix"
              :decimals="item.decimals"
              :value="item.value"
            />
          </el-card>
        </el-col>
      </el-row>

      <!-- 双栏趋势图：订单金额趋势 + 订单数量趋势 -->
      <el-row :gutter="14" class="mb-3">
        <el-col :xs="24" :lg="12">
          <el-card shadow="never" class="chart-card" :loading="amountChartLoading">
            <template #header>
              <div class="flex items-center justify-between">
                <span class="text-[15px] font-semibold">订单完成金额趋势</span>
                <el-tag size="small" effect="light">
                  {{ levelType === 2 ? '打手订单' : '陪玩订单' }}
                </el-tag>
              </div>
            </template>
            <Echart :key="amountChartKey" :height="320" :options="orderAmountChartOptions" />
          </el-card>
        </el-col>
        <el-col :xs="24" :lg="12">
          <el-card shadow="never" class="chart-card" :loading="sizeChartLoading">
            <template #header>
              <div class="flex items-center justify-between">
                <span class="text-[15px] font-semibold">订单完成数量趋势</span>
                <el-tag size="small" effect="light">
                  {{ levelType === 2 ? '打手订单' : '陪玩订单' }}
                </el-tag>
              </div>
            </template>
            <Echart :key="sizeChartKey" :height="320" :options="orderSizeChartOptions" />
          </el-card>
        </el-col>
      </el-row>

      <!-- 双栏明细与排行：订单来源统计 + 商品出售数量排行榜 Top10 -->
      <el-row :gutter="14">
        <el-col :xs="24" :lg="11">
          <OrderCountStatistics
            :rows="dashboardData.orderCountStatistics || []"
            :loading="dashboardLoading"
          />
        </el-col>
        <el-col :xs="24" :lg="13">
          <ProductSalesRank
            :start-time="selectedDateRange.startTime"
            :end-time="selectedDateRange.endTime"
          />
        </el-col>
      </el-row>
    </div>
  </div>
</template>

<style scoped>
.dashboard-page {
  color: var(--el-text-color-primary);
}
.dashboard-page :deep(.el-card) {
  background-color: #ffffff;
  border-color: var(--el-border-color-light);
}
.dashboard-toolbar :deep(.el-card__body) {
  padding: 12px 16px;
}
.kpi-grid > .el-col {
  margin-bottom: 12px;
}
.kpi-card :deep(.el-card__body) {
  padding: 14px 16px;
}
.chart-card {
  margin-bottom: 12px;
}
</style>
