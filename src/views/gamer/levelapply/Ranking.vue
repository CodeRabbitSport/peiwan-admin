<script setup lang="ts">
import type { AcceptorRanking, AcceptorRankingMetric, AcceptorRankingQuery } from '@/api/gamer/levelapply'
import { LevelApplyApi } from '@/api/gamer/levelapply'
import { fenToYuan } from '@/utils'

defineOptions({ name: 'AcceptorRanking' })

const metrics: { value: AcceptorRankingMetric, label: string }[] = [
  { value: 'balance', label: '可用余额' },
  { value: 'depositBalance', label: '保证金' },
  { value: 'totalExperience', label: '积分' },
  { value: 'totalExpense', label: '累计消费' },
  { value: 'todayAcceptAmount', label: '接单金额（今日）' },
  { value: 'monthAcceptAmount', label: '接单金额（本月）' },
  { value: 'totalAcceptAmount', label: '接单金额（总）' },
]
const columns: { prop: AcceptorRankingMetric, label: string }[] = [
  { prop: 'balance', label: '可用余额（元）' },
  { prop: 'depositBalance', label: '保证金（元）' },
  { prop: 'totalExperience', label: '积分' },
  { prop: 'totalExpense', label: '累计消费（元）' },
  { prop: 'todayAcceptAmount', label: '今日接单金额（元）' },
  { prop: 'monthAcceptAmount', label: '本月接单金额（元）' },
  { prop: 'totalAcceptAmount', label: '总接单金额（元）' },
]

const query = reactive<AcceptorRankingQuery>({
  pageNo: 1,
  pageSize: 10,
  levelType: 2,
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
    const result = await LevelApplyApi.getAcceptorRankingPage({ ...query })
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
  query.sortField = 'balance'
  query.sortOrder = 'desc'
  search()
}

onMounted(load)
onBeforeUnmount(() => {
  requestVersion++
})
</script>

<template>
  <ContentWrap title="打手 / 陪玩排行榜">
    <el-radio-group v-model="query.levelType" class="mb-4" @change="search">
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
    <el-alert type="info" :closable="false" show-icon title="接单金额为已完成订单的接单人分成，按接单确认时间统计今日、本月（北京时间），退款订单不计入。" />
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
          <span :class="{ 'text-primary font-semibold': query.sortField === column.prop }">{{ fenToYuan(row[column.prop]) }}</span>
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
