<script setup lang="ts">
import type { OrderRecord, OrderType } from './orderTypes'

import type { OrderOpHistory } from '@/api/gamer/orderophistory'
import { OrderOpHistoryApi } from '@/api/gamer/orderophistory'
import type { ServiceOrderAcceptor } from '@/api/gamer/serviceorderacceptor'
import { ServiceOrderAcceptorApi } from '@/api/gamer/serviceorderacceptor'
import type { UserCouponUsage } from '@/api/gamer/usercouponusage'
import { UserCouponUsageApi } from '@/api/gamer/usercouponusage'
import { hasPermission } from '@/directives/permission/hasPermi'

import { orderMoney, orderPrizes, orderTime } from './orderTypes'

const props = defineProps<{
  type: OrderType
  row: OrderRecord
  view: 'acceptance' | 'logs' | 'lottery' | 'discounts'
}>()
const emit = defineEmits<{ closed: [] }>()
// 固定打开时的订单，列表轮询不能把弹窗里的记录切到另一笔订单。
const order = { ...props.row }
const visible = shallowRef(true)
const loading = shallowRef(false)
const failed = shallowRef(false)
const pageNo = shallowRef(1)
const pageSize = shallowRef(10)
const total = shallowRef(0)
const logs = ref<OrderOpHistory[]>([])
const acceptances = ref<ServiceOrderAcceptor[]>([])
const discounts = ref<UserCouponUsage[]>([])
const prizes = orderPrizes(order.jackpotPrizeList)
const title = {
  acceptance: '订单接单日志列表',
  logs: '订单操作日志列表',
  lottery: '商品抽奖列表',
  discounts: '优惠抵扣记录列表',
}[props.view]
const acceptanceStatuses: Record<number, string> = { 1: '抢单中', 2: '已接单', 3: '已取消' }
let requestSequence = 0
async function load() {
  const permission = {
    acceptance: 'gamer:service-order-acceptor:query',
    logs: 'gamer:order-op-history:query',
    discounts: 'gamer:user-coupon-usage:query',
  }
  if (order.canManageOrder === false || props.view === 'lottery') return
  if (!hasPermission([permission[props.view]])) return
  if (props.view === 'acceptance' && props.type !== 'fighter') return
  // 两类订单的 ID 可能相同，缺少用户优惠券 ID 时不能按业务 ID 泛查抵扣记录。
  if (props.view === 'discounts' && !(Number(order.userCouponId) > 0)) return
  const sequence = ++requestSequence
  loading.value = true
  failed.value = false
  try {
    if (props.view === 'logs') {
      const data = await OrderOpHistoryApi.getOrderOpHistoryList({ orderId: order.id, orderType: props.type === 'companion' ? 1 : 2 })
      if (sequence !== requestSequence) return
      logs.value = (Array.isArray(data) ? data : data?.list || []).filter((item: OrderOpHistory) =>
        item.orderId === order.id && item.orderType === (props.type === 'companion' ? 1 : 2),
      )
    }
    else if (props.view === 'acceptance') {
      const data = await ServiceOrderAcceptorApi.getServiceOrderAcceptorPage({ orderId: order.id, pageNo: pageNo.value, pageSize: pageSize.value })
      if (sequence !== requestSequence) return
      acceptances.value = (data.list || []).filter((item: ServiceOrderAcceptor) => item.orderId === order.id)
      total.value = data.total || 0
    }
    else {
      const data = await UserCouponUsageApi.getUserCouponUsagePage({ bizId: order.id, userCouponId: order.userCouponId, pageNo: pageNo.value, pageSize: pageSize.value })
      if (sequence !== requestSequence) return
      discounts.value = (data.list || []).filter((item: UserCouponUsage) => item.bizId === order.id && item.userCouponId === order.userCouponId)
      total.value = data.total || 0
    }
  }
  catch {
    if (sequence === requestSequence) failed.value = true
  }
  finally {
    if (sequence === requestSequence) loading.value = false
  }
}
function stopLoading() {
  requestSequence++
}
onMounted(load)
onBeforeUnmount(stopLoading)
onDeactivated(() => {
  stopLoading()
  visible.value = false
})
</script>

<template>
  <el-dialog v-model="visible" :title="title" width="min(980px, calc(100vw - 32px))" append-to-body destroy-on-close @close="stopLoading" @closed="emit('closed')">
    <p class="record-order">
      {{ type === 'fighter' ? '打手订单' : '陪玩订单' }} · {{ order.orderNo || `#${order.id}` }}
    </p>
    <el-result v-if="failed" icon="warning" title="记录加载失败">
      <template #extra>
        <el-button @click="load">
          重新加载
        </el-button>
      </template>
    </el-result>
    <template v-else>
      <el-table v-if="view === 'logs'" v-loading="loading" :data="logs" max-height="480" empty-text="暂无订单操作日志">
        <el-table-column label="操作时间" min-width="180">
          <template #default="{ row: item }">
            {{ orderTime(item.operateTime) }}
          </template>
        </el-table-column>
        <el-table-column label="操作人" min-width="120">
          <template #default="{ row: item }">
            {{ item.operatorName || `ID ${item.operatorId}` }}
          </template>
        </el-table-column>
        <el-table-column label="操作内容" min-width="280" prop="operateContent" />
      </el-table>
      <el-table v-else-if="view === 'acceptance'" v-loading="loading" :data="acceptances" max-height="480" empty-text="暂无订单接单日志">
        <el-table-column label="接单人 ID" width="110" prop="acceptorId" />
        <el-table-column label="目标用户信息" min-width="230">
          <template #default="{ row: item }">
            <div class="acceptor-user">
              <el-avatar :src="item.avatar" :size="44">
                {{ (item.nickname || '?').slice(0, 1) }}
              </el-avatar>
              <div class="acceptor-user__details">
                <div><span class="acceptor-user__label">名称</span>{{ item.nickname || '—' }}</div>
                <div><span class="acceptor-user__label">手机号</span>{{ item.mobile || '—' }}</div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="接单状态" min-width="110">
          <template #default="{ row: item }">
            {{ acceptanceStatuses[item.acceptorStatus] || '未知状态' }}
          </template>
        </el-table-column>
        <el-table-column label="抢单时间" min-width="180">
          <template #default="{ row: item }">
            {{ orderTime(item.grabTime) }}
          </template>
        </el-table-column>
        <el-table-column label="确认接单时间" min-width="180">
          <template #default="{ row: item }">
            {{ orderTime(item.confirmTime) }}
          </template>
        </el-table-column>
        <el-table-column label="取消接单时间" min-width="180">
          <template #default="{ row: item }">
            {{ orderTime(item.cancelTime) }}
          </template>
        </el-table-column>
        <el-table-column label="取消原因" min-width="160" prop="cancelReason" />
        <el-table-column label="备注" min-width="160" prop="remark" />
      </el-table>
      <el-table v-else-if="view === 'lottery'" :data="prizes" max-height="480" empty-text="本单暂无抽奖结果">
        <el-table-column label="奖品图片" width="100">
          <template #default="{ row: item }">
            <el-image v-if="item.prizeCover" :src="item.prizeCover" :preview-src-list="[item.prizeCover]" preview-teleported fit="cover" class="prize-picture" /><span v-else>—</span>
          </template>
        </el-table-column>
        <el-table-column label="奖品名称" min-width="220">
          <template #default="{ row: item }">
            {{ item.prizeTitle || '未命名奖品' }}
          </template>
        </el-table-column>
      </el-table>
      <template v-else>
        <div class="discount-summary">
          <span>活动优惠 <strong>{{ orderMoney(order.discountAmount) }}</strong></span><span>优惠券抵扣 <strong>{{ orderMoney(order.couponAmount) }}</strong></span>
        </div>
        <el-table v-loading="loading" :data="discounts" max-height="480" empty-text="本单暂无可查看的优惠券使用记录">
          <el-table-column label="优惠券" min-width="180" prop="couponName" />
          <el-table-column label="抵扣金额" min-width="120">
            <template #default="{ row: item }">
              {{ orderMoney(item.discountAmount) }}
            </template>
          </el-table-column>
          <el-table-column label="使用时间" min-width="180">
            <template #default="{ row: item }">
              {{ orderTime(item.usedAt) }}
            </template>
          </el-table-column>
          <el-table-column label="用户券 ID" min-width="110" prop="userCouponId" />
        </el-table>
      </template>
      <Pagination v-if="['acceptance', 'discounts'].includes(view) && total > 0" v-model:page="pageNo" v-model:limit="pageSize" :total="total" @pagination="load" />
    </template>
    <template #footer>
      <el-button @click="visible = false">
        关闭
      </el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.record-order {
  margin: 0 0 18px;
  color: var(--el-text-color-secondary);
}
.prize-picture {
  width: 52px;
  height: 52px;
  border-radius: 4px;
}
.acceptor-user {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 0;
}
.acceptor-user :deep(.el-avatar) {
  flex-shrink: 0;
}
.acceptor-user__details {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 4px;
  overflow-wrap: anywhere;
}
.acceptor-user__label {
  display: inline-block;
  width: 48px;
  color: var(--el-text-color-secondary);
}
.discount-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 28px;
  margin-bottom: 18px;
}
.discount-summary strong {
  margin-left: 8px;
}
</style>
