<script lang="ts" setup>
import type { EChartsOption } from 'echarts'

import dayjs from 'dayjs'

import type { StaticsDashboardRespVO, StaticsOrderPeriodRespVO } from '@/api/gamer/statics'
import {
  getOrderAmountPeriod,
  getOrderSizePeriod,
  getStaticDashboard,
} from '@/api/gamer/statics'
import { Echart } from '@/components/Echart'
import { fenToYuan } from '@/utils'
import { checkPermi } from '@/utils/permission'

import DashboardMetrics from './components/DashboardMetrics.vue'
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
  if (dateFilter.value !== 'custom') customDate.value = null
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
    legend: { type: 'scroll', data: ['订单完成金额', '退款金额', '进行中订单金额'], top: 4 },
    grid: { left: '3%', right: '3%', bottom: '3%', top: 42, containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: labels,
      axisLabel: {
        interval: 'auto',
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
    legend: { type: 'scroll', data: ['订单完成数量', '退款数量', '进行中订单数量'], top: 4 },
    grid: { left: '3%', right: '3%', bottom: '3%', top: 42, containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: labels,
      axisLabel: {
        interval: 'auto',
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
    <el-card shadow="never" class="dashboard-toolbar mb-3">
      <div class="flex flex-wrap items-center gap-3">
        <el-radio-group v-if="canViewRelatedStatistics" v-model="tenantScope" aria-label="统计范围">
          <el-radio-button value="local">
            本站数据
          </el-radio-button>
          <el-radio-button value="related">
            关联租户
          </el-radio-button>
        </el-radio-group>
        <template v-if="tenantScope === 'local' || !canViewRelatedStatistics">
          <el-radio-group v-model="dateFilter" aria-label="统计时间" @change="handleDateFilterChange">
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
            v-model="customDate"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD"
            class="!w-[250px] !flex-none"
            @change="handleCustomDateChange"
          />
        </template>
      </div>
    </el-card>

    <LinkedTenantStatistics v-if="canViewRelatedStatistics && tenantScope === 'related'" />

    <div v-show="tenantScope === 'local' || !canViewRelatedStatistics">
      <el-alert
        v-if="dashboardFailed"
        title="统计数据加载失败，请刷新后重试"
        type="error"
        :closable="false"
        class="mb-3"
      />

      <div v-else v-loading="dashboardLoading">
        <DashboardMetrics :data="dashboardData" />
      </div>

      <div class="mb-3 flex items-center gap-3">
        <span class="text-base font-semibold">订单趋势</span>
        <el-radio-group v-model="levelType" size="small" aria-label="趋势类型" @change="handleLevelTypeChange">
          <el-radio-button :value="2">
            打手
          </el-radio-button>
          <el-radio-button :value="1">
            陪玩
          </el-radio-button>
        </el-radio-group>
      </div>
      <div class="trend-grid">
        <el-card v-loading="amountChartLoading" shadow="never">
          <template #header>
            订单金额（元）
          </template>
          <Echart :key="amountChartKey" :height="270" :options="orderAmountChartOptions" />
        </el-card>
        <el-card v-loading="sizeChartLoading" shadow="never">
          <template #header>
            订单数量（笔）
          </template>
          <Echart :key="sizeChartKey" :height="270" :options="orderSizeChartOptions" />
        </el-card>
      </div>

      <div class="dashboard-tables">
        <OrderCountStatistics
          :rows="dashboardData.orderCountStatistics || []"
          :loading="dashboardLoading"
        />
        <ProductSalesRank
          :start-time="selectedDateRange.startTime"
          :end-time="selectedDateRange.endTime"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.dashboard-page {
  color: var(--el-text-color-primary);
  container-type: inline-size;
}
.dashboard-toolbar :deep(.el-card__body) {
  padding: 12px 16px;
}
.trend-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}
.dashboard-tables {
  display: grid;
  grid-template-columns: minmax(0, 42fr) minmax(0, 58fr);
  align-items: start;
  gap: 12px;
}
.dashboard-tables :deep(.el-card__header),
.trend-grid :deep(.el-card__header) {
  padding: 14px 16px;
  font-size: 15px;
  font-weight: 600;
}
.dashboard-tables :deep(.el-card__body),
.trend-grid :deep(.el-card__body) {
  padding: 12px;
}
@container (max-width: 1080px) {
  .dashboard-tables {
    grid-template-columns: minmax(0, 1fr);
  }
}
@container (max-width: 920px) {
  .trend-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
@container (max-width: 450px) {
  .dashboard-toolbar :deep(.el-radio-button__inner) {
    padding-inline: 7px;
    font-size: 13px;
  }
}
</style>
