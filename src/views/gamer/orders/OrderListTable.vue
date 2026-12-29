<script setup lang="ts">
import type { OrderAction, OrderRecord, OrderType, TagType } from './orderTypes'

import { isPhone } from '@/utils/device'

import OrderActions from './OrderActions.vue'
import { orderLevelNames, orderLevelsKey, orderProductImage } from './orderLevels'
import {
  orderDuration,
  orderGameCard,
  orderMoney,
  orderPrizes,
  orderStatus,
  orderTime,
  payChannel,
  payStatuses,
  refundStatus,
} from './orderTypes'

const props = defineProps<{
  type: OrderType
  rows: OrderRecord[]
  loading: boolean
  total: number
}>()
const emit = defineEmits<{
  detail: [row: OrderRecord]
  action: [action: OrderAction, row: OrderRecord]
  user: [id: number]
  selection: [rows: OrderRecord[]]
}>()

const viewMode = shallowRef<'table' | 'card'>('table')
const providedLevels = inject(orderLevelsKey, undefined)
const levels = computed(() => providedLevels?.value || [])

const coreTimeKeys = new Set(['createTime', 'payTime', 'acceptTime', 'completeTime', 'confirmTime'])

const timeFields = computed(() => [
  { key: 'createTime', label: '创建时间' },
  { key: 'payTime', label: '付款时间' },
  { key: 'acceptTime', label: '接单时间' },
  ...(props.type === 'companion'
    ? [
        { key: 'startTime', label: '开始时间' },
        { key: 'startTimeForCustomer', label: '确认开始' },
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
  if (key === 'acceptTime') {
    return row.acceptConfirmTime || row.acceptTime || row.acceptorList?.[0]?.confirmTime
  }
  return row[key]
}

function visibleTimeFields(row: OrderRecord) {
  return timeFields.value.filter(field => coreTimeKeys.has(field.key) || Boolean(timeValue(row, field.key)))
}

function statusTags(row: OrderRecord): TableStatusTag[] {
  const status = Number(row.orderStatus)
  const pay = Number(row.payStatus)
  const acceptor = Number(row.acceptorStatus)
  const refund = refundStatus(row)
  const completed = status === 2 || !!row.confirmTime
  const awaitingConfirmation = !completed && !!row.completeTime
  const state = orderStatus(row)
  return [
    {
      label: '订单状态',
      text: state.text,
      type: state.text === '待接单' ? 'warning' : orderTagTypes[status] || 'info',
    },
    {
      label: '付款状态',
      text: payStatuses.find(item => item.value === pay)?.label || '未知状态',
      type: pay === 1 ? 'success' : pay === 2 ? 'danger' : pay === 0 ? 'primary' : 'info',
    },
    {
      label: '退款状态',
      text: refund.text === '暂无退款' ? '未退款' : refund.text,
      type:
        refund.text === '已退款' || refund.text === '审核拒绝'
          ? 'danger'
          : refund.text === '暂无退款'
            ? 'success'
            : refund.type,
    },
    {
      label: '接单状态',
      text: acceptor === 1 ? '已接单' : acceptor === 0 ? '待接单' : '未知状态',
      type: acceptor === 1 ? 'success' : acceptor === 0 ? 'warning' : 'info',
    },
    {
      label: '结单状态',
      text: completed ? '已结单' : awaitingConfirmation ? '待确认' : '未完成',
      type: completed ? 'success' : awaitingConfirmation ? 'warning' : 'danger',
    },
  ]
}
</script>

<template>
  <ContentWrap class="orders-table-wrap">
    <div class="table-caption">
      <div class="caption-left">
        <span class="caption-title">{{ type === 'fighter' ? '打手订单' : '陪玩订单' }}</span>
        <el-tag size="small" type="info" effect="plain" round>
          共 {{ total }} 条
        </el-tag>
      </div>
      <div class="caption-right">
        <slot name="toolbar" />
        <el-radio-group
          v-model="viewMode"
          class="view-mode-switch"
          size="small"
          aria-label="订单视图切换"
        >
          <el-radio-button value="table">
            <span class="view-mode-option">
              <Icon icon="ep:grid" />
              <span>表格视图</span>
            </span>
          </el-radio-button>
          <el-radio-button value="card">
            <span class="view-mode-option">
              <Icon icon="ep:postcard" />
              <span>工单卡片</span>
            </span>
          </el-radio-button>
        </el-radio-group>
      </div>
    </div>

    <!-- 宽松 9 列核单表格视图 -->
    <el-table
      v-if="viewMode === 'table'"
      v-loading="loading"
      :data="rows"
      row-key="id"
      class="orders-table"
      @selection-change="emit('selection', $event)"
    >
      <el-table-column
        v-if="type === 'fighter'"
        type="selection"
        width="46"
        :selectable="(row: OrderRecord) => row.canManageOrder !== false"
      />
      <el-table-column label="ID" width="76" align="center">
        <template #default="{ row }">
          <span class="id-badge">#{{ row.id }}</span>
        </template>
      </el-table-column>

      <el-table-column label="订单信息" min-width="265">
        <template #default="{ row }">
          <div class="order-identity">
            <div class="order-no-row">
              <el-button link type="primary" class="order-number" @click="emit('detail', row)">
                {{ row.orderNo || `订单 #${row.id}` }}
              </el-button>
            </div>
            <div class="pay-id-row">
              <span class="field-label">支付单：</span>
              <span class="identifier">{{ row.payOrderId || '—' }}</span>
            </div>

            <div class="amount-grid">
              <div class="amount-cell">
                <span class="amount-label">订单金额</span>
                <span class="amount-val">{{ orderMoney(row.totalAmount) }}</span>
              </div>
              <div class="amount-cell">
                <span class="amount-label">实付金额</span>
                <strong class="amount-val is-primary">{{ orderMoney(row.actualAmount) }}</strong>
              </div>
              <div class="amount-cell">
                <span class="amount-label">到手金额</span>
                <span class="amount-val">{{ orderMoney(row.acceptorAmount) }}</span>
              </div>
              <div v-if="type === 'fighter'" class="amount-cell">
                <span class="amount-label">炸单补偿</span>
                <strong class="amount-val">{{ orderMoney(row.compensationAmount ?? 0) }}</strong>
              </div>
            </div>

            <div class="identity-tags">
              <el-tag
                :type="payChannel(row).type"
                effect="light"
                size="small"
                class="order-status-tag"
              >
                {{ payChannel(row).text }}
              </el-tag>
              <el-tag
                v-if="row.isRepeated"
                size="small"
                type="primary"
                effect="plain"
                class="order-status-tag"
              >
                复购老客
              </el-tag>
              <el-tag
                v-if="row.relatedOrder"
                size="small"
                type="info"
                effect="light"
                class="order-status-tag"
              >
                {{ row.orderTenantName || '关联来源' }} · 只读
              </el-tag>
            </div>
          </div>
        </template>
      </el-table-column>

      <el-table-column label="商品信息" min-width="225">
        <template #default="{ row }">
          <div class="product-summary">
            <el-image
              v-if="orderProductImage(row, levels)"
              :src="orderProductImage(row, levels)"
              :preview-src-list="[orderProductImage(row, levels)]"
              fit="cover"
              preview-teleported
              class="order-product-image"
              :alt="row.productName || '服务商品图片'"
            />
            <div v-else class="order-product-image image-placeholder">
              <Icon icon="ep:picture" :size="22" />
            </div>
            <div class="product-meta">
              <strong class="service-title">{{
                row.productName || (type === 'companion' ? '陪玩服务' : '打手服务')
              }}</strong>
              <div v-if="row.categoryName" class="cell-secondary mt-1">
                <el-tag size="small" type="info" effect="plain">
                  {{ row.categoryName }}
                </el-tag>
              </div>
              <div v-if="type === 'companion' && row.userPickLevel" class="cell-secondary mt-1">
                {{ orderLevelNames(row.userPickLevel, row, levels) }}
              </div>
            </div>
          </div>

          <div
            v-if="orderPrizes(row.jackpotPrizeList).length"
            class="order-prizes"
            role="group"
            aria-label="抽奖结果"
          >
            <span class="prize-caption">抽奖结果</span>
            <div
              v-for="(prize, index) in orderPrizes(row.jackpotPrizeList)"
              :key="index"
              class="order-prize-item"
            >
              <el-image
                v-if="prize.prizeCover"
                :src="prize.prizeCover"
                :alt="prize.prizeTitle || '奖品图片'"
                :preview-src-list="[prize.prizeCover]"
                fit="cover"
                preview-teleported
                class="prize-image"
              />
              <span v-else class="prize-placeholder"><Icon icon="ep:present" /></span>
              <span>{{ prize.prizeTitle || '未填写奖品名称' }}</span>
            </div>
          </div>
        </template>
      </el-table-column>

      <el-table-column label="订单时间" min-width="255">
        <template #default="{ row }">
          <div class="order-times">
            <div v-for="field in visibleTimeFields(row)" :key="field.key" class="time-row">
              <span class="time-label">{{ field.label }}</span>
              <time>{{ orderTime(timeValue(row, field.key)) }}</time>
            </div>
          </div>
        </template>
      </el-table-column>

      <el-table-column label="订单状态" min-width="196">
        <template #default="{ row }">
          <div class="status-stack">
            <div v-for="tag in statusTags(row)" :key="tag.label" class="status-item">
              <span class="status-label">{{ tag.label }}</span>
              <el-tag :type="tag.type" effect="light" size="small" class="order-status-tag">
                {{ tag.text }}
              </el-tag>
            </div>
          </div>
          <div
            v-if="row.refundApplyReason"
            class="order-note refund-reason"
            role="note"
            aria-label="退款申请内容"
          >
            <span class="field-label">退款原因</span>
            <p>{{ row.refundApplyReason }}</p>
          </div>
          <div
            v-if="row.completeRejectReason"
            class="order-note refund-reason"
            role="note"
            aria-label="结单驳回原因"
          >
            <span class="field-label">驳回原因</span>
            <p>{{ row.completeRejectReason }}</p>
          </div>
        </template>
      </el-table-column>

      <el-table-column label="下单用户信息" min-width="145" align="center">
        <template #default="{ row }">
          <div class="buyer-identity">
            <button
              type="button"
              class="avatar-button"
              :disabled="!!row.relatedOrder || !row.userId"
              :aria-label="`查看下单用户 ${row.nickname || row.userId} 的资料`"
              @click="emit('user', row.userId)"
            >
              <el-avatar :src="row.avatar" :size="42">
                <Icon icon="ep:user" />
              </el-avatar>
            </button>
            <el-button
              link
              type="primary"
              class="person-name"
              :disabled="!!row.relatedOrder || !row.userId"
              @click="emit('user', row.userId)"
            >
              {{ row.nickname || `用户 ${row.userId ?? '—'}` }}
            </el-button>
            <span class="cell-secondary">UID {{ row.userId ?? '—' }}</span>
          </div>
        </template>
      </el-table-column>

      <el-table-column label="下单表单信息" min-width="220">
        <template #default="{ row }">
          <dl class="cell-facts form-facts">
            <div>
              <dt>游戏区服</dt>
              <dd>{{ row.gameRegion || '—' }}</dd>
            </div>
            <div v-if="type === 'companion'">
              <dt>购买时长</dt>
              <dd>{{ orderDuration(row.productDuration) }}</dd>
            </div>
            <div v-else>
              <dt>下单数量</dt>
              <dd>{{ row.productCount ?? '—' }} 件</dd>
            </div>
            <div v-if="type === 'companion' && row.userPickLevel">
              <dt>所选等级</dt>
              <dd>{{ orderLevelNames(row.userPickLevel, row, levels) }}</dd>
            </div>
            <div
              v-for="item in orderGameCard(row.gameCard)"
              :key="item.key"
              class="game-card-field"
            >
              <dt>{{ item.key }}</dt>
              <dd>{{ item.value }}</dd>
            </div>
          </dl>
          <div class="order-note remark-box" role="note" aria-label="下单备注">
            <span class="field-label">备注</span>
            <p>{{ row.orderRemark || '无' }}</p>
          </div>
        </template>
      </el-table-column>

      <el-table-column label="接单用户信息" min-width="165" align="center">
        <template #default="{ row }">
          <div v-if="row.acceptorList?.length" class="acceptor-list">
            <div v-for="acceptor in row.acceptorList" :key="acceptor.id" class="acceptor-person">
              <button
                type="button"
                class="avatar-button"
                :disabled="!!row.relatedOrder || !acceptor.acceptorId"
                :aria-label="`查看接单人 ${acceptor.nickname || acceptor.acceptorId} 的资料`"
                @click="emit('user', acceptor.acceptorId!)"
              >
                <el-avatar :src="acceptor.avatar" :size="42">
                  <Icon icon="ep:headset" />
                </el-avatar>
              </button>
              <el-button
                link
                type="primary"
                class="person-name"
                :disabled="!!row.relatedOrder || !acceptor.acceptorId"
                @click="emit('user', acceptor.acceptorId!)"
              >
                {{ acceptor.nickname || `用户 ${acceptor.acceptorId}` }}
              </el-button>
              <span class="cell-secondary">UID {{ acceptor.acceptorId }}</span>
              <el-tag
                v-if="acceptor.acceptorTenantName"
                size="small"
                type="info"
                effect="plain"
              >
                {{ acceptor.acceptorTenantName }}
              </el-tag>
            </div>
          </div>
          <el-tag v-else type="warning" effect="plain" size="small">
            待指派接单人
          </el-tag>
        </template>
      </el-table-column>

      <el-table-column
        label="操作"
        width="136"
        :fixed="isPhone() ? false : 'right'"
        align="center"
      >
        <template #default="{ row }">
          <div class="row-actions">
            <el-button type="primary" link @click="emit('detail', row)">
              订单详情
            </el-button>
            <OrderActions
              :type="type"
              :row="row"
              @action="(action, order) => emit('action', action, order)"
            />
          </div>
        </template>
      </el-table-column>

      <template #empty>
        <el-empty description="没有匹配的订单，可调整筛选条件后重试" :image-size="70" />
      </template>
    </el-table>

    <!-- 工单卡片墙视图（同样复用原有 OrderDetailDrawer 与 OrderActions） -->
    <div v-else v-loading="loading" class="orders-card-wall">
      <el-empty
        v-if="!rows.length"
        description="没有匹配的订单，可调整筛选条件后重试"
        :image-size="70"
      />
      <el-row v-else :gutter="14">
        <el-col
          v-for="row in rows"
          :key="row.id"
          :xs="24"
          :md="12"
          :xl="8"
          class="mb-3"
        >
          <el-card shadow="hover" class="order-dispatch-card">
            <div class="card-head">
              <div class="flex flex-wrap items-center gap-2">
                <span class="id-badge">#{{ row.id }}</span>
                <el-button link type="primary" class="order-number !m-0" @click="emit('detail', row)">
                  {{ row.orderNo || `订单 #${row.id}` }}
                </el-button>
              </div>
              <div class="flex items-center gap-1.5">
                <el-tag
                  v-if="row.isRepeated"
                  size="small"
                  type="primary"
                  effect="plain"
                >
                  复购
                </el-tag>
                <el-tag
                  :type="statusTags(row)[0].type"
                  effect="light"
                  size="small"
                >
                  {{ statusTags(row)[0].text }}
                </el-tag>
              </div>
            </div>

            <div class="card-product" @click="emit('detail', row)">
              <el-image
                v-if="orderProductImage(row, levels)"
                :src="orderProductImage(row, levels)"
                fit="cover"
                class="order-product-image"
              />
              <div v-else class="order-product-image image-placeholder">
                <Icon icon="ep:picture" :size="22" />
              </div>
              <div class="min-w-0 flex-1">
                <div class="truncate text-[14px] font-semibold">
                  {{ row.productName || (type === 'companion' ? '陪玩服务' : '打手服务') }}
                </div>
                <div class="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--el-text-color-secondary)]">
                  <span v-if="row.categoryName">{{ row.categoryName }}</span>
                  <span v-if="row.gameRegion">· {{ row.gameRegion }}</span>
                  <span>
                    · {{ type === 'companion' ? orderDuration(row.productDuration) : `${row.productCount ?? 1} 件` }}
                  </span>
                </div>
              </div>
              <div class="text-right">
                <div class="text-[15px] text-[var(--el-color-primary)] font-bold">
                  {{ orderMoney(row.actualAmount) }}
                </div>
                <div class="text-xs text-[var(--el-text-color-secondary)]">
                  到手 {{ orderMoney(row.acceptorAmount) }}
                </div>
              </div>
            </div>

            <div class="card-people">
              <div class="card-person">
                <el-avatar :src="row.avatar" :size="30">
                  <Icon icon="ep:user" />
                </el-avatar>
                <div class="min-w-0">
                  <div class="text-xs text-[var(--el-text-color-secondary)]">
                    下单老板
                  </div>
                  <el-button
                    link
                    type="primary"
                    size="small"
                    class="!p-0"
                    :disabled="!!row.relatedOrder || !row.userId"
                    @click="emit('user', row.userId)"
                  >
                    {{ row.nickname || `用户 ${row.userId ?? '—'}` }}
                  </el-button>
                </div>
              </div>

              <Icon icon="ep:right" class="text-[var(--el-text-color-placeholder)]" />

              <div class="card-person">
                <template v-if="row.acceptorList?.length">
                  <el-avatar :src="row.acceptorList[0].avatar" :size="30">
                    <Icon icon="ep:headset" />
                  </el-avatar>
                  <div class="min-w-0">
                    <div class="text-xs text-[var(--el-text-color-secondary)]">
                      接单成员<span v-if="row.acceptorList.length > 1"> (+{{ row.acceptorList.length - 1 }})</span>
                    </div>
                    <el-button
                      link
                      type="primary"
                      size="small"
                      class="!p-0"
                      :disabled="!!row.relatedOrder || !row.acceptorList[0].acceptorId"
                      @click="emit('user', row.acceptorList[0].acceptorId!)"
                    >
                      {{ row.acceptorList[0].nickname || `用户 ${row.acceptorList[0].acceptorId}` }}
                    </el-button>
                  </div>
                </template>
                <el-tag v-else type="warning" effect="plain" size="small">
                  待指派接单人
                </el-tag>
              </div>
            </div>

            <div v-if="row.orderRemark" class="card-remark">
              备注：{{ row.orderRemark }}
            </div>

            <div class="card-foot">
              <span class="text-xs text-[var(--el-text-color-secondary)]">
                {{ orderTime(row.createTime) }}
              </span>
              <div class="flex items-center gap-2">
                <el-button size="small" type="primary" plain @click="emit('detail', row)">
                  订单详情
                </el-button>
                <OrderActions
                  :type="type"
                  :row="row"
                  @action="(action, order) => emit('action', action, order)"
                />
              </div>
            </div>
          </el-card>
        </el-col>
      </el-row>
    </div>

    <slot name="pagination" />
  </ContentWrap>
</template>

<style scoped>
.table-caption {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 38px;
  margin-bottom: 14px;
}
.caption-left,
.caption-right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.caption-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}
.view-mode-switch :deep(.el-radio-button__inner) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 20px;
}
.view-mode-option {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
.view-mode-option :deep(.el-icon) {
  flex-shrink: 0;
}
.id-badge {
  font-size: 12px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--el-text-color-secondary);
}
.orders-table :deep(.el-table__cell) {
  padding: 18px 4px;
  vertical-align: top;
}
.orders-table :deep(th.el-table__cell) {
  padding: 13px 4px;
  background: #f8fafc;
  font-size: 12.5px;
  font-weight: 600;
  color: #1f2937;
  vertical-align: middle;
}
.orders-table :deep(.cell) {
  padding: 0 12px;
  line-height: 22px;
}
.order-identity {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
}
.pay-id-row {
  display: flex;
  align-items: baseline;
  gap: 2px;
  font-size: 12px;
  line-height: 18px;
}
.field-label,
.cell-secondary {
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 20px;
}
.identifier {
  font-size: 12px;
  color: var(--el-text-color-regular);
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.order-number {
  height: auto;
  max-width: 100%;
  padding: 0;
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 20px;
  text-align: left;
  white-space: normal;
}
.order-number :deep(span) {
  overflow-wrap: anywhere;
}
.amount-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px 12px;
  width: 100%;
  padding: 8px 10px;
  margin-top: 2px;
  background: #f8fafc;
  border: 1px solid #eef2f6;
  border-radius: 7px;
  font-variant-numeric: tabular-nums;
}
.amount-cell {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.amount-label {
  font-size: 11px;
  line-height: 16px;
  color: var(--el-text-color-secondary);
}
.amount-val {
  font-size: 13px;
  line-height: 19px;
  color: var(--el-text-color-primary);
}
.amount-val.is-primary {
  color: var(--el-color-primary);
}
.identity-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 2px;
}
.product-summary {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
}
.product-meta {
  min-width: 0;
  flex: 1;
}
.order-product-image {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  border-radius: 8px;
  border: 1px solid var(--el-border-color-lighter);
  flex-shrink: 0;
}
.image-placeholder {
  color: var(--el-text-color-secondary);
  background: var(--el-fill-color-light);
}
.service-title {
  display: block;
  font-size: 13.5px;
  line-height: 21px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  overflow-wrap: anywhere;
}
.order-prizes {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px dashed var(--el-border-color-light);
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
  width: 30px;
  height: 30px;
  border-radius: 6px;
  flex-shrink: 0;
}
.prize-placeholder {
  color: var(--el-text-color-secondary);
  background: var(--el-fill-color-light);
}
.order-times {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
  line-height: 20px;
  font-variant-numeric: tabular-nums;
}
.time-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
}
.time-label {
  width: 60px;
  flex-shrink: 0;
  color: var(--el-text-color-secondary);
}
.order-times time {
  color: var(--el-text-color-regular);
  white-space: nowrap;
}
.status-stack {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.status-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.status-label {
  width: 54px;
  flex-shrink: 0;
  color: var(--el-text-color-secondary);
}
.orders-table :deep(.order-status-tag.el-tag) {
  --el-tag-text-color: #1d4ed8;
  --el-tag-bg-color: #eff6ff;
  --el-tag-border-color: #bfdbfe;
  border-radius: 5px;
  min-height: 23px;
  height: auto;
  padding: 2px 8px;
  line-height: 17px;
  font-size: 12px;
}
.orders-table :deep(.order-status-tag.el-tag.el-tag--success) {
  --el-tag-text-color: #15803d;
  --el-tag-bg-color: #f0fdf4;
  --el-tag-border-color: #bbf7d0;
}
.orders-table :deep(.order-status-tag.el-tag.el-tag--warning) {
  --el-tag-text-color: #b45309;
  --el-tag-bg-color: #fffbeb;
  --el-tag-border-color: #fde68a;
}
.orders-table :deep(.order-status-tag.el-tag.el-tag--danger) {
  --el-tag-text-color: #b91c1c;
  --el-tag-bg-color: #fef2f2;
  --el-tag-border-color: #fecaca;
}
.orders-table :deep(.order-status-tag.el-tag.el-tag--info) {
  --el-tag-text-color: #475569;
  --el-tag-bg-color: #f8fafc;
  --el-tag-border-color: #e2e8f0;
}
.cell-facts {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  font-size: 12.5px;
  line-height: 20px;
}
.cell-facts > div {
  display: flex;
  align-items: baseline;
  column-gap: 6px;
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
  color: var(--el-text-color-primary);
  overflow-wrap: anywhere;
}
.buyer-identity,
.acceptor-person {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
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
  font-size: 12.5px;
  font-weight: 500;
  line-height: 20px;
  white-space: normal;
  overflow-wrap: anywhere;
}
.person-name :deep(span) {
  overflow-wrap: anywhere;
}
.acceptor-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.order-note {
  margin-top: 8px;
  font-size: 12px;
}
.order-note p {
  margin: 2px 0 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 20px;
}
.remark-box {
  padding: 6px 9px;
  background: #f8fafc;
  border-radius: 6px;
}
.refund-reason {
  margin-top: 8px;
  padding: 6px 9px;
  background: #fef2f2;
  border-radius: 6px;
  color: #991b1b;
}
.row-actions {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

/* 工单卡片墙 */
.order-dispatch-card :deep(.el-card__body) {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 16px;
}
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.card-product {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  cursor: pointer;
  background: #f8fafc;
  border: 1px solid #eef2f6;
  border-radius: 8px;
}
.card-people {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 2px 4px;
}
.card-person {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.card-remark {
  padding: 6px 10px;
  font-size: 12px;
  line-height: 19px;
  color: var(--el-text-color-regular);
  background: #fffbeb;
  border-radius: 6px;
}
.card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--el-border-color-lighter);
}
</style>
