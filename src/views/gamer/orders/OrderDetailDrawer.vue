<script setup lang="ts">
import type { OrderAction, OrderRecord, OrderType } from './orderTypes'

import { useClipboard } from '@vueuse/core'
import { onBeforeRouteLeave } from 'vue-router'

import { AccOrderApi } from '@/api/gamer/accorder'
import type { OrderOpHistory } from '@/api/gamer/orderophistory'
import { OrderOpHistoryApi } from '@/api/gamer/orderophistory'
import { ServiceOrderApi } from '@/api/gamer/serviceorder'
import { hasPermission } from '@/directives/permission/hasPermi'

import OrderActions from './OrderActions.vue'
import OrderChat from './OrderChat.vue'
import OrderFacts from './OrderFacts.vue'
import { orderLevelNames, orderLevelsKey, orderProductImage } from './orderLevels'
import OrderRawFields from './OrderRawFields.vue'
import {
  isOrderCompensationEditable,
  isOrderRefunded,
  orderDuration,
  orderGameCard,
  orderMoney,
  orderPricing,
  orderPrizes,
  orderRefundedAmount,
  orderStatus,
  orderTime,
  payChannel,
  payStatuses,
  refundStatus,
  voucherImages,
} from './orderTypes'

const props = defineProps<{ type: OrderType, orders: OrderRecord[] }>()
const emit = defineEmits<{
  action: [action: OrderAction, order: OrderRecord]
  user: [id: number]
  success: []
}>()
const message = useMessage()
const { copy } = useClipboard()
const visible = ref(false)
const order = ref<OrderRecord>()
const loading = ref(false)
const failed = ref(false)
const tab = ref('overview')
const recordTab = ref('logs')
const logs = ref<OrderOpHistory[]>([])
const logsLoading = ref(false)
const logsFailed = ref(false)
const logsLoaded = ref(false)
const rawRef = ref<InstanceType<typeof OrderRawFields>>()
const scrollRef = ref<HTMLElement>()
const voucherRef = ref<HTMLElement>()
const providedLevels = inject(orderLevelsKey)
const levels = computed(() => providedLevels?.value || [])
let requestSequence = 0
const tabs = [
  { name: 'overview', label: '订单概览' },
  { name: 'money', label: '金额与分配' },
  { name: 'service', label: '服务与人员' },
  { name: 'aftersale', label: '退款售后' },
  { name: 'records', label: '会话与日志' },
  { name: 'raw', label: '原始字段' },
]
const currentIndex = computed(() => props.orders.findIndex(item => item.id === order.value?.id))
const pricing = computed(() => order.value ? orderPricing(order.value, props.type) : undefined)
const refunded = computed(() => !!order.value && isOrderRefunded(order.value))
const refundSummary = computed(() => {
  const row = order.value
  if (!row) return { title: '', description: '' }
  const state = refundStatus(row).text
  if (state === '已退款') return { title: '退款已完成', description: `已退回 ${orderMoney(orderRefundedAmount(row))}` }
  if (state === '审核拒绝') return { title: '退款申请已拒绝', description: row.refundAuditReason || '本次申请未通过，订单继续履约。' }
  if (state === '退款失败') return { title: '退款失败', description: '退款尚未成功，请查看退款支付记录。' }
  if (state === '待审核') return { title: '退款申请待审核', description: row.refundApplyReason || '退款申请正在等待审核。' }
  if (state === '退款中') return { title: '退款处理中', description: row.refundApplyReason || '退款尚未完成，请等待处理结果。' }
  return { title: '暂无退款申请', description: '本单尚未进入退款流程。' }
})
const compensationRecords = computed(() => (order.value?.compensationRecords || order.value?.acceptorList || [])
  .filter(item => Number(item.cancelCompensationAmount) > 0))
const compensationStatus = computed(() => (({ 0: '待处理', 1: '已发放给完单打手', 2: '已转入老板钻石余额' } as Record<number, string>)[Number(order.value?.compensationStatus || 0)] || '待处理'))
const activeAcceptors = computed(() => {
  const people = order.value?.acceptorList || []
  if (props.type !== 'fighter') return people
  return people.filter(person => person.acceptorStatus == null || person.acceptorStatus === 2)
    .slice()
    .sort((a, b) => Number(a.id) - Number(b.id))
})
const totalAcceptorIncome = computed(() => Number(order.value?.acceptorAmount || 0)
  + (props.type === 'fighter' ? Number(order.value?.compensationAmount || 0) : 0))
const canEditCompensation = computed(() => isOrderCompensationEditable(order.value, props.type)
  && hasPermission(['gamer:service-order:update']))

const moneyTiles = computed(() => {
  const row = order.value
  if (!row) return []
  return [
    { label: '订单金额', value: row.totalAmount },
    { label: '实付金额', value: row.actualAmount },
    { label: '已退金额', value: orderRefundedAmount(row) },
    ...(props.type === 'fighter' ? [{ label: '炸单金额', value: row.compensationAmount ?? 0 }] : []),
  ]
})
const progress = computed(() => {
  const row = order.value
  if (!row) return []
  return [
    { label: '创建订单', time: row.createTime },
    { label: '支付成功', time: row.payTime },
    { label: '确认接单', time: row.acceptConfirmTime || row.acceptTime },
    { label: '开始服务', time: row.startTime },
    { label: '接单人完成', time: row.completeTime },
    { label: '用户确认完成', time: row.confirmTime },
    { label: '订单取消', time: row.cancelTime },
    { label: '退款完成', time: row.refundTime },
  ].filter(item => item.time)
})
const vouchers = computed(() => voucherImages(order.value?.completeVoucher))
const gameCard = computed(() => orderGameCard(order.value?.gameCard))
const prizes = computed(() => orderPrizes(order.value?.jackpotPrizeList))

async function mayLeave() {
  return !rawRef.value || (await rawRef.value.confirmLeave())
}
onBeforeRouteLeave(mayLeave)
async function close() {
  if (!(await mayLeave())) return
  requestSequence++
  visible.value = false
}
async function beforeClose(done: () => void) {
  if (!(await mayLeave())) return
  requestSequence++
  done()
}
async function beforeTabLeave() {
  return await mayLeave()
}
async function loadLogs(sequence = requestSequence) {
  const row = order.value
  if (!row || row.canManageOrder === false) return
  logsLoading.value = true
  logsFailed.value = false
  try {
    const data = await OrderOpHistoryApi.getOrderOpHistoryList({
      orderId: row.id,
      orderType: props.type === 'companion' ? 1 : 2,
    })
    if (sequence === requestSequence && visible.value) {
      logs.value = Array.isArray(data) ? data : data?.list || []
      logsLoaded.value = true
    }
  }
  catch {
    if (sequence === requestSequence) logsFailed.value = true
  }
  finally {
    if (sequence === requestSequence) logsLoading.value = false
  }
}
async function load(row: OrderRecord) {
  const sequence = ++requestSequence
  order.value = { ...row }
  loading.value = true
  failed.value = false
  logs.value = []
  logsLoading.value = false
  logsFailed.value = false
  logsLoaded.value = false
  try {
    // 关联订单沿用列表的跨站只读数据，不能改用本站详情接口读取。
    if (row.canManageOrder !== false) {
      const data
        = props.type === 'companion'
          ? await AccOrderApi.getAccOrder(row.id)
          : await ServiceOrderApi.getServiceOrder(row.id)
      if (sequence !== requestSequence || !visible.value) return
      order.value = {
        ...row,
        ...data,
        acceptorList: Array.isArray(data.acceptorList) ? data.acceptorList : row.acceptorList,
      }
    }
    if (sequence === requestSequence && visible.value && tab.value === 'records' && recordTab.value === 'logs') void loadLogs(sequence)
  }
  catch {
    if (sequence === requestSequence) failed.value = true
  }
  finally {
    if (sequence === requestSequence) loading.value = false
  }
}
watch([tab, recordTab], () => {
  if (visible.value && !loading.value && tab.value === 'records' && recordTab.value === 'logs' && !logsLoaded.value && !logsLoading.value) void loadLogs()
})

async function open(row: OrderRecord) {
  if (!(await mayLeave())) return
  tab.value = 'overview'
  recordTab.value = 'logs'
  visible.value = true
  await load(row)
  await nextTick()
  scrollRef.value?.scrollTo({ top: 0 })
}
async function refresh() {
  if (visible.value && order.value) {
    const latest = props.orders.find(item => item.id === order.value?.id)
    await load(latest || order.value)
  }
}
async function step(direction: number) {
  const row = props.orders[currentIndex.value + direction]
  if (row) await open(row)
}
async function action(key: OrderAction, row: OrderRecord) {
  if (!(await mayLeave())) return
  if (key === 'chat') {
    recordTab.value = 'chat'
    tab.value = 'records'
  }
  else if (key === 'voucher') {
    tab.value = 'service'
    await nextTick()
    voucherRef.value?.scrollIntoView({ behavior: 'auto', block: 'start' })
  }
  else {
    emit('action', key, row)
  }
}
async function copyOrderNo() {
  try {
    await copy(order.value?.orderNo || String(order.value?.id || ''))
    message.success('订单号已复制')
  }
  catch {
    message.warning('复制失败，请手动选择订单号')
  }
}
function acceptorShare(acceptor: any, index: number) {
  const row = order.value
  if (acceptor.acceptorAmount != null && (props.type === 'companion' || acceptor.completeTime || row?.confirmTime))
    return acceptor.acceptorAmount
  if (!activeAcceptors.value.length || row?.acceptorAmount == null) return undefined
  const total = totalAcceptorIncome.value
  const count = activeAcceptors.value.length
  return Math.floor(total / count) + (props.type === 'companion' ? index === 0 ? total % count : 0 : index < total % count ? 1 : 0)
}
function operatorLabel(value: number) {
  return (
    ({ 1: '用户', 2: '接单人', 3: '管理员', 4: '系统' } as Record<number, string>)[value]
    || '操作人'
  )
}
async function onSaved() {
  emit('success')
  await refresh()
}
onDeactivated(() => {
  visible.value = false
  requestSequence++
})
onBeforeUnmount(() => {
  requestSequence++
})
defineExpose({ open, refresh, close })
</script>

<template>
  <el-drawer
    v-model="visible"
    :with-header="false"
    size="min(1120px, calc(100vw - 24px))"
    append-to-body
    destroy-on-close
    :before-close="beforeClose"
    class="order-detail-drawer"
    aria-label="订单详情"
  >
    <template v-if="order">
      <header class="detail-heading">
        <div class="detail-heading-main">
          <div class="detail-labels">
            <span><Icon :icon="type === 'fighter' ? 'ep:aim' : 'ep:headset'" />{{
              type === 'fighter' ? '打手订单' : '陪玩订单'
            }}</span><el-tag :type="orderStatus(order).type" effect="dark" size="small">
              {{ orderStatus(order).text }}
            </el-tag><el-tag v-if="order.canManageOrder === false" type="info" size="small">
              来源站管理 · 只读
            </el-tag>
          </div><div class="order-title">
            <h2>{{ order.orderNo || `订单 #${order.id}` }}</h2><el-button link aria-label="复制订单号" @click="copyOrderNo">
              <Icon icon="ep:copy-document" />
            </el-button>
          </div><p>
            {{ order.productName || (type === 'companion' ? '陪玩服务' : '打手服务') }} ·
            {{ order.gameRegion || '区服未填写' }} ·
            {{
              type === 'companion'
                ? `${orderDuration(order.productDuration)} / ${order.productDuration ?? '—'} 分钟`
                : `数量 ${order.productCount ?? '—'}`
            }}
            <span>创建于 {{ orderTime(order.createTime) }}</span>
          </p>
        </div><div class="detail-top-actions">
          <OrderActions
            v-if="!loading && !failed"
            :type="type"
            :row="order"
            primary-only
            @action="action"
          /><el-button link aria-label="关闭订单详情" @click="close">
            <Icon icon="ep:close" :size="20" />
          </el-button>
        </div>
      </header>
      <el-tabs
        v-model="tab"
        class="detail-tabs"
        :before-leave="beforeTabLeave"
        @tab-change="scrollRef?.scrollTo({ top: 0 })"
      >
        <el-tab-pane v-for="item in tabs" :key="item.name" :name="item.name" :label="item.label" />
      </el-tabs>
      <div ref="scrollRef" v-loading="loading" class="detail-scroll">
        <el-result
          v-if="failed"
          icon="warning"
          title="订单详情加载失败"
          sub-title="请重试后再进行订单操作"
        >
          <template #extra>
            <el-button @click="refresh">
              重新加载
            </el-button>
          </template>
        </el-result>
        <template v-else-if="!loading">
          <template v-if="tab === 'overview' || tab === 'money'">
            <div class="amount-strip" :class="{ 'amount-strip--four': moneyTiles.length === 4 }">
              <div v-for="item in moneyTiles" :key="item.label">
                <span>{{ item.label }}</span><strong>{{ orderMoney(item.value) }}</strong>
              </div>
            </div>
          </template>
          <template v-if="tab === 'overview'">
            <div v-if="refunded" class="refund-notice">
              <Icon icon="ep:circle-check" :size="20" /><div>
                <strong>本单已退款 {{ orderMoney(order.refundAmount) }}</strong><p>退款前的原分配金额可在「金额与分配」中查看。</p>
              </div><el-button link type="primary" @click="tab = 'aftersale'">
                查看退款记录
              </el-button>
            </div>
            <div v-else-if="order.orderStatus === 4" class="refund-notice">
              <Icon icon="ep:clock" :size="20" /><div>
                <strong>用户已申请退款，等待审核</strong><p>{{ order.refundApplyReason || '未填写申请原因' }}</p>
              </div><el-button link type="primary" @click="tab = 'aftersale'">
                查看售后
              </el-button>
            </div>
            <div v-else-if="order.completeRejectReason && !order.completeTime && order.orderStatus === 1" class="refund-notice">
              <Icon icon="ep:warning" :size="20" /><div>
                <strong>结单审核已驳回，等待接单人重新上传</strong><p>{{ order.completeRejectReason }}</p>
              </div><el-button link type="primary" @click="tab = 'service'">
                查看履约
              </el-button>
            </div>
            <div class="overview-grid">
              <div class="overview-main">
                <section class="detail-panel">
                  <h3>订单信息</h3><OrderFacts
                    :row="order"
                    :type="type"
                    :fields="
                      type === 'companion'
                        ? [
                          'orderStatus',
                          'categoryId',
                          'productDuration',
                          'gameRegion',
                          'userPickLevel',
                          'levelDecided',
                          'acceptorStatus',
                          'isRepeated',
                          'orderRemark',
                        ]
                        : [
                          'orderStatus',
                          'productId',
                          'productCount',
                          'gameRegion',
                          'categoryId',
                          'acceptorStatus',
                          'isRepeated',
                          'productDesc',
                          'orderRemark',
                        ]
                    "
                  />
                </section>
                <section v-if="gameCard.length" class="detail-panel">
                  <h3>游戏名片</h3><dl class="game-card">
                    <div v-for="item in gameCard" :key="item.key">
                      <dt>{{ item.key }}</dt><dd>{{ item.value }}</dd>
                    </div>
                  </dl>
                </section>
                <section class="detail-panel">
                  <div class="panel-heading">
                    <h3>相关人员</h3><el-button link type="primary" @click="tab = 'service'">
                      查看服务详情
                    </el-button>
                  </div><div class="people-grid">
                    <div class="person-card">
                      <el-avatar :src="order.avatar">
                        <Icon icon="ep:user" />
                      </el-avatar><div>
                        <small>下单用户</small><el-button
                          link
                          type="primary"
                          :disabled="!!order.relatedOrder || !order.userId"
                          @click="emit('user', order.userId!)"
                        >
                          {{ order.nickname || `用户 ${order.userId ?? '—'}` }}
                        </el-button><small>用户 ID {{ order.userId ?? '—' }}</small><small v-if="order.mobile">{{ order.mobile }}</small>
                      </div>
                    </div><div class="worker-list">
                      <div v-for="(acceptor, index) in activeAcceptors" :key="acceptor.id" class="person-card">
                        <button type="button" class="person-avatar-button" :disabled="!!order.relatedOrder || !acceptor.acceptorId" :aria-label="`查看接单人 ${acceptor.nickname || acceptor.acceptorId} 的资料`" @click="emit('user', acceptor.acceptorId!)">
                          <el-avatar :src="acceptor.avatar">
                            <Icon icon="ep:headset" />
                          </el-avatar>
                        </button>
                        <div>
                          <small>{{ type === 'companion' ? (index === 0 ? '陪玩 / 队长' : '陪玩') : '打手' }}</small><el-button link type="primary" :disabled="!!order.relatedOrder || !acceptor.acceptorId" @click="emit('user', acceptor.acceptorId!)">
                            {{ acceptor.nickname || `用户 ${acceptor.acceptorId}` }}
                          </el-button><small>用户 ID {{ acceptor.acceptorId }}</small>
                        </div>
                      </div>
                      <div v-if="!activeAcceptors.length" class="person-card">
                        <el-avatar><Icon icon="ep:headset" /></el-avatar><div><small>{{ type === 'companion' ? '陪玩 / 队长' : '打手' }}</small><strong>未接单</strong><small>等待分配服务人员</small></div>
                      </div>
                    </div>
                  </div>
                </section>
                <section v-if="type === 'fighter' && order.productSpecId" class="detail-panel">
                  <h3>商品规格</h3>
                  <div class="allocation">
                    <span>所选规格</span><strong>{{ order.productSpecName }}</strong>
                  </div>
                  <div class="allocation">
                    <span>规格单件加价</span><strong>{{ orderMoney(order.productSpecExtraPrice) }}</strong>
                  </div>
                </section>
                <section class="detail-panel">
                  <h3>支付信息</h3><div class="payment-summary">
                    <el-tag :type="order.payStatus === 1 ? 'success' : 'info'" effect="dark">
                      {{
                        payStatuses.find((item) => item.value === order?.payStatus)?.label
                          || '未知支付状态'
                      }}
                    </el-tag><el-tag :type="payChannel(order).type" effect="dark">
                      {{ payChannel(order).text }}
                    </el-tag>
                  </div><OrderFacts :row="order" :type="type" :fields="['payTime', 'payOrderId']" />
                </section>
              </div><aside class="overview-aside">
                <section class="detail-panel">
                  <div class="panel-heading">
                    <h3>订单进度</h3><el-button link type="primary" @click="tab = 'records'">
                      全部日志
                    </el-button>
                  </div><el-timeline v-if="progress.length" class="progress-timeline">
                    <el-timeline-item
                      v-for="item in progress"
                      :key="item.label"
                      :timestamp="orderTime(item.time)"
                      :hollow="true"
                      type="primary"
                    >
                      <span>{{ item.label }}</span>
                    </el-timeline-item>
                  </el-timeline><el-empty v-else description="暂无进度记录" :image-size="45" />
                </section><section class="detail-panel">
                  <h3>订单操作</h3><div class="panel-actions">
                    <OrderActions :type="type" :row="order" inline @action="action" />
                  </div>
                </section>
              </aside>
            </div>
          </template>
          <div v-else-if="tab === 'money'" class="two-column">
            <section class="detail-panel">
              <h3>费用与优惠</h3><OrderFacts
                :row="order"
                :type="type"
                :fields="
                  type === 'companion'
                    ? [
                      'productPrice',
                      'gameRegion',
                      'regionUnitPrice',
                      'regionAmount',
                      'productPriceDifference',
                      'discountAmount',
                      'couponAmount',
                      'differenceAmount',
                      'totalAmount',
                      'actualAmount',
                    ]
                    : [
                      'productPrice',
                      'gameRegion',
                      'regionUnitPrice',
                      'regionAmount',
                      'productCount',
                      'discountAmount',
                      'couponAmount',
                      'totalAmount',
                      'actualAmount',
                    ]
                "
              />
            </section><section class="detail-panel">
              <h3>{{ refunded ? '原金额分配（退款前）' : '订单金额分配' }}</h3><div class="allocation">
                <span>平台分配</span><strong>{{ orderMoney(order.platformFee) }}</strong>
              </div><OrderFacts
                :row="order"
                :type="type"
                :fields="
                  type === 'companion'
                    ? ['acceptorAmount', 'parentFee', 'parentFeeRate', 'parentId']
                    : ['acceptorAmount']
                "
              /><p class="allocation-note">
                此处为订单记录的分配金额，实际到账以资金流水为准。
              </p>
            </section><section v-if="type === 'fighter'" class="detail-panel">
              <div class="panel-heading">
                <h3>炸单补偿</h3>
                <el-button
                  v-if="canEditCompensation"
                  link
                  type="primary"
                  @click="emit('action', 'compensation', order)"
                >
                  修改炸单金额
                </el-button>
              </div>
              <div class="allocation">
                <span>原打手佣金</span><strong>{{ orderMoney(order.acceptorAmount) }}</strong>
              </div>
              <div class="allocation">
                <span>累计补偿（不抽成）</span><strong>{{ orderMoney(order.compensationAmount ?? 0) }}</strong>
              </div>
              <div v-if="order.compensationStatus !== 2" class="allocation">
                <span>完单打手总佣金</span><strong>{{ orderMoney(totalAcceptorIncome) }}</strong>
              </div>
              <div class="allocation">
                <span>补偿状态</span><strong>{{ compensationStatus }}</strong>
              </div>
              <p class="allocation-note">
                {{ order.compensationStatus === 2 ? `已额外转入老板钻石余额 ${(Number(order.compensationAmount || 0) / 100).toFixed(2)}钻，原支付款退款金额单独记录。` : '完单时补偿全额另加，多人平分；退款成功后补偿转入老板钻石余额，原支付款按原渠道退回。客服人工修改金额时不扣减打手余额。' }}
              </p>
              <div v-for="record in compensationRecords" :key="record.id" class="allocation">
                <span>{{ record.nickname || `用户 ${record.acceptorId}` }}<small class="block-secondary">{{ orderTime(record.cancelTime) }} · 已扣款</small></span>
                <strong>{{ orderMoney(record.cancelCompensationAmount) }}</strong>
              </div>
            </section><section class="detail-panel">
              <h3>优惠券关联</h3><OrderFacts
                :row="order"
                :type="type"
                :fields="['couponId', 'userCouponId']"
              />
            </section><section class="detail-panel">
              <h3>支付与退款关联</h3><OrderFacts
                :row="order"
                :type="type"
                :fields="['payOrderId', 'payRefundId', 'refundAmount', 'refundTime']"
              />
            </section>
          </div>
          <template v-else-if="tab === 'service'">
            <section class="detail-panel">
              <h3>订单服务</h3><div class="service-summary">
                <el-image
                  v-if="orderProductImage(order, levels)"
                  :src="orderProductImage(order, levels)"
                  fit="cover"
                  class="service-image"
                /><div>
                  <strong>{{
                    order.productName || (type === 'companion' ? '陪玩服务' : '打手服务')
                  }}</strong><p>
                    {{ order.gameRegion || '区服未填写' }} ·
                    {{
                      type === 'companion'
                        ? `${orderDuration(order.productDuration)} · 所选等级 ${orderLevelNames(order.userPickLevel, order, levels)}`
                        : `商品 #${order.productId ?? '—'} · 数量 ${order.productCount ?? '—'}`
                    }}
                  </p>
                </div><div class="service-price">
                  <strong>{{ orderMoney(pricing?.unitPrice ?? order.productPrice) }}/{{ type === 'companion' ? '小时' : '件' }}</strong>
                  <small class="block-secondary">{{ order.productSpecId ? '含规格与区服加价' : pricing ? '区服单价' : '基础单价' }}</small>
                  <small v-if="pricing" class="block-secondary">区服加价合计 {{ orderMoney(pricing.regionAmount) }}</small>
                  <small v-if="order.productSpecId" class="block-secondary">{{ order.productSpecName }} · 单件加价 {{ orderMoney(order.productSpecExtraPrice) }}</small>
                </div>
              </div>
            </section>
            <section class="detail-panel">
              <h3>接单人员</h3>
              <table v-if="activeAcceptors.length" class="acceptor-table">
                <colgroup><col class="acceptor-col-person"><col class="acceptor-col-tenant"><col class="acceptor-col-time"><col class="acceptor-col-time"><col class="acceptor-col-amount"></colgroup>
                <thead>
                  <tr>
                    <th>接单人</th><th>所属站点</th><th>确认接单</th><th>完成时间</th><th class="amount-cell">
                      原分配金额
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(acceptor, index) in activeAcceptors" :key="acceptor.id">
                    <td>
                      <div class="acceptor-person">
                        <button type="button" class="person-avatar-button" :disabled="!!order.relatedOrder || !acceptor.acceptorId" :aria-label="`查看接单人 ${acceptor.nickname || acceptor.acceptorId} 的资料`" @click="emit('user', acceptor.acceptorId!)">
                          <el-avatar :src="acceptor.avatar" :size="32">
                            <Icon icon="ep:user" />
                          </el-avatar>
                        </button><div>
                          <el-button link type="primary" :disabled="!!order.relatedOrder || !acceptor.acceptorId" @click="emit('user', acceptor.acceptorId!)">
                            {{ acceptor.nickname || `用户 ${acceptor.acceptorId}` }}
                          </el-button><small class="block-secondary">ID {{ acceptor.acceptorId }}</small>
                        </div>
                      </div>
                    </td>
                    <td>{{ acceptor.acceptorTenantName || '本站' }}</td>
                    <td><time>{{ orderTime(acceptor.confirmTime || order.acceptConfirmTime || order.acceptTime) }}</time></td>
                    <td><time>{{ orderTime(acceptor.completeTime || order.completeTime) }}</time></td>
                    <td class="amount-cell">
                      {{ orderMoney(acceptorShare(acceptor, index)) }}
                      <small v-if="Number(acceptor.compensationIncome) > 0" class="block-secondary">含炸单补偿 {{ orderMoney(acceptor.compensationIncome) }}</small>
                    </td>
                  </tr>
                </tbody>
              </table><el-empty v-else description="当前还没有接单人员" :image-size="55" />
            </section>
            <section class="detail-panel">
              <h3>履约时间</h3><OrderFacts
                :row="order"
                :type="type"
                :fields="
                  type === 'companion'
                    ? [
                      'acceptConfirmTime',
                      'startTime',
                      'startTimeForCustomer',
                      'completeTime',
                      'completeRejectReason',
                      'confirmTime',
                      'deadlineTime',
                      'expireTime',
                    ]
                    : ['acceptTime', 'startTime', 'completeTime', 'completeRejectReason', 'confirmTime', 'deadlineTime']
                "
              />
            </section>
            <section v-if="prizes.length" class="detail-panel">
              <h3>抽奖结果</h3><div v-for="(prize, index) in prizes" :key="index" class="prize-item">
                <el-image
                  v-if="prize.prizeCover"
                  :src="prize.prizeCover"
                  fit="cover"
                  class="service-image"
                /><span>{{ prize.prizeTitle || '未填写奖品名称' }}</span>
              </div>
            </section>
            <section ref="voucherRef" class="detail-panel">
              <h3>结单凭证</h3><div v-if="vouchers.length" class="voucher-images">
                <el-image
                  v-for="(url, index) in vouchers"
                  :key="url + index"
                  :src="url"
                  :preview-src-list="vouchers"
                  :initial-index="index"
                  preview-teleported
                  fit="cover"
                  class="voucher-image"
                />
              </div><el-empty v-else description="暂无结单凭证" :image-size="55" />
            </section>
          </template>
          <template v-else-if="tab === 'aftersale'">
            <div class="aftersale-summary">
              <Icon
                :icon="refunded ? 'ep:circle-check' : 'ep:document'"
                :size="28"
              /><div>
                <h3>
                  {{ refundSummary.title }}
                </h3><p>
                  {{ refundSummary.description }}
                </p>
              </div><OrderActions :type="type" :row="order" :only="['review', 'refund']" inline @action="action" />
            </div><div class="two-column">
              <section class="detail-panel">
                <h3>退款申请与审核</h3><OrderFacts
                  :row="order"
                  :type="type"
                  :fields="[
                    'refundApplyReason',
                    'refundApplyTime',
                    'refundAuditStatus',
                    'refundAuditReason',
                    'refundAuditTime',
                    'refundAuditUserId',
                  ]"
                />
              </section><section class="detail-panel">
                <h3>退款支付记录</h3><OrderFacts
                  :row="order"
                  :type="type"
                  :fields="['actualAmount', 'refundAmount', 'refundTime', 'payRefundId']"
                />
              </section><section class="detail-panel">
                <h3>取消记录</h3><OrderFacts
                  :row="order"
                  :type="type"
                  :fields="['cancelReason', 'cancelTime', 'cancelUserId']"
                />
              </section><section class="detail-panel">
                <h3>售后补充</h3><OrderFacts
                  :row="order"
                  :type="type"
                  :fields="
                    type === 'companion'
                      ? ['complaintStatus', 'refundStatus']
                      : ['refundAuditStatus']
                  "
                />
              </section>
            </div>
          </template>
          <template v-else-if="tab === 'records'">
            <el-radio-group v-model="recordTab" class="record-tabs">
              <el-radio-button value="logs">
                操作日志
              </el-radio-button><el-radio-button value="chat">
                聊天记录
              </el-radio-button>
            </el-radio-group><section v-if="recordTab === 'logs'" v-loading="logsLoading" class="detail-panel">
              <h3>订单操作日志</h3><el-empty
                v-if="order.canManageOrder === false"
                description="来源站订单的操作日志由来源站管理"
                :image-size="55"
              /><el-result v-else-if="logsFailed" icon="warning" title="操作日志加载失败">
                <template #extra>
                  <el-button @click="loadLogs()">
                    重试
                  </el-button>
                </template>
              </el-result><div v-else-if="logs.length" class="log-list">
                <article v-for="log in logs" :key="log.id" class="log-item">
                  <div class="log-label">
                    <el-tag type="info" size="small">
                      {{ operatorLabel(log.operatorType) }}
                    </el-tag><span>{{ log.operatorName || `ID ${log.operatorId}` }}</span><time>{{ orderTime(log.operateTime) }}</time>
                  </div><p>{{ log.operateContent || '—' }}</p>
                </article>
              </div><el-empty
                v-else-if="!logsLoading"
                description="暂无操作日志"
                :image-size="55"
              />
            </section><section v-else class="detail-panel chat-panel">
              <h3>订单聊天记录</h3><div class="chat-content">
                <OrderChat :key="type + order.id" :order="order" :type="type" />
              </div>
            </section>
          </template>
          <OrderRawFields
            v-else-if="tab === 'raw'"
            ref="rawRef"
            :key="type + order.id"
            :order="order"
            :type="type"
            @success="onSaved"
          />
        </template>
      </div>
      <footer class="detail-footer">
        <span>{{
          order.canManageOrder === false
            ? '此订单由来源站管理，本站仅可查看'
            : `订单 ID ${order.id}`
        }}</span><div>
          <el-button :disabled="loading || currentIndex <= 0" @click="step(-1)">
            上一单
          </el-button><el-button
            :disabled="loading || currentIndex < 0 || currentIndex >= orders.length - 1"
            @click="step(1)"
          >
            下一单
          </el-button><el-button @click="close">
            关闭
          </el-button>
        </div>
      </footer>
    </template>
  </el-drawer>
</template>

<style scoped>
:global(.el-drawer.order-detail-drawer) {
  top: 12px;
  right: 12px;
  height: calc(100% - 24px);
  border: 1px solid var(--el-border-color-light);
  border-radius: 10px;
}
:global(.order-detail-drawer .el-drawer__body) {
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 0;
  overflow: hidden;
}
.detail-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  padding: 24px;
  flex-shrink: 0;
}
.detail-heading-main {
  min-width: 0;
}
.detail-labels {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 9px;
  font-size: 12px;
}
.detail-labels > span:first-child {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--el-text-color-secondary);
}
.order-title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
}
.order-title h2 {
  margin: 0;
  font-size: 22px;
  line-height: 32px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.detail-heading p {
  margin: 8px 0 0;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 20px;
}
.detail-heading p span {
  margin-left: 14px;
  font-size: 11px;
}
.detail-top-actions {
  display: flex;
  align-items: center;
  gap: 18px;
  flex-shrink: 0;
}
.detail-tabs {
  padding: 0 24px;
  flex-shrink: 0;
  border-top: 1px solid var(--el-border-color-lighter);
}
.detail-tabs :deep(.el-tabs__header) {
  margin: 0;
}
.detail-tabs :deep(.el-tabs__nav-wrap::after) {
  height: 1px;
}
.detail-tabs :deep(.el-tabs__item) {
  height: 50px;
  font-size: 13px;
}
.detail-tabs :deep(.el-tabs__content) {
  display: none;
}
.detail-scroll {
  min-height: 0;
  flex: 1;
  overflow: auto;
  padding: 24px;
  background: var(--el-fill-color-lighter);
  overscroll-behavior: contain;
}
.amount-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  padding: 24px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: 6px;
  margin-bottom: 20px;
}
.amount-strip--four {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.amount-strip > div {
  padding: 0 22px;
  border-left: 1px solid var(--el-border-color-lighter);
}
.amount-strip > div:first-child {
  border: 0;
  padding-left: 0;
}
.amount-strip span {
  display: block;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  margin-bottom: 10px;
}
.amount-strip strong {
  font-size: 26px;
  line-height: 32px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.refund-notice {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px;
  margin-bottom: 20px;
  border: 1px solid var(--el-color-warning-light-7);
  border-radius: 6px;
  background: var(--el-color-warning-light-9);
  color: var(--el-color-warning-dark-2);
}
.refund-notice strong {
  font-size: 13px;
  font-weight: 500;
}
.refund-notice p {
  margin: 5px 0 0;
  font-size: 12px;
  line-height: 20px;
}
.refund-notice > .el-button {
  margin-left: auto;
  flex-shrink: 0;
}
.overview-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(255px, 1fr);
  gap: 18px;
  align-items: start;
}
.overview-main,
.overview-aside {
  display: flex;
  flex-direction: column;
  gap: 18px;
  min-width: 0;
}
.detail-panel {
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: 6px;
  margin-bottom: 20px;
  overflow: hidden;
}
.overview-grid .detail-panel,
.two-column .detail-panel {
  margin-bottom: 0;
}
.detail-panel > h3,
.panel-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0;
  padding: 16px 20px;
  border-bottom: 1px solid var(--el-border-color-lighter);
  min-height: 53px;
  box-sizing: border-box;
  font-size: 14px;
  font-weight: 600;
}
.panel-heading h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}
.panel-heading .el-button {
  font-size: 12px;
}
.people-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  padding: 20px;
}
.person-card {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.person-card > div {
  min-width: 0;
}
.person-card small,
.block-secondary {
  display: block;
  color: var(--el-text-color-secondary);
  font-size: 11px;
  line-height: 20px;
}
.person-card strong {
  display: block;
  font-size: 13px;
  font-weight: 500;
  overflow-wrap: anywhere;
}
.person-card .el-button {
  height: auto;
  padding: 4px 0;
  white-space: normal;
  text-align: left;
}
.payment-summary {
  display: flex;
  gap: 10px;
  padding: 20px 20px 0;
}
.progress-timeline {
  padding: 25px 20px 5px 34px;
  margin: 0;
}
.progress-timeline :deep(.el-timeline-item__content) {
  font-size: 13px;
}
.progress-timeline :deep(.el-timeline-item__timestamp) {
  font-size: 11px;
}
.panel-actions {
  padding: 20px;
}
.two-column {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}
.allocation {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  margin: 20px 20px 0;
  border-radius: 5px;
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-size: 12px;
}
.allocation strong {
  font-size: 23px;
  font-variant-numeric: tabular-nums;
}
.allocation-note {
  padding: 14px 20px;
  margin: 0;
  border-top: 1px solid var(--el-border-color-lighter);
  font-size: 12px;
  line-height: 20px;
  color: var(--el-text-color-secondary);
}
.service-summary,
.prize-item {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px;
}
.service-summary p {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
.service-price {
  margin-left: auto;
  font-size: 22px;
}
.service-image {
  width: 54px;
  height: 54px;
  border-radius: 5px;
  flex-shrink: 0;
}
.acceptor-table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  font-size: 12px;
}
.acceptor-table th,
.acceptor-table td {
  padding: 14px 10px;
  text-align: left;
  border-bottom: 1px solid var(--el-border-color-lighter);
  vertical-align: middle;
  overflow-wrap: anywhere;
  line-height: 22px;
}
.acceptor-table th {
  color: var(--el-text-color-secondary);
  font-weight: 400;
}
.acceptor-table .amount-cell {
  text-align: right;
}
.acceptor-col-person {
  width: 25%;
}
.acceptor-col-tenant {
  width: 13%;
}
.acceptor-col-time {
  width: 23%;
}
.acceptor-col-amount {
  width: 16%;
}
.acceptor-person {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
}
.acceptor-person > div {
  min-width: 0;
}
.acceptor-person .el-button {
  white-space: normal;
  text-align: left;
  padding: 0;
  height: auto;
  line-height: 21px;
  font-size: 12px;
}
.worker-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.person-avatar-button {
  display: inline-flex;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  flex-shrink: 0;
}
.person-avatar-button:disabled {
  cursor: default;
}
.person-avatar-button:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: 3px;
  border-radius: 50%;
}
.game-card {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px 24px;
  margin: 0;
  padding: 20px;
}
.game-card dt {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
.game-card dd {
  margin: 7px 0 0;
  font-size: 13px;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
.voucher-images {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  padding: 20px;
}
.voucher-image {
  width: 140px;
  height: 110px;
  border: 1px solid var(--el-border-color-light);
  border-radius: 5px;
  cursor: zoom-in;
}
.aftersale-summary {
  display: flex;
  gap: 14px;
  align-items: center;
  padding: 20px;
  margin-bottom: 20px;
  background: var(--el-color-primary-light-9);
  border: 1px solid var(--el-color-primary-light-7);
  border-radius: 6px;
}
.aftersale-summary h3 {
  margin: 0;
  font-size: 15px;
}
.aftersale-summary p {
  margin: 7px 0 0;
  font-size: 12px;
  line-height: 21px;
  color: var(--el-text-color-secondary);
}
.aftersale-summary :deep(.order-actions) {
  margin-left: auto;
}
.record-tabs {
  margin-bottom: 20px;
}
.log-list {
  padding: 0 20px;
}
.log-item {
  padding: 18px 0;
  border-bottom: 1px solid var(--el-border-color-lighter);
}
.log-item:last-child {
  border: 0;
}
.log-label {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
}
.log-label time {
  margin-left: auto;
  color: var(--el-text-color-secondary);
  font-size: 11px;
}
.log-item p {
  margin: 10px 0 0;
  line-height: 24px;
  font-size: 13px;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
.chat-content {
  padding: 20px;
}
.detail-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 24px;
  gap: 12px;
  border-top: 1px solid var(--el-border-color-light);
  flex-shrink: 0;
}
.detail-footer > span {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
.detail-footer > div {
  flex-shrink: 0;
}
@media (max-width: 1000px) {
  .overview-grid {
    grid-template-columns: 1fr;
  }
  .overview-aside {
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-items: start;
  }
  .detail-heading p span {
    display: block;
    margin: 4px 0 0;
  }
}
@media (max-width: 700px) {
  :global(.el-drawer.order-detail-drawer) {
    top: 0;
    right: 0;
    width: 100vw !important;
    max-width: 100vw !important;
    height: 100%;
  }
  .detail-heading {
    padding: 18px;
  }
  .order-title h2 {
    font-size: 18px;
  }
  .detail-scroll {
    padding: 16px;
  }
  .detail-tabs {
    padding: 0 16px;
  }
  .detail-tabs :deep(.el-tabs__item) {
    padding: 0 12px;
    font-size: 12px;
  }
  .amount-strip {
    padding: 16px;
  }
  .amount-strip > div {
    padding: 0 10px;
  }
  .amount-strip--four {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    row-gap: 16px;
  }
  .amount-strip--four > div:nth-child(odd) {
    padding-left: 0;
    border-left: 0;
  }
  .amount-strip strong {
    font-size: 20px;
  }
  .two-column,
  .overview-aside,
  .people-grid {
    grid-template-columns: 1fr;
  }
  .detail-footer {
    padding: 14px 16px;
  }
  .detail-footer > span {
    max-width: 35%;
    font-size: 11px;
  }
  .detail-top-actions {
    gap: 10px;
  }
}
</style>
