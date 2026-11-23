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
import SummaryCard from '@/components/SummaryCard/index.vue'
import { fenToYuan } from '@/utils'
import { checkPermi } from '@/utils/permission'

import LinkedTenantStatistics from './components/LinkedTenantStatistics.vue'
import OrderCountStatistics from './components/OrderCountStatistics.vue'
import ProductSalesRank from './components/ProductSalesRank.vue'

defineOptions({ name: 'Dashboard' })

const tenantScope = shallowRef('local')
const router = useRouter()
const canViewStatistics = computed(() => checkPermi(['gamer:statics:query']))
const canViewRelatedStatistics = computed(() => canViewStatistics.value && checkPermi(['gamer:service-order:query']))
const managementLinks = computed(() => [
  { name: 'SystemUser', title: '用户与角色分配', permission: 'system:user:query', icon: 'ep:user' },
  { name: 'SystemRole', title: '角色与权限', permission: 'system:role:query', icon: 'ep:lock' },
  { name: 'SystemMenu', title: '菜单管理', permission: 'system:menu:query', icon: 'ep:menu' },
].filter(item => checkPermi([item.permission]) && router.hasRoute(item.name)))

const message = useMessage()

// 数据加载状态
const dashboardLoading = ref(false)
const dashboardFailed = ref(false)
let dashboardRequestId = 0
const amountChartLoading = ref(false)
const sizeChartLoading = ref(false)

const amountChartRef = ref<InstanceType<typeof Echart>>()
const sizeChartRef = ref<InstanceType<typeof Echart>>()

// 大屏数据
const dashboardData = ref<StaticsDashboardRespVO>({})

// 用户类型切换（1:陪玩,2:打手）
const levelType = ref<1 | 2>(2)

// 统一的日期筛选
const dateFilter = ref<'today' | 'yesterday' | 'last7days' | 'last30days' | 'lastMonth' | 'thisMonth' | 'custom'>('today')
const customDate = ref<[string, string] | null>(null)
const customDatePickerRef = ref()

// 图表数据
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

// 计算日期范围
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

// 获取大屏数据
async function fetchDashboardData() {
  if (!canViewStatistics.value) return
  const requestId = ++dashboardRequestId
  dashboardLoading.value = true
  dashboardFailed.value = false
  dashboardData.value = {}
  try {
    const { startTime, endTime } = getDateRange()
    const params = {
      // levelType: levelType.value,
      startTime,
      endTime,
    }
    const data = await getStaticDashboard(params)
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

// 获取订单金额图表数据
async function fetchAmountChartData() {
  if (!canViewStatistics.value) return
  amountChartLoading.value = true
  try {
    const { startTime, endTime } = getDateRange()
    const params = {
      levelType: levelType.value,
      startTime,
      endTime,
    }

    const amountData = await getOrderAmountPeriod(params) as any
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

// 获取订单数量图表数据
async function fetchSizeChartData() {
  if (!canViewStatistics.value) return
  sizeChartLoading.value = true
  try {
    const { startTime, endTime } = getDateRange()
    const params = {
      levelType: levelType.value,
      startTime,
      endTime,
    }

    const sizeData = await getOrderSizePeriod(params) as any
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

// 统一的日期筛选变化处理
function handleDateFilterChange() {
  fetchDashboardData()
  fetchAmountChartData()
  fetchSizeChartData()
}

// 自定义日期变化处理
function handleCustomDateChange() {
  dateFilter.value = customDate.value?.[0] && customDate.value?.[1] ? 'custom' : 'today'
  handleDateFilterChange()
}

// levelType切换处理
function handleLevelTypeChange() {
  fetchDashboardData()
  fetchAmountChartData()
  fetchSizeChartData()
}

// 生成24小时时段数组
function generate24Hours() {
  return Array.from({ length: 24 }, (_, i) => {
    return `${String(i).padStart(2, '0')}:00`
  })
}

// 处理毫秒级时间戳或日期字符串
function parsePeriod(period: string | number | undefined, isHourMode: boolean): string {
  if (!period) return ''

  let date: dayjs.Dayjs

  if (typeof period === 'string') {
    // 如果是日期字符串格式（如 "2025-12-01 00:00:00"），直接解析
    if (period.includes('-') || period.includes('/')) {
      date = dayjs(period)
    }
    else {
      // 如果是纯数字字符串，当作时间戳处理
      const timestamp = Number.parseInt(period)
      date = dayjs(timestamp)
    }
  }
  else {
    // 如果是数字，当作时间戳处理
    date = dayjs(period)
  }

  if (isHourMode) {
    // 返回小时格式 HH:00
    return date.format('HH:00')
  }
  else {
    // 返回日期格式 MM-DD
    return date.format('MM-DD')
  }
}

// 处理图表数据 - 根据日期筛选类型处理
function processChartData(
  data: StaticsOrderPeriodRespVO[],
  dateFilter: 'today' | 'yesterday' | 'last7days' | 'last30days' | 'lastMonth' | 'thisMonth' | 'custom',
) {
  const isHourMode = dateFilter === 'today' || dateFilter === 'yesterday'

  if (isHourMode) {
    // 小时模式：生成24小时数据
    const hours = generate24Hours()
    const dataMap = new Map<string, number>()

    // 将数据转换为Map，key为小时（如 "08:00"）
    data.forEach((item) => {
      if (item.period) {
        const hourKey = parsePeriod(item.period, true)
        if (hourKey) {
          dataMap.set(hourKey, item.count || 0)
        }
      }
    })

    // 为每个小时生成数据，如果没有则设为0
    return {
      labels: hours,
      values: hours.map((hour) => {
        return dataMap.get(hour) || 0
      }),
    }
  }
  else {
    // 日期模式：按日期排序并处理
    const dataMap = new Map<string, number>()
    const dateSet = new Set<string>()

    // 处理数据，转换为日期格式
    data.forEach((item) => {
      if (item.period) {
        const dateKey = parsePeriod(item.period, false)
        if (dateKey) {
          dateSet.add(dateKey)
          // 如果同一天有多个数据，累加
          const currentValue = dataMap.get(dateKey) || 0
          dataMap.set(dateKey, currentValue + (item.count || 0))
        }
      }
    })

    // 按日期排序
    const sortedDates = Array.from(dateSet).sort((a, b) => {
      return dayjs(a, 'MM-DD').valueOf() - dayjs(b, 'MM-DD').valueOf()
    })

    return {
      labels: sortedDates,
      values: sortedDates.map((date) => {
        return dataMap.get(date) || 0
      }),
    }
  }
}

// 订单金额趋势图配置
const orderAmountChartOptions = computed<EChartsOption>(() => {
  const amountProcessed = processChartData(
    orderAmountData.value.amountList || [],
    dateFilter.value,
  )
  const refundProcessed = processChartData(
    orderAmountData.value.refundAmountList || [],
    dateFilter.value,
  )
  const inProgressProcessed = processChartData(
    orderAmountData.value.inProgressAmountList || [],
    dateFilter.value,
  )

  // 合并标签，确保所有数据集使用相同的x轴标签
  const isHourMode = dateFilter.value === 'today' || dateFilter.value === 'yesterday'
  let labels: string[] = []
  const amountDataMap = new Map<string, number>()
  const refundDataMap = new Map<string, number>()
  const inProgressDataMap = new Map<string, number>()

  if (isHourMode) {
    // 小时模式：使用24小时标签
    labels = generate24Hours()
    amountProcessed.labels.forEach((label, index) => {
      amountDataMap.set(label, amountProcessed.values[index])
    })
    refundProcessed.labels.forEach((label, index) => {
      refundDataMap.set(label, refundProcessed.values[index])
    })
    inProgressProcessed.labels.forEach((label, index) => {
      inProgressDataMap.set(label, inProgressProcessed.values[index])
    })
  }
  else {
    // 日期模式：合并所有日期
    const allDates = new Set([
      ...amountProcessed.labels,
      ...refundProcessed.labels,
      ...inProgressProcessed.labels,
    ])
    labels = Array.from(allDates).sort((a, b) => {
      return dayjs(a, 'MM-DD').valueOf() - dayjs(b, 'MM-DD').valueOf()
    })
    amountProcessed.labels.forEach((label, index) => {
      amountDataMap.set(label, amountProcessed.values[index])
    })
    refundProcessed.labels.forEach((label, index) => {
      refundDataMap.set(label, refundProcessed.values[index])
    })
    inProgressProcessed.labels.forEach((label, index) => {
      inProgressDataMap.set(label, inProgressProcessed.values[index])
    })
  }

  const convertToYuan = (value: number) => {
    const yuanString = fenToYuan(value || 0)
    const parsed = Number(yuanString)
    return Number.isNaN(parsed) ? 0 : parsed
  }

  const amountValues = labels.map(label => convertToYuan(amountDataMap.get(label) || 0))
  const refundValues = labels.map(label => convertToYuan(refundDataMap.get(label) || 0))
  const inProgressValues = labels.map(label => convertToYuan(inProgressDataMap.get(label) || 0))

  return {
    title: {
      text: '订单金额趋势',
      left: 'center',
      textStyle: {
        fontSize: 16,
        fontWeight: 'bold',
      },
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'cross',
      },
    },
    legend: {
      data: ['订单完成金额', '退款金额', '进行中订单金额'],
      top: 35,
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '15%',
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: labels,
      axisLabel: {
        interval: isHourMode ? 1 : 'auto',
        rotate: isHourMode ? 0 : 45,
      },
    },
    yAxis: {
      type: 'value',
      axisLabel: {
        formatter: (value: number) => {
          return value.toFixed(0)
        },
      },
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
              { offset: 0, color: 'rgba(64, 158, 255, 0.3)' },
              { offset: 1, color: 'rgba(64, 158, 255, 0.1)' },
            ],
          },
        },
        itemStyle: {
          color: '#409EFF',
        },
        data: amountValues,
      },
      {
        name: '退款金额',
        type: 'line',
        smooth: true,
        itemStyle: {
          color: '#67C23A',
        },
        data: refundValues,
      },
      {
        name: '进行中订单金额',
        type: 'line',
        smooth: true,
        itemStyle: {
          color: '#E6A23C',
        },
        data: inProgressValues,
      },
    ],
    toolbox: {
      feature: {
        saveAsImage: {
          show: true,
          name: '订单金额趋势',
        },
      },
      right: 10,
      top: 10,
    },
  }
})

// 订单数量趋势图配置
const orderSizeChartOptions = computed<EChartsOption>(() => {
  const sizeProcessed = processChartData(
    orderSizeData.value.amountList || [],
    dateFilter.value,
  )
  const refundSizeProcessed = processChartData(
    orderSizeData.value.refundAmountList || [],
    dateFilter.value,
  )
  const inProgressSizeProcessed = processChartData(
    orderSizeData.value.inProgressAmountList || [],
    dateFilter.value,
  )

  // 合并标签，确保所有数据集使用相同的x轴标签
  const isHourMode = dateFilter.value === 'today' || dateFilter.value === 'yesterday'
  let labels: string[] = []
  const sizeDataMap = new Map<string, number>()
  const refundSizeDataMap = new Map<string, number>()
  const inProgressSizeDataMap = new Map<string, number>()

  if (isHourMode) {
    // 小时模式：使用24小时标签
    labels = generate24Hours()
    sizeProcessed.labels.forEach((label, index) => {
      sizeDataMap.set(label, sizeProcessed.values[index])
    })
    refundSizeProcessed.labels.forEach((label, index) => {
      refundSizeDataMap.set(label, refundSizeProcessed.values[index])
    })
    inProgressSizeProcessed.labels.forEach((label, index) => {
      inProgressSizeDataMap.set(label, inProgressSizeProcessed.values[index])
    })
  }
  else {
    // 日期模式：合并所有日期
    const allDates = new Set([
      ...sizeProcessed.labels,
      ...refundSizeProcessed.labels,
      ...inProgressSizeProcessed.labels,
    ])
    labels = Array.from(allDates).sort((a, b) => {
      return dayjs(a, 'MM-DD').valueOf() - dayjs(b, 'MM-DD').valueOf()
    })
    sizeProcessed.labels.forEach((label, index) => {
      sizeDataMap.set(label, sizeProcessed.values[index])
    })
    refundSizeProcessed.labels.forEach((label, index) => {
      refundSizeDataMap.set(label, refundSizeProcessed.values[index])
    })
    inProgressSizeProcessed.labels.forEach((label, index) => {
      inProgressSizeDataMap.set(label, inProgressSizeProcessed.values[index])
    })
  }

  const sizeValues = labels.map(label => sizeDataMap.get(label) || 0)
  const refundSizeValues = labels.map(label => refundSizeDataMap.get(label) || 0)
  const inProgressSizeValues = labels.map(label => inProgressSizeDataMap.get(label) || 0)

  return {
    title: {
      text: '订单数量趋势',
      left: 'center',
      textStyle: {
        fontSize: 16,
        fontWeight: 'bold',
      },
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'cross',
      },
    },
    legend: {
      data: ['订单完成数量', '退款数量', '进行中订单数量'],
      top: 35,
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '15%',
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: labels,
      axisLabel: {
        interval: isHourMode ? 1 : 'auto',
        rotate: isHourMode ? 0 : 45,
      },
    },
    yAxis: {
      type: 'value',
      axisLabel: {
        formatter: (value: number) => {
          return value.toFixed(1)
        },
      },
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
              { offset: 0, color: 'rgba(64, 158, 255, 0.3)' },
              { offset: 1, color: 'rgba(64, 158, 255, 0.1)' },
            ],
          },
        },
        itemStyle: {
          color: '#409EFF',
        },
        data: sizeValues,
      },
      {
        name: '退款数量',
        type: 'line',
        smooth: true,
        itemStyle: {
          color: '#67C23A',
        },
        data: refundSizeValues,
      },
      {
        name: '进行中订单数量',
        type: 'line',
        smooth: true,
        itemStyle: {
          color: '#E6A23C',
        },
        data: inProgressSizeValues,
      },
    ],
    toolbox: {
      feature: {
        saveAsImage: {
          show: true,
          name: '订单数量趋势',
        },
      },
      right: 10,
      top: 10,
    },
  }
})

// 图表重新渲染的key，用于强制重新渲染
const amountChartKey = ref(0)
const sizeChartKey = ref(0)

// 强制重新渲染图表
function refreshCharts() {
  nextTick(() => {
    amountChartKey.value++
    sizeChartKey.value++
  })
}

// 初始化
onMounted(() => {
  fetchDashboardData()
  fetchAmountChartData()
  fetchSizeChartData()
})

// tab切换后重新渲染图表
onActivated(async () => {
  // 重新获取数据
  await Promise.all([
    fetchDashboardData(),
    fetchAmountChartData(),
    fetchSizeChartData(),
  ])
  // 延迟刷新图表，确保DOM已更新和数据已加载
  nextTick(() => {
    refreshCharts()
  })
})
</script>

<template>
  <el-card v-if="managementLinks.length" shadow="never" class="mb-4">
    <template #header>
      <span class="text-base font-medium">本站权限管理</span>
    </template>
    <div class="flex flex-wrap gap-3">
      <el-button v-for="item in managementLinks" :key="item.name" @click="router.push({ name: item.name })">
        <Icon :icon="item.icon" class="mr-2" />{{ item.title }}
      </el-button>
    </div>
  </el-card>
  <el-empty v-if="!canViewStatistics" description="暂无首页统计权限，请联系本站管理员分配权限" />
  <el-tabs v-if="canViewRelatedStatistics" v-model="tenantScope">
    <el-tab-pane label="本站" name="local" />
    <el-tab-pane label="关联的租户" name="related" />
  </el-tabs>
  <LinkedTenantStatistics v-if="canViewRelatedStatistics && tenantScope === 'related'" />
  <div v-if="canViewStatistics" v-show="tenantScope === 'local' || !canViewRelatedStatistics" class="white-dashboard">
    <el-alert v-if="dashboardFailed" title="统计数据加载失败，请刷新后重试" type="error" :closable="false" class="mb-4" />
    <!-- <el-row :gutter="16" class="mb-4">
      <el-col :xs="24" :sm="12">
        <el-card v-loading="dashboardLoading" shadow="never">
          <SummaryCard
            title="订单总笔数"
            icon="ep:tickets"
            icon-color="bg-blue-100"
            icon-bg-color="text-blue-500"
            :value="dashboardData.totalOrderCount || 0"
            suffix=" 笔"
          />
          <div class="mt-3 flex flex-wrap gap-x-6 text-sm text-gray-500">
            <span v-for="item in platformOrderCounts" :key="item.label">{{ item.label }}：{{ item.orderCount }} 笔</span>
          </div>
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12">
        <el-card v-loading="dashboardLoading" shadow="never">
          <SummaryCard
            title="退款总笔数"
            icon="ep:refresh-left"
            icon-color="bg-red-100"
            icon-bg-color="text-red-500"
            :value="dashboardData.totalRefundCount || 0"
            suffix=" 笔"
          />
          <div class="mt-3 flex flex-wrap gap-x-6 text-sm text-gray-500">
            <span v-for="item in platformOrderCounts" :key="item.label">{{ item.label }}：{{ item.refundCount }} 笔</span>
          </div>
        </el-card>
      </el-col>
    </el-row> -->
    <!-- KPI卡片区域 -->
    <el-row :gutter="16" class="kpi-row mb-4">
      <el-col :xs="24" :sm="12" :md="6" :lg="6">
        <el-card shadow="never" :loading="dashboardLoading">
          <SummaryCard
            title="总订单金额"
            icon="ep:money"
            icon-color="bg-blue-100"
            icon-bg-color="text-blue-500"
            prefix="¥ "
            :decimals="2"
            :value="Number(fenToYuan(dashboardData.totalOrderAmount || 0))"
          />
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :md="6" :lg="6">
        <el-card shadow="never" :loading="dashboardLoading">
          <SummaryCard
            title="今日订单金额"
            icon="ep:money"
            icon-color="bg-green-100"
            icon-bg-color="text-green-500"
            prefix="¥ "
            :decimals="2"
            :value="Number(fenToYuan(dashboardData.todayOrderAmount || 0))"
          />
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :md="6" :lg="6">
        <el-card shadow="never" :loading="dashboardLoading">
          <SummaryCard
            title="总用户数"
            icon="ep:user"
            icon-color="bg-purple-100"
            icon-bg-color="text-purple-500"
            :value="dashboardData.totalUserCount || 0"
          />
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :md="6" :lg="6">
        <el-card shadow="never" :loading="dashboardLoading">
          <SummaryCard
            title="总利润"
            icon="ep:present"
            icon-color="bg-orange-100"
            icon-bg-color="text-orange-500"
            prefix="¥ "
            :decimals="2"
            :value="Number(fenToYuan((dashboardData.totalFeeAmount || 0) + (dashboardData.giftFeeAmount || 0)))"
          />
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :md="6" :lg="6">
        <el-card shadow="never" :loading="dashboardLoading">
          <SummaryCard
            title="退款金额"
            icon="ep:calendar"
            icon-color="bg-red-100"
            icon-bg-color="text-red-500"
            :value="Number(fenToYuan(dashboardData.refundAmount || 0))"
          />
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :md="6" :lg="6">
        <el-card shadow="never" :loading="dashboardLoading">
          <SummaryCard
            title="今日新增用户数"
            icon="ep:user-filled"
            icon-color="bg-cyan-100"
            icon-bg-color="text-cyan-500"
            :value="Number(dashboardData.todayUserCount || 0)"
          />
        </el-card>
      </el-col>
      <!-- <el-col :xs="24" :sm="12" :md="6" :lg="6">
        <el-card shadow="never" :loading="dashboardLoading">
          <SummaryCard
            title="打赏利润"
            icon="ep:calendar"
            icon-color="bg-yellow-100"
            icon-bg-color="text-yellow-500"
            prefix="¥ "
            :decimals="2"
            :value="Number(fenToYuan(dashboardData.giftFeeAmount || 0))"
          />
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :md="6" :lg="6">
        <el-card shadow="never" :loading="dashboardLoading">
          <SummaryCard
            title="今日新增打手"
            icon="ep:arrow-left"
            icon-color="bg-indigo-100"
            icon-bg-color="text-indigo-500"
            :value="dashboardData.todayApplyCount || 0"
          />
        </el-card>
      </el-col> -->
      <el-col :xs="24" :sm="12" :md="6" :lg="6">
        <el-card shadow="never" :loading="dashboardLoading">
          <SummaryCard
            title="复购率"
            icon="ep:present"
            icon-color="bg-orange-100"
            icon-bg-color="text-orange-500"
            :value="Number((dashboardData.repeatPurchaseRate || 0) * 100)"
            suffix="%"
          />
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :md="6" :lg="6">
        <el-card shadow="never" :loading="dashboardLoading">
          <SummaryCard
            title="新用户消费金额"
            icon="ep:user-filled"
            icon-color="bg-cyan-100"
            icon-bg-color="text-cyan-500"
            prefix="¥ "
            :decimals="2"
            :value="Number(fenToYuan(dashboardData.newUserOrderAmount || 0))"
          />
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :md="6" :lg="6">
        <el-card shadow="never" :loading="dashboardLoading">
          <SummaryCard
            title="手机端消费"
            icon="ep:iphone"
            icon-color="bg-blue-100"
            icon-bg-color="text-blue-500"
            prefix="¥ "
            :decimals="2"
            :value="Number(fenToYuan(dashboardData.mobileOrderAmount || 0))"
          />
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :md="6" :lg="6">
        <el-card shadow="never" :loading="dashboardLoading">
          <SummaryCard
            title="电脑端消费"
            icon="ep:monitor"
            icon-color="bg-purple-100"
            icon-bg-color="text-purple-500"
            prefix="¥ "
            :decimals="2"
            :value="Number(fenToYuan(dashboardData.computerOrderAmount || 0))"
          />
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :md="6" :lg="6">
        <el-card shadow="never" :loading="dashboardLoading">
          <SummaryCard
            title="今日打款"
            icon="ep:wallet"
            icon-color="bg-green-100"
            icon-bg-color="text-green-500"
            prefix="¥ "
            :decimals="2"
            :value="Number(fenToYuan(dashboardData.todayPaidWithdrawAmount || 0))"
          />
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :md="6" :lg="6">
        <el-card shadow="never" :loading="dashboardLoading">
          <SummaryCard
            title="昨日打款"
            icon="ep:wallet"
            icon-color="bg-teal-100"
            icon-bg-color="text-teal-500"
            prefix="¥ "
            :decimals="2"
            :value="Number(fenToYuan(dashboardData.yesterdayPaidWithdrawAmount || 0))"
          />
        </el-card>
      </el-col>
      <!-- <el-col :xs="24" :sm="12" :md="6" :lg="6">
        <el-card shadow="never" :loading="dashboardLoading">
          <SummaryCard
            title="打手服务费"
            icon="ep:calendar"
            icon-color="bg-pink-100"
            icon-bg-color="text-pink-500"
            prefix="¥ "
            :decimals="2"
            :value="Number(fenToYuan(dashboardData.totalFeeAmount || 0))"
          />
        </el-card>
      </el-col> -->
    </el-row>

    <!-- <el-row :gutter="16" class="mb-4">
      <el-col :xs="24" :sm="12" :md="8" :lg="8">
        <el-card shadow="never" :loading="dashboardLoading">
          <SummaryCard
            title="复购率"
            icon="ep:present"
            icon-color="bg-orange-100"
            icon-bg-color="text-orange-500"
            :value="Number((dashboardData.repeatPurchaseRate || 0) * 100)"
            suffix="%"
          />
        </el-card>
      </el-col>
    </el-row> -->

    <OrderCountStatistics :rows="dashboardData.orderCountStatistics || []" :loading="dashboardLoading" />
    <ProductSalesRank :start-time="selectedDateRange.startTime" :end-time="selectedDateRange.endTime" />

    <!-- 统一的筛选器 -->
    <el-card shadow="never" class="mb-4">
      <div class="flex flex-wrap items-center gap-4">
        <span class="text-base font-medium">趋势图订单类型：</span>
        <el-radio-group v-model="levelType" @change="handleLevelTypeChange">
          <el-radio-button :value="1">
            陪玩
          </el-radio-button>
          <el-radio-button :value="2">
            打手
          </el-radio-button>
        </el-radio-group>
        <span class="ml-4 text-base font-medium">时间范围：</span>
        <el-radio-group v-model="dateFilter" @change="handleDateFilterChange">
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
          <el-radio-button value="lastMonth">
            上月
          </el-radio-button>
          <el-radio-button value="thisMonth">
            本月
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
          @change="handleCustomDateChange"
        />
        <el-button
          v-if="dateFilter !== 'custom'"
          @click="customDatePickerRef?.handleOpen()"
        >
          指定日期
        </el-button>
      </div>
    </el-card>

    <!-- 订单金额趋势图表 -->
    <el-card shadow="never" class="mb-4" :loading="amountChartLoading">
      <template #header>
        <div class="flex flex-wrap items-center gap-4">
          <span class="text-base font-medium">订单完成金额趋势</span>
        </div>
      </template>
      <Echart :key="amountChartKey" ref="amountChartRef" :height="400" :options="orderAmountChartOptions" />
    </el-card>

    <!-- 订单数量趋势图表 -->
    <el-card shadow="never" class="mb-4" :loading="sizeChartLoading">
      <template #header>
        <div class="flex flex-wrap items-center gap-4">
          <span class="text-base font-medium">订单完成数量趋势</span>
        </div>
      </template>
      <Echart :key="sizeChartKey" ref="sizeChartRef" :height="400" :options="orderSizeChartOptions" />
    </el-card>
  </div>
</template>

    <style scoped>
    .white-dashboard :deep(.el-card) {
  background-color: #ffffff;
}
.white-dashboard {
  color: #303133;
}
/* KPI 卡片换行后上下留出间距 */
.kpi-row > .el-col {
  margin-bottom: 16px;
}
</style>
