<script setup lang="ts">
import type { SettlementRecord } from '@/api/gamer/tenantOrder'
import { getSettlements, recoverSettlement } from '@/api/gamer/tenantOrder'
import { fenToYuan } from '@/utils'
import { getTenantId } from '@/utils/auth'
import { dateFormatter } from '@/utils/formatTime'

defineOptions({ name: 'TenantOrderSettlement' })
const message = useMessage()
const loading = shallowRef(false)
const list = ref<SettlementRecord[]>([])
const total = shallowRef(0)
const query = reactive({ pageNo: 1, pageSize: 10, orderNo: '', eventType: '', pendingOnly: false })
const homeTenantId = Number(getTenantId())
let version = 0
async function load() {
  const id = ++version
  loading.value = true
  try {
    const data = await getSettlements(query)
    if (id !== version) return
    list.value = data.list
    total.value = data.total
  }
  finally { if (id === version) loading.value = false }
}
function search() {
  query.pageNo = 1
  load()
}
async function recover(row: SettlementRecord) {
  await message.confirm('从本站打手原钱包可用余额及原保证金份额中追回，不足部分继续保留待追回。确认执行？')
  await recoverSettlement(row.id)
  message.success('已处理，剩余待追回金额以刷新后记录为准')
  await load()
}
onMounted(load)
</script>

<template>
  <ContentWrap title="关联订单结算对账">
    <el-alert title="结算记录用于双方财务清算，不代表已跨商户划款。收入归实际打手，订单平台利润归来源站；仅打手本站可执行追回。" type="info" :closable="false" class="mb-4" />
    <el-form inline>
      <el-form-item label="订单号">
        <el-input v-model="query.orderNo" clearable @keyup.enter="search" />
      </el-form-item>
      <el-form-item label="类型">
        <el-select v-model="query.eventType" clearable class="w-32">
          <el-option label="结算" value="SETTLE" /><el-option label="退款冲正" value="REFUND" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-checkbox v-model="query.pendingOnly">
          仅待追回
        </el-checkbox>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="search">
          查询
        </el-button>
      </el-form-item>
    </el-form>
    <el-table v-loading="loading" :data="list">
      <el-table-column prop="orderNo" label="订单号" min-width="190" />
      <el-table-column prop="orderTenantName" label="来源租户" min-width="120" />
      <el-table-column prop="acceptorTenantName" label="打手所属租户" min-width="130" />
      <el-table-column label="打手" min-width="140">
        <template #default="{ row }">
          {{ row.acceptorName }}（{{ row.acceptorId }}）
        </template>
      </el-table-column>
      <el-table-column label="类型" width="100">
        <template #default="{ row }">
          {{ row.eventType === 'SETTLE' ? '结算' : '退款冲正' }}
        </template>
      </el-table-column>
      <el-table-column label="金额" width="100">
        <template #default="{ row }">
          ¥{{ fenToYuan(row.amount) }}
        </template>
      </el-table-column>
      <el-table-column label="余额 / 保证金" min-width="160">
        <template #default="{ row }">
          {{ fenToYuan(row.walletBalanceAmount) }} / {{ fenToYuan(row.depositAmount) }}
        </template>
      </el-table-column>
      <el-table-column label="已追回" width="100">
        <template #default="{ row }">
          {{ fenToYuan(row.recoveredBalanceAmount + row.recoveredDepositAmount) }}
        </template>
      </el-table-column>
      <el-table-column label="待追回" width="100">
        <template #default="{ row }">
          <span :class="{ 'text-red-500': row.pendingRecoveryAmount > 0 }">{{ fenToYuan(row.pendingRecoveryAmount) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="createTime" label="记录时间" :formatter="dateFormatter" width="170" />
      <el-table-column label="操作" width="100">
        <template #default="{ row }">
          <el-button v-if="row.acceptorTenantId === homeTenantId && row.pendingRecoveryAmount > 0" v-hasPermi="['gamer:tenant-order-settlement:recover']" link type="primary" @click="recover(row)">
            执行追回
          </el-button>
        </template>
      </el-table-column>
    </el-table>
    <Pagination v-model:page="query.pageNo" v-model:limit="query.pageSize" :total="total" @pagination="load" />
  </ContentWrap>
</template>
