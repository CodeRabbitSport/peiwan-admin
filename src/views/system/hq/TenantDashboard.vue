<script setup lang="ts">
import type { EChartsOption } from 'echarts'

import dayjs from 'dayjs'

import * as TenantApi from '@/api/system/tenant'
import * as TenantPackageApi from '@/api/system/tenantPackage'
import { Echart } from '@/components/Echart'
import SummaryCard from '@/components/SummaryCard/index.vue'
import { useTagsView } from '@/hooks/web/useTagsView'
import { usePermissionStore } from '@/store/modules/permission'
import { fenToYuan } from '@/utils'
import { setVisitTenantId } from '@/utils/auth'
import { DICT_TYPE } from '@/utils/dict'
import { dateFormatter } from '@/utils/formatTime'
import { checkPermi } from '@/utils/permission'
import RelationsPanel from '@/views/gamer/tenantOrder/RelationsPanel.vue'

defineOptions({ name: 'HqTenantDashboard' })

const router = useRouter()
const message = useMessage()
const tagsView = useTagsView()
const permissionStore = usePermissionStore()

const loading = shallowRef(false)
const summaryLoading = shallowRef(false)
const list = ref<any[]>([])
const total = shallowRef(0)
const allTenantsSnapshot = ref<any[]>([])
const packageList = ref<TenantPackageApi.TenantPackageVO[]>([])

const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  name: undefined as string | undefined,
  status: undefined as number | undefined,
  sortField: 'currentMonthProfit' as 'currentMonthProfit' | 'totalProfit' | undefined,
  sortOrder: 'desc' as 'asc' | 'desc' | undefined,
})

const relationTenantId = shallowRef<number>()
const relationVisible = shallowRef(false)

const canVisitTenant = computed(() => checkPermi(['system:tenant:visit']))

const packageNameMap = computed(() => {
  const map = new Map<number, string>()
  map.set(0, '系统租户')
  for (const pkg of packageList.value) {
    map.set(pkg.id, pkg.name)
  }
  return map
})

const summaryStats = computed(() => {
  const rows = allTenantsSnapshot.value.length ? allTenantsSnapshot.value : list.value
  const now = dayjs()
  let monthProfitFen = 0
  let totalProfitFen = 0
  let activeCount = 0
  let expiringSoonCount = 0

  for (const row of rows) {
    monthProfitFen += Number(row.currentMonthProfit || 0)
    totalProfitFen += Number(row.totalProfit || 0)
    if (row.status === 0) activeCount++
    if (row.expireTime) {
      const daysLeft = dayjs(row.expireTime).diff(now, 'day')
      if (daysLeft >= 0 && daysLeft <= 30) expiringSoonCount++
    }
  }

  return {
    tenantTotal: total.value || rows.length,
    activeCount,
    expiringSoonCount,
    monthProfitYuan: Number(fenToYuan(monthProfitFen)),
    totalProfitYuan: Number(fenToYuan(totalProfitFen)),
    packageCount: packageList.value.length,
  }
})

const topTenantChartOptions = computed<EChartsOption>(() => {
  const rows = [...(allTenantsSnapshot.value.length ? allTenantsSnapshot.value : list.value)]
    .sort((a, b) => Number(b.currentMonthProfit || 0) - Number(a.currentMonthProfit || 0))
    .slice(0, 8)
    .reverse()

  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: '3%', right: '6%', top: 16, bottom: 16, containLabel: true },
    xAxis: {
      type: 'value',
      axisLabel: { formatter: (v: number) => `¥${v}` },
    },
    yAxis: {
      type: 'category',
      data: rows.map(item => item.name || `租户#${item.id}`),
    },
    series: [
      {
        name: '当月收入（元）',
        type: 'bar',
        barMaxWidth: 22,
        itemStyle: {
          color: '#4F46E5',
          borderRadius: [0, 6, 6, 0],
        },
        data: rows.map(item => Number(fenToYuan(item.currentMonthProfit || 0))),
      },
    ],
  }
})

const packageChartOptions = computed<EChartsOption>(() => {
  const rows = allTenantsSnapshot.value.length ? allTenantsSnapshot.value : list.value
  const counter = new Map<string, number>()
  for (const row of rows) {
    const label = packageNameMap.value.get(row.packageId) || `套餐#${row.packageId ?? '-'}`
    counter.set(label, (counter.get(label) || 0) + 1)
  }

  const pieData = Array.from(counter.entries()).map(([name, value]) => ({ name, value }))

  return {
    tooltip: { trigger: 'item' },
    legend: { bottom: 0, type: 'scroll' },
    series: [
      {
        name: '套餐分布',
        type: 'pie',
        radius: ['44%', '70%'],
        center: ['50%', '44%'],
        itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
        data: pieData,
      },
    ],
  }
})

async function loadTable() {
  loading.value = true
  try {
    const data = await TenantApi.getTenantPage(queryParams)
    list.value = data.list || []
    total.value = data.total || 0
  }
  finally {
    loading.value = false
  }
}

async function loadSnapshot() {
  summaryLoading.value = true
  try {
    const [snapshotRes, packages] = await Promise.all([
      TenantApi.getTenantPage({
        pageNo: 1,
        pageSize: 100,
        sortField: 'currentMonthProfit',
        sortOrder: 'desc',
      }),
      TenantPackageApi.getTenantPackageList(),
    ])
    allTenantsSnapshot.value = snapshotRes.list || []
    packageList.value = packages || []
  }
  catch {
    packageList.value = []
  }
  finally {
    summaryLoading.value = false
  }
}

function handleQuery() {
  queryParams.pageNo = 1
  loadTable()
}

function handleReset() {
  queryParams.name = undefined
  queryParams.status = undefined
  queryParams.sortField = 'currentMonthProfit'
  queryParams.sortOrder = 'desc'
  handleQuery()
}

function handleSortChange({
  prop,
  order,
}: {
  prop?: string
  order?: 'ascending' | 'descending' | null
}) {
  queryParams.sortField
    = order && (prop === 'currentMonthProfit' || prop === 'totalProfit') ? prop : undefined
  queryParams.sortOrder = order === 'ascending' ? 'asc' : order === 'descending' ? 'desc' : undefined
  queryParams.pageNo = 1
  loadTable()
}

function openRelations(tenantId: number) {
  relationTenantId.value = tenantId
  relationVisible.value = true
}

async function handleInspectTenant(row: any) {
  setVisitTenantId(row.id)
  await permissionStore.setPerspective('tenant')
  tagsView.closeAll()
  message.success(`已切换至租户视角：${row.name}`)
  await router.push('/index')
}

onMounted(() => {
  loadTable()
  loadSnapshot()
})
</script>

<template>
  <div class="hq-dashboard">
    <!-- 平台总览 4 格 KPI -->
    <el-row :gutter="14" class="mb-3">
      <el-col :xs="24" :sm="12" :lg="6" class="mb-3">
        <el-card shadow="never" :loading="summaryLoading">
          <SummaryCard
            title="入驻租户总数"
            icon="ep:office-building"
            icon-color="bg-indigo-50"
            icon-bg-color="text-indigo-600"
            :value="summaryStats.tenantTotal"
            suffix=" 家"
          />
          <div class="mt-2 text-xs text-[var(--el-text-color-secondary)]">
            营业中 {{ summaryStats.activeCount }} 家 · 30天内到期 {{ summaryStats.expiringSoonCount }} 家
          </div>
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :lg="6" class="mb-3">
        <el-card shadow="never" :loading="summaryLoading">
          <SummaryCard
            title="平台当月总收入"
            icon="ep:trend-charts"
            icon-color="bg-blue-50"
            icon-bg-color="text-blue-600"
            prefix="¥ "
            :decimals="2"
            :value="summaryStats.monthProfitYuan"
          />
          <div class="mt-2 text-xs text-[var(--el-text-color-secondary)]">
            按各俱乐部租户当月利润实时汇总
          </div>
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :lg="6" class="mb-3">
        <el-card shadow="never" :loading="summaryLoading">
          <SummaryCard
            title="平台累计总收入"
            icon="ep:coin"
            icon-color="bg-emerald-50"
            icon-bg-color="text-emerald-600"
            prefix="¥ "
            :decimals="2"
            :value="summaryStats.totalProfitYuan"
          />
          <div class="mt-2 text-xs text-[var(--el-text-color-secondary)]">
            全平台历史累计利润总额
          </div>
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12" :lg="6" class="mb-3">
        <el-card shadow="never" :loading="summaryLoading">
          <SummaryCard
            title="在用租户套餐"
            icon="ep:files"
            icon-color="bg-amber-50"
            icon-bg-color="text-amber-600"
            :value="summaryStats.packageCount"
            suffix=" 套"
          />
          <div class="mt-2 flex items-center justify-between text-xs text-[var(--el-text-color-secondary)]">
            <span>支持跨租户派单与抽成结算</span>
            <el-button link type="primary" size="small" @click="router.push('/hq-business/package-settlement')">
              管理套餐
            </el-button>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 图表概览：Top 租户当月收入排行 + 套餐分布 -->
    <el-row :gutter="14" class="mb-3">
      <el-col :xs="24" :lg="15" class="mb-3">
        <el-card shadow="never" :loading="summaryLoading">
          <template #header>
            <div class="flex items-center justify-between">
              <span class="text-[15px] font-semibold">当月收入 Top 8 租户</span>
              <el-button link type="primary" @click="router.push('/hq-business/tenants')">
                进入租户管理
              </el-button>
            </div>
          </template>
          <Echart :height="270" :options="topTenantChartOptions" />
        </el-card>
      </el-col>
      <el-col :xs="24" :lg="9" class="mb-3">
        <el-card shadow="never" :loading="summaryLoading">
          <template #header>
            <span class="text-[15px] font-semibold">租户套餐结构分布</span>
          </template>
          <Echart :height="270" :options="packageChartOptions" />
        </el-card>
      </el-col>
    </el-row>

    <!-- 租户经营排行榜与一键巡检列表 -->
    <ContentWrap>
      <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
        <span class="text-[15px] font-semibold">租户经营排行与巡检台</span>
        <el-form :model="queryParams" :inline="true" class="-mb-[12px]" @submit.prevent="handleQuery">
          <el-form-item label="租户名称">
            <el-input
              v-model="queryParams.name"
              placeholder="搜索租户名"
              clearable
              class="!w-[200px]"
              @keyup.enter="handleQuery"
            />
          </el-form-item>
          <el-form-item label="状态">
            <el-select v-model="queryParams.status" placeholder="全部状态" clearable class="!w-[140px]" @change="handleQuery">
              <el-option label="正常" :value="0" />
              <el-option label="停用" :value="1" />
            </el-select>
          </el-form-item>
          <el-form-item>
            <el-button type="primary" @click="handleQuery">
              <Icon icon="ep:search" class="mr-1" />查询
            </el-button>
            <el-button @click="handleReset">
              重置
            </el-button>
          </el-form-item>
        </el-form>
      </div>

      <el-table
        v-loading="loading"
        :data="list"
        row-key="id"
        :default-sort="{ prop: 'currentMonthProfit', order: 'descending' }"
        @sort-change="handleSortChange"
      >
        <el-table-column label="租户ID" prop="id" width="90" align="center" />
        <el-table-column label="租户名称" prop="name" min-width="170" />
        <el-table-column label="套餐" min-width="130" align="center">
          <template #default="{ row }">
            <el-tag :type="row.packageId === 0 ? 'danger' : 'primary'" effect="light" size="small">
              {{ packageNameMap.get(row.packageId) || `套餐#${row.packageId ?? '-'}` }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="联系人" min-width="150">
          <template #default="{ row }">
            <div>{{ row.contactName || '--' }}</div>
            <div class="text-xs text-[var(--el-text-color-secondary)]">
              {{ row.contactMobile || '--' }}
            </div>
          </template>
        </el-table-column>
        <el-table-column label="当月收入" prop="currentMonthProfit" min-width="140" align="right" sortable="custom">
          <template #default="{ row }">
            <span class="text-[var(--el-color-primary)] font-semibold">
              ¥{{ fenToYuan(row.currentMonthProfit || 0) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="累计总收入" prop="totalProfit" min-width="140" align="right" sortable="custom">
          <template #default="{ row }">
            <span class="font-medium">¥{{ fenToYuan(row.totalProfit || 0) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="绑定域名" min-width="190">
          <template #default="{ row }">
            <div v-if="row.websites?.length" class="flex flex-wrap gap-1">
              <el-tag v-for="site in row.websites" :key="site" size="small" type="info" effect="plain">
                {{ site }}
              </el-tag>
            </div>
            <span v-else class="text-xs text-[var(--el-text-color-secondary)]">-</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" prop="status" width="95" align="center">
          <template #default="{ row }">
            <dict-tag :type="DICT_TYPE.COMMON_STATUS" :value="row.status" />
          </template>
        </el-table-column>
        <el-table-column label="到期时间" prop="expireTime" width="175" align="center" :formatter="dateFormatter" />
        <el-table-column label="操作" width="180" fixed="right" align="center">
          <template #default="{ row }">
            <el-button
              v-if="canVisitTenant"
              link
              type="primary"
              @click="handleInspectTenant(row)"
            >
              巡检租户
            </el-button>
            <el-button
              v-hasPermi="['gamer:tenant-order-relation:update']"
              link
              type="primary"
              @click="openRelations(row.id)"
            >
              关联关系
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <Pagination
        v-model:page="queryParams.pageNo"
        v-model:limit="queryParams.pageSize"
        :total="total"
        @pagination="loadTable"
      />
    </ContentWrap>

    <Dialog v-model="relationVisible" :title="`关联租户配置（#${relationTenantId}）`" width="1000px">
      <RelationsPanel v-if="relationVisible" :tenant-id="relationTenantId" />
    </Dialog>
  </div>
</template>
