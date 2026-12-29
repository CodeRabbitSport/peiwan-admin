<script setup lang="ts">
import type { AcceptorRanking, AcceptorRankingMetric, AcceptorRankingQuery } from '@/api/gamer/levelapply'
import { LevelApplyApi } from '@/api/gamer/levelapply'
import { fenToYuan } from '@/utils'

defineOptions({ name: 'AcceptorRanking' })

const props = withDefaults(
  defineProps<{
    defaultLevelType?: 1 | 2
    hideRoleSwitch?: boolean
  }>(),
  {
    defaultLevelType: 2,
    hideRoleSwitch: false,
  },
)

const metrics: { value: AcceptorRankingMetric, label: string }[] = [
  { value: 'balance', label: '可用余额' },
  { value: 'depositBalance', label: '保证金' },
  { value: 'totalExperience', label: '积分' },
  { value: 'totalExpense', label: '累计消费' },
  { value: 'todayAcceptAmount', label: '接单金额（今日）' },
  { value: 'monthAcceptAmount', label: '接单金额（本月）' },
  { value: 'totalAcceptAmount', label: '接单金额（合计）' },
  { value: 'totalAcceptCount', label: '接单数量' },
  { value: 'renewalRate', label: '续单率' },
  { value: 'repurchaseRate', label: '复购率' },
]
const columns: { prop: AcceptorRankingMetric, label: string }[] = [
  { prop: 'balance', label: '可用余额（元）' },
  { prop: 'depositBalance', label: '保证金（元）' },
  { prop: 'totalExperience', label: '积分' },
  { prop: 'totalExpense', label: '累计消费（元）' },
  { prop: 'todayAcceptAmount', label: '今日接单金额（元）' },
  { prop: 'monthAcceptAmount', label: '本月接单金额（元）' },
  { prop: 'totalAcceptAmount', label: '接单金额合计（元）' },
  { prop: 'totalAcceptCount', label: '接单数量（单）' },
  { prop: 'renewalRate', label: '续单率' },
  { prop: 'repurchaseRate', label: '复购率' },
]

const dateRange = shallowRef<[string, string] | null>(null)
const query = reactive<AcceptorRankingQuery>({
  pageNo: 1,
  pageSize: 10,
  levelType: props.defaultLevelType,
  userId: undefined,
  nickname: '',
  sortField: 'balance',
  sortOrder: 'desc',
})
const loading = shallowRef(false)
const list = ref<AcceptorRanking[]>([])
const total = shallowRef(0)
const loadFailed = shallowRef(false)
const currentMetric = computed(() => metrics.find(item => item.value === query.sortField)?.label)
let requestVersion = 0

async function load() {
  const version = ++requestVersion
  loading.value = true
  loadFailed.value = false
  try {
    const result = await LevelApplyApi.getAcceptorRankingPage({
      ...query,
      startDate: dateRange.value?.[0],
      endDate: dateRange.value?.[1],
    })
    if (version !== requestVersion) return
    list.value = result.list
    total.value = result.total
  }
  catch {
    if (version !== requestVersion) return
    list.value = []
    total.value = 0
    loadFailed.value = true
  }
  finally {
    if (version === requestVersion) loading.value = false
  }
}

function search() {
  query.pageNo = 1
  load()
}

function reset() {
  query.userId = undefined
  query.nickname = ''
  dateRange.value = null
  query.sortField = 'balance'
  query.sortOrder = 'desc'
  search()
}

function formatMetric(row: AcceptorRanking, metric: AcceptorRankingMetric) {
  if (metric === 'totalAcceptCount')
    return row.totalAcceptCount ?? 0
  if (metric === 'renewalRate')
    return row.servedCustomerCount ? `${Number(row.renewalRate || 0).toFixed(2)}%` : '--'
  if (metric === 'repurchaseRate')
    return row.firstCustomerCount ? `${Number(row.repurchaseRate || 0).toFixed(2)}%` : '--'
  return fenToYuan(row[metric])
}

function customerCounts(row: AcceptorRanking, metric: AcceptorRankingMetric) {
  if (metric === 'renewalRate')
    return `${row.renewalCustomerCount || 0} / ${row.servedCustomerCount || 0} 位老板`
  if (metric === 'repurchaseRate')
    return `${row.repurchaseCustomerCount || 0} / ${row.firstCustomerCount || 0} 位老板`
  return ''
}

onMounted(load)
onBeforeUnmount(() => {
  requestVersion++
})
</script>

<template>
  <ContentWrap :title="props.hideRoleSwitch ? undefined : '打手 / 陪玩排行榜'">
    <el-radio-group v-if="!props.hideRoleSwitch" v-model="query.levelType" class="mb-4" @change="search">
      <el-radio-button :value="2">
        打手
      </el-radio-button>
      <el-radio-button :value="1">
        陪玩
      </el-radio-button>
    </el-radio-group>
    <el-form :model="query" inline @submit.prevent="search">
      <el-form-item label="用户ID">
        <el-input-number v-model="query.userId" :min="1" :precision="0" :controls="false" placeholder="请输入用户ID" class="!w-40" @keyup.enter="search" />
      </el-form-item>
      <el-form-item label="用户昵称">
        <el-input v-model="query.nickname" clearable :maxlength="100" placeholder="请输入用户昵称" class="!w-44" @keyup.enter="search" @clear="search" />
      </el-form-item>
      <el-form-item label="排行指标">
        <el-select v-model="query.sortField" class="!w-48" @change="search">
          <el-option v-for="metric in metrics" :key="metric.value" :label="metric.label" :value="metric.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="统计日期">
        <el-date-picker
          v-model="dateRange"
          type="daterange"
          value-format="YYYY-MM-DD"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          class="!w-64"
          @change="search"
        />
      </el-form-item>
      <el-form-item label="排序">
        <el-select v-model="query.sortOrder" class="!w-32" @change="search">
          <el-option label="从高到低" value="desc" />
          <el-option label="从低到高" value="asc" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="search">
          <Icon icon="ep:search" class="mr-1" /> 查询
        </el-button>
        <el-button @click="reset">
          重置
        </el-button>
      </el-form-item>
    </el-form>
    <el-alert type="info" :closable="false" show-icon title="接单金额、数量按接单确认时间筛选（北京时间），仅统计已完成订单，退款订单不计入；数量按订单去重，金额为接单人分成。未选日期统计全部时间，今日、本月金额同时受日期范围限制。余额、保证金、积分、累计消费展示当前值。" />
    <el-alert class="mt-2" type="info" :closable="false" title="续单率 = 续单老板人数 / 服务老板人数（服务某老板后，后续由本人或该单共同接单人再次服务即记为续单）；复购率 = 后续在本店再次完成订单的首单老板人数 / 首单老板人数，可更换打手。所选日期按订单完成时间筛选服务老板及首单老板，续单、复购看全部历史；两项合并本店打手、陪玩已完成订单，按老板去重，排行需历史累计接满 10 单。" />
  </ContentWrap>

  <ContentWrap>
    <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
      <span class="font-medium">{{ query.levelType === 2 ? '打手' : '陪玩' }} · {{ currentMetric }}排行</span>
      <span class="text-sm text-gray-500">共 {{ total }} 人，同一用户仅显示一次</span>
    </div>
    <el-table v-loading="loading" :data="list" row-key="userId" stripe>
      <el-table-column label="排名" prop="rank" width="76" align="center" fixed="left">
        <template #default="{ row }">
          <span :class="{ 'text-primary font-semibold': row.rank <= 3 }">{{ row.rank }}</span>
        </template>
      </el-table-column>
      <el-table-column label="用户" min-width="210" fixed="left">
        <template #default="{ row }">
          <div class="flex items-center gap-3 py-1">
            <el-avatar :src="row.avatar" :size="36">
              {{ (row.nickname || '?').slice(0, 1) }}
            </el-avatar>
            <div class="min-w-0">
              <div class="truncate">
                {{ row.nickname || '--' }}
              </div>
              <div class="text-xs text-gray-500">
                ID: {{ row.userId }}
              </div>
            </div>
          </div>
        </template>
      </el-table-column>
      <el-table-column v-for="column in columns" :key="column.prop" :prop="column.prop" :label="column.label" :min-width="column.label.length > 7 ? 155 : 130" align="right">
        <template #default="{ row }">
          <span :class="{ 'text-primary font-semibold': query.sortField === column.prop }">{{ formatMetric(row, column.prop) }}</span>
          <div v-if="customerCounts(row, column.prop)" class="text-xs text-gray-500">
            {{ customerCounts(row, column.prop) }}
          </div>
        </template>
      </el-table-column>
      <template #empty>
        <el-empty :description="loadFailed ? '排行榜加载失败，请重试' : '暂无符合条件的用户'">
          <el-button v-if="loadFailed" type="primary" @click="load">
            重新加载
          </el-button>
        </el-empty>
      </template>
    </el-table>
    <Pagination v-model:page="query.pageNo" v-model:limit="query.pageSize" :total="total" @pagination="load" />
  </ContentWrap>
</template>
