<script setup lang="ts">
import type { LinkedTenant, RelatedStats } from '@/api/gamer/tenantOrder'
import { getEffectiveTenants, getRelatedStats } from '@/api/gamer/tenantOrder'
import { fenToYuan } from '@/utils'

const range = ref<[string, string]>()
const sources = ref<LinkedTenant[]>([])
const sourceId = shallowRef<number>()
const loading = shallowRef(false)
const failed = shallowRef(false)
const data = ref<Partial<RelatedStats>>({})
let version = 0
async function load() {
  const id = ++version
  loading.value = true
  failed.value = false
  data.value = {}
  try {
    const result = await getRelatedStats({ startTime: range.value?.[0], endTime: range.value?.[1], orderTenantId: sourceId.value })
    if (id === version) data.value = result
  }
  catch { if (id === version) failed.value = true }
  finally { if (id === version) loading.value = false }
}
onMounted(() => {
  getEffectiveTenants().then((items) => {
    sources.value = items
  })
  load()
})
const cards = computed(() => [
  { title: '本站打手承接订单', value: data.value.orderCount || 0, unit: '单' },
  { title: '已完成订单', value: data.value.completedOrderCount || 0, unit: '单' },
  { title: '关联订单实付规模', value: fenToYuan(data.value.actualAmount || 0), unit: '元' },
  { title: '本站打手结算净额', value: fenToYuan(data.value.netFighterAmount || 0), unit: '元' },
  { title: '本站平台利润', value: '0.00', unit: '元' },
  { title: '退款待追回', value: fenToYuan(data.value.pendingRecoveryAmount || 0), unit: '元' },
])
</script>

<template>
  <ContentWrap>
    <el-form inline>
      <el-form-item label="来源租户">
        <el-select v-model="sourceId" clearable placeholder="全部来源" class="w-48">
          <el-option v-for="source in sources" :key="source.id" :label="source.name" :value="source.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="订单创建时间">
        <el-date-picker v-model="range" type="datetimerange" value-format="YYYY-MM-DD HH:mm:ss" start-placeholder="开始时间" end-placeholder="结束时间" clearable />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="load">
          查询
        </el-button>
      </el-form-item>
    </el-form>
    <el-alert v-if="failed" title="关联统计加载失败，请重试" type="error" :closable="false" class="mb-4" />
    <el-row v-loading="loading" :gutter="16">
      <el-col v-for="card in cards" :key="card.title" :xs="24" :sm="12" :lg="8">
        <el-card shadow="never" class="mb-4">
          <div class="mb-3 text-gray-500">
            {{ card.title }}
          </div><span class="text-3xl font-semibold">{{ card.value }}</span><span class="ml-2">{{ card.unit }}</span>
        </el-card>
      </el-col>
    </el-row>
    <p class="text-gray-500">
      未结算订单的打手结算金额为 0。双方清算净额：¥{{ fenToYuan(data.bilateralPayableAmount || 0) }}（应结算减退款冲正，不代表已划款）。解除关联后，已承接订单仍保留在历史统计中。
    </p>
  </ContentWrap>
</template>
