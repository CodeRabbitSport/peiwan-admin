<script setup lang="ts">
import type { LinkedTenant, RelatedStats } from '@/api/gamer/tenantOrder'
import { getEffectiveTenants, getRelatedStats } from '@/api/gamer/tenantOrder'
import { formatYuan } from '@/utils/formatter'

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
  { title: '关联订单实付规模', value: formatYuan(data.value.actualAmount || 0), unit: '元' },
  { title: '本站打手结算净额', value: formatYuan(data.value.netFighterAmount || 0), unit: '元' },
  { title: '本站平台利润', value: '0.00', unit: '元' },
  { title: '退款待追回', value: formatYuan(data.value.pendingRecoveryAmount || 0), unit: '元' },
])
</script>

<template>
  <ContentWrap>
    <el-form inline>
      <el-form-item label="来源租户">
        <el-select v-model="sourceId" clearable placeholder="全部来源" class="!w-[190px]">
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
    <el-row v-else v-loading="loading" :gutter="12">
      <el-col v-for="card in cards" :key="card.title" :xs="24" :sm="12" :lg="8">
        <el-card shadow="never" class="related-card">
          <div class="text-sm text-[var(--el-text-color-regular)]">
            {{ card.title }}
          </div>
          <div class="related-value" :title="`${card.value} ${card.unit}`">
            {{ card.value }} <span class="text-sm">{{ card.unit }}</span>
          </div>
        </el-card>
      </el-col>
    </el-row>
    <p v-if="!failed" class="my-0 text-sm text-[var(--el-text-color-secondary)]">
      双方清算净额为 ¥ {{ formatYuan(data.bilateralPayableAmount) }}，按应结算金额减去退款冲正计算，实际划款以流水为准。未结算订单的打手结算金额为 0。解除关联后仍保留历史订单。
    </p>
  </ContentWrap>
</template>

<style scoped>
.related-card {
  margin-bottom: 12px;
  container-type: inline-size;
  --el-card-padding: 16px;
}
.related-value {
  margin-top: 6px;
  overflow: hidden;
  font-size: clamp(17px, 9cqi, 26px);
  font-weight: 600;
  line-height: 32px;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-variant-numeric: tabular-nums;
}
</style>
