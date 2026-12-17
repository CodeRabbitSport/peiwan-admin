<script setup lang="ts">
import type { OrderAction, OrderRecord, OrderType, TagType } from './orderTypes'

import { isPhone } from '@/utils/device'

import OrderActions from './OrderActions.vue'
import { orderLevelNames, orderLevelsKey, orderProductImage } from './orderLevels'
import { orderDuration, orderGameCard, orderMoney, orderPrizes, orderStatus, orderTime, payChannel, payStatuses, refundStatus } from './orderTypes'

const props = defineProps<{ type: OrderType, rows: OrderRecord[], loading: boolean, total: number }>()
const emit = defineEmits<{
  detail: [row: OrderRecord]
  action: [action: OrderAction, row: OrderRecord]
  user: [id: number]
  selection: [rows: OrderRecord[]]
}>()
const providedLevels = inject(orderLevelsKey)
const levels = computed(() => providedLevels?.value || [])
const timeFields = computed(() => [
  { key: 'createTime', label: '创建时间' },
  { key: 'payTime', label: '付款时间' },
  { key: 'acceptTime', label: '接单时间' },
  ...(props.type === 'companion'
    ? [
        { key: 'startTime', label: '开始时间' },
        { key: 'startTimeForCustomer', label: '用户确认开始' },
      ]
    : []),
  { key: 'completeTime', label: props.type === 'companion' ? '陪玩结单' : '打手结单' },
  { key: 'confirmTime', label: '用户结单' },
  { key: 'cancelTime', label: '取消时间' },
  { key: 'refundApplyTime', label: '退款申请' },
  { key: 'refundAuditTime', label: '退款处理' },
  { key: 'refundTime', label: '退款完成' },
])
const orderTagTypes: TagType[] = ['primary', 'primary', 'success', 'info', 'warning', 'danger']

interface TableStatusTag {
  label: string
  text: string
  type: TagType
}

function timeValue(row: OrderRecord, key: string) {
  if (key === 'acceptTime') return row.acceptConfirmTime || row.acceptTime || row.acceptorList?.[0]?.confirmTime
  return row[key]
}

function statusTags(row: OrderRecord): TableStatusTag[] {
  const status = Number(row.orderStatus)
  const pay = Number(row.payStatus)
  const acceptor = Number(row.acceptorStatus)
  const refund = refundStatus(row)
  const completed = status === 2 || !!row.confirmTime
  const awaitingConfirmation = !completed && !!row.completeTime
  const state = orderStatus(row)
  const tags: TableStatusTag[] = [
    { label: '订单状态', text: state.text, type: state.text === '待接单' ? 'warning' : orderTagTypes[status] || 'info' },
    { label: '付款状态', text: payStatuses.find(item => item.value === pay)?.label || '未知状态', type: pay === 1 ? 'success' : pay === 2 ? 'danger' : pay === 0 ? 'primary' : 'info' },
    { label: '退款状态', text: refund.text === '暂无退款' ? '未退款' : refund.text, type: refund.text === '已退款' || refund.text === '审核拒绝' ? 'danger' : refund.text === '暂无退款' ? 'success' : refund.type },
    { label: '接单状态', text: acceptor === 1 ? '已接单' : acceptor === 0 ? '待接单' : '未知状态', type: acceptor === 1 ? 'success' : acceptor === 0 ? 'warning' : 'info' },
    { label: '结单状态', text: completed ? '已结单' : awaitingConfirmation ? '待确认' : '未完成', type: completed ? 'success' : awaitingConfirmation ? 'warning' : 'danger' },
  ]
  return tags
}
</script>

<template>
  <ContentWrap class="orders-table-wrap">
    <div class="table-caption">
      <span>{{ type === 'fighter' ? '打手订单' : '陪玩订单' }} <small>共 {{ total }} 条</small></span>
      <slot name="toolbar" />
    </div>
    <el-table v-loading="loading" :data="rows" row-key="id" class="orders-table" @selection-change="emit('selection', $event)">
      <el-table-column v-if="type === 'fighter'" type="selection" width="45" :selectable="(row: OrderRecord) => row.canManageOrder !== false" />
      <el-table-column label="ID" width="64" align="center">
        <template #default="{ row }">
          {{ row.id }}
        </template>
      </el-table-column>
      <el-table-column label="订单信息" min-width="200">
        <template #default="{ row }">
          <div class="order-identity">
            <span class="field-label">系统订单号</span>
            <el-button link type="primary" class="order-number" @click="emit('detail', row)">
              {{ row.orderNo || `订单 #${row.id}` }}
            </el-button>
            <span class="field-label">支付订单 ID</span>
            <span class="identifier">{{ row.payOrderId || '—' }}</span>
            <dl class="cell-facts order-amounts">
              <div><dt>订单金额</dt><dd>{{ orderMoney(row.totalAmount) }}</dd></div>
              <div><dt>实付金额</dt><dd><strong>{{ orderMoney(row.actualAmount) }}</strong></dd></div>
              <div>
                <dt>到手金额</dt><dd>{{ orderMoney(row.acceptorAmount) }}</dd>
              </div>
              <div v-if="type === 'fighter'">
                <dt>炸单金额</dt><dd><strong>{{ orderMoney(row.compensationAmount ?? 0) }}</strong></dd>
              </div>
              <div>
                <dt>支付方式</dt><dd>
                  <el-tag :type="payChannel(row).type" effect="light" size="small" class="order-status-tag">
                    {{ payChannel(row).text }}
                  </el-tag>
                </dd>
              </div>
            </dl>
            <div class="identity-tags">
              <el-tag v-if="row.isRepeated" size="small" type="info" effect="light" class="order-status-tag">
                复购
              </el-tag>
              <el-tag v-if="row.relatedOrder" size="small" type="info" effect="light" class="order-status-tag">
                {{ row.orderTenantName || '关联来源' }} · 只读
              </el-tag>
            </div>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="商品信息" min-width="190">
        <template #default="{ row }">
          <div class="product-summary">
            <el-image v-if="orderProductImage(row, levels)" :src="orderProductImage(row, levels)" :preview-src-list="[orderProductImage(row, levels)]" fit="cover" preview-teleported class="order-product-image" :alt="row.productName || '服务商品图片'" />
            <div v-else class="order-product-image image-placeholder">
              <Icon icon="ep:picture" :size="24" />
            </div>
            <div>
              <strong class="service-title">{{ row.productName || (type === 'companion' ? '陪玩服务' : '打手服务') }}</strong>
              <div v-if="row.categoryName" class="cell-secondary">
                {{ row.categoryName }}
              </div>
              <div v-if="type === 'companion' && row.userPickLevel" class="cell-secondary">
                {{ orderLevelNames(row.userPickLevel, row, levels) }}
              </div>
            </div>
          </div>
          <div v-if="orderPrizes(row.jackpotPrizeList).length" class="order-prizes" role="group" aria-label="抽奖结果">
            <span class="prize-caption">抽奖结果</span>
            <div v-for="(prize, index) in orderPrizes(row.jackpotPrizeList)" :key="index" class="order-prize-item">
              <el-image v-if="prize.prizeCover" :src="prize.prizeCover" :alt="prize.prizeTitle || '奖品图片'" :preview-src-list="[prize.prizeCover]" fit="cover" preview-teleported class="prize-image" />
              <span v-else class="prize-placeholder"><Icon icon="ep:present" /></span>
              <span>{{ prize.prizeTitle || '未填写奖品名称' }}</span>
            </div>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="订单时间" min-width="250">
        <template #default="{ row }">
          <div class="order-times">
            <template v-for="field in timeFields" :key="field.key">
              <div v-if="field.key !== 'startTimeForCustomer' || row[field.key]">
                <span>{{ field.label }}：</span><time>{{ orderTime(timeValue(row, field.key)) }}</time>
              </div>
            </template>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="订单状态" min-width="174">
        <template #default="{ row }">
          <div v-for="tag in statusTags(row)" :key="tag.label" class="status-item">
            <span>{{ tag.label }}：</span><el-tag :type="tag.type" effect="light" size="small" class="order-status-tag">
              {{ tag.text }}
            </el-tag>
          </div>
          <div v-if="row.refundApplyReason" class="order-note refund-reason" role="note" aria-label="退款申请内容">
            <span class="field-label">退款申请内容</span><p>{{ row.refundApplyReason }}</p>
          </div>
          <div v-if="row.completeRejectReason" class="order-note refund-reason" role="note" aria-label="结单驳回原因">
            <span class="field-label">结单驳回原因</span><p>{{ row.completeRejectReason }}</p>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="下单用户信息" min-width="118" align="center">
        <template #default="{ row }">
          <div class="buyer-identity">
            <button type="button" class="avatar-button" :disabled="!!row.relatedOrder || !row.userId" :aria-label="`查看下单用户 ${row.nickname || row.userId} 的资料`" @click="emit('user', row.userId)">
              <el-avatar :src="row.avatar" :size="40">
                <Icon icon="ep:user" />
              </el-avatar>
            </button>
            <el-button link type="primary" class="person-name" :disabled="!!row.relatedOrder || !row.userId" @click="emit('user', row.userId)">
              {{ row.nickname || `用户 ${row.userId ?? '—'}` }}
            </el-button>
            <span class="cell-secondary">ID {{ row.userId ?? '—' }}</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="下单表单信息" min-width="195">
        <template #default="{ row }">
          <dl class="cell-facts form-facts">
            <div><dt>游戏区服</dt><dd>{{ row.gameRegion || '—' }}</dd></div>
            <div v-if="type === 'companion'">
              <dt>购买时长</dt><dd>{{ orderDuration(row.productDuration) }}</dd>
            </div>
            <div v-else>
              <dt>下单数量</dt><dd>{{ row.productCount ?? '—' }} 件</dd>
            </div>
            <div v-if="type === 'companion' && row.userPickLevel">
              <dt>所选等级</dt><dd>{{ orderLevelNames(row.userPickLevel, row, levels) }}</dd>
            </div>
            <div v-for="item in orderGameCard(row.gameCard)" :key="item.key" class="game-card-field">
              <dt>{{ item.key }}</dt><dd>{{ item.value }}</dd>
            </div>
          </dl>
          <div class="order-note" role="note" aria-label="下单备注">
            <span class="field-label">下单备注</span><p>{{ row.orderRemark || '无' }}</p>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="接单用户信息" min-width="145" align="center">
        <template #default="{ row }">
          <div v-if="row.acceptorList?.length" class="acceptor-list">
            <div v-for="acceptor in row.acceptorList" :key="acceptor.id" class="acceptor-person">
              <button type="button" class="avatar-button" :disabled="!!row.relatedOrder || !acceptor.acceptorId" :aria-label="`查看接单人 ${acceptor.nickname || acceptor.acceptorId} 的资料`" @click="emit('user', acceptor.acceptorId!)">
                <el-avatar :src="acceptor.avatar" :size="40">
                  <Icon icon="ep:headset" />
                </el-avatar>
              </button>
              <el-button link type="primary" class="person-name" :disabled="!!row.relatedOrder || !acceptor.acceptorId" @click="emit('user', acceptor.acceptorId!)">
                {{ acceptor.nickname || `用户 ${acceptor.acceptorId}` }}
              </el-button>
              <span class="cell-secondary">ID {{ acceptor.acceptorId }}</span>
              <span v-if="acceptor.acceptorTenantName" class="cell-secondary">{{ acceptor.acceptorTenantName }}</span>
            </div>
          </div>
          <span v-else class="cell-secondary">暂无接单用户信息</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="120" :fixed="isPhone() ? false : 'right'" align="center">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="primary" @click="emit('detail', row)">
              详情
            </el-button>
            <OrderActions :type="type" :row="row" @action="(action, order) => emit('action', action, order)" />
          </div>
        </template>
      </el-table-column>
      <template #empty>
        <el-empty description="没有匹配的订单，可调整筛选条件后重试" :image-size="70" />
      </template>
    </el-table>
    <slot name="pagination" />
  </ContentWrap>
</template>

<style scoped>
.table-caption {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 35px;
  margin-bottom: 12px;
  font-size: 14px;
}
.table-caption small {
  margin-left: 10px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
.orders-table :deep(.el-table__cell) {
  padding: 16px 0;
}
.orders-table :deep(th.el-table__cell) {
  padding: 12px 0;
  background: var(--el-fill-color-lighter);
  font-size: 12px;
  font-weight: 600;
}
.orders-table :deep(.cell) {
  line-height: 23px;
}
.order-identity {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
}
.field-label,
.cell-secondary {
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 21px;
}
.identifier {
  font-size: 12px;
  overflow-wrap: anywhere;
}
.order-number {
  height: auto;
  max-width: 100%;
  padding: 0;
  margin: 0 0 5px;
  font-size: 12px;
  line-height: 22px;
  text-align: left;
  white-space: normal;
}
.order-number :deep(span) {
  overflow-wrap: anywhere;
}
.cell-facts {
  margin: 0;
  font-size: 12px;
  line-height: 24px;
}
.cell-facts > div {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  column-gap: 4px;
}
.cell-facts dt {
  color: var(--el-text-color-secondary);
  flex-shrink: 0;
}
.cell-facts dt::after {
  content: '：';
}
.cell-facts dd {
  margin: 0;
  min-width: 0;
  overflow-wrap: anywhere;
}
.order-amounts {
  margin-top: 5px;
}
.identity-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 5px;
}
.product-summary {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.product-summary > div {
  min-width: 0;
}
.order-product-image {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 54px;
  height: 54px;
  border-radius: 4px;
  flex-shrink: 0;
}
.image-placeholder {
  color: var(--el-text-color-secondary);
  background: var(--el-fill-color-light);
}
.service-title {
  display: block;
  font-size: 13px;
  line-height: 22px;
  font-weight: 500;
  overflow-wrap: anywhere;
}
.order-prizes {
  margin-top: 10px;
  padding-top: 7px;
  border-top: 1px solid var(--el-border-color-lighter);
  font-size: 12px;
}
.prize-caption {
  display: block;
  margin-bottom: 5px;
  color: var(--el-text-color-secondary);
}
.order-prize-item {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 4px 0;
  overflow-wrap: anywhere;
}
.prize-image,
.prize-placeholder {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 4px;
  flex-shrink: 0;
}
.prize-placeholder {
  color: var(--el-text-color-secondary);
  background: var(--el-fill-color-light);
}
.order-times {
  font-size: 12px;
  line-height: 25px;
  font-variant-numeric: tabular-nums;
}
.order-times span {
  color: var(--el-text-color-secondary);
}
.order-times time {
  white-space: nowrap;
}
.status-item {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 3px;
  margin: 4px 0;
  font-size: 12px;
}
.status-item > span:not(.el-tag) {
  color: var(--el-text-color-secondary);
  flex-shrink: 0;
}
.orders-table :deep(.order-status-tag.el-tag) {
  --el-tag-text-color: #0958d9;
  --el-tag-bg-color: #e6f4ff;
  --el-tag-border-color: #91caff;
  border-radius: 4px;
  min-height: 23px;
  height: auto;
  padding: 2px 7px;
  line-height: 17px;
  font-size: 12px;
}
.orders-table :deep(.order-status-tag.el-tag.el-tag--success) {
  --el-tag-text-color: #389e0e;
  --el-tag-bg-color: #f6ffec;
  --el-tag-border-color: #b8ea8f;
}
.orders-table :deep(.order-status-tag.el-tag.el-tag--warning) {
  --el-tag-text-color: #d36b08;
  --el-tag-bg-color: #fff7e6;
  --el-tag-border-color: #ffd591;
}
.orders-table :deep(.order-status-tag.el-tag.el-tag--danger) {
  --el-tag-text-color: #cf1421;
  --el-tag-bg-color: #fff0f0;
  --el-tag-border-color: #ffa39e;
}
.orders-table :deep(.order-status-tag.el-tag.el-tag--info) {
  --el-tag-text-color: #595959;
  --el-tag-bg-color: #fafafa;
  --el-tag-border-color: #d9d9d9;
}
.buyer-identity,
.acceptor-person {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.avatar-button {
  display: inline-flex;
  border: 0;
  padding: 0;
  background: transparent;
  cursor: pointer;
}
.avatar-button:disabled {
  cursor: default;
}
.avatar-button:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: 3px;
  border-radius: 50%;
}
.person-name {
  max-width: 100%;
  height: auto;
  margin: 0;
  padding: 1px 0;
  font-size: 12px;
  line-height: 21px;
  white-space: normal;
  overflow-wrap: anywhere;
}
.person-name :deep(span) {
  overflow-wrap: anywhere;
}
.acceptor-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.order-note {
  margin-top: 9px;
  font-size: 12px;
}
.order-note p {
  margin: 3px 0 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 22px;
}
.refund-reason {
  margin-top: 10px;
  padding-top: 7px;
  border-top: 1px solid var(--el-border-color-lighter);
}
.row-actions {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
}
</style>
