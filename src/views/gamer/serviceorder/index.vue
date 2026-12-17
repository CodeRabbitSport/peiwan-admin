<script setup lang="ts">
import type { OrderAction, OrderRecord } from '../orders/orderTypes'

import { Download } from '@element-plus/icons-vue'
import { ElMessageBox } from 'element-plus'

import { OrderConversationApi } from '@/api/gamer/orderconversation'
import { ProductApi } from '@/api/gamer/product'
import type { ServiceOrder } from '@/api/gamer/serviceorder'
import {
  acceptOrder,
  ServiceOrder_auditOrderComplete,
  ServiceOrder_cancelAcceptOrder,
  ServiceOrder_getPollDigest,
  ServiceOrder_updateOrderRefunded,
  ServiceOrderApi,
  transferOrder,
} from '@/api/gamer/serviceorder'
import { useSmartPolling } from '@/hooks/web/useSmartPolling'
import type { LinkedOrderChatMessage, LinkedTenant } from '@/api/gamer/tenantOrder'
import { getEffectiveTenants, getLinkedOrderChat } from '@/api/gamer/tenantOrder'
import PaginationSelect from '@/components/PaginationSelect/index.vue'
import ResponsiveFold from '@/components/ResponsiveFold/index.vue'
import UserSelectInput from '@/components/UserSelectInput/index.vue'
import UserInfoPickerDialog from '@/components/UserSelectInput/UserInfoPickerDialog.vue'
import download from '@/utils/download'
import { formatDate } from '@/utils/formatTime'
import { isEmpty } from '@/utils/is'
import OrderSmsDialog from '@/views/gamer/components/OrderSmsDialog.vue'
import OrderConversationMessage from '@/views/gamer/orderconversationmessage/index.vue'

import OrderCompensationDialog from '../orders/OrderCompensationDialog.vue'
import OrderDetailDrawer from '../orders/OrderDetailDrawer.vue'
import OrderListTable from '../orders/OrderListTable.vue'
import OrderRejectCompleteDialog from '../orders/OrderRejectCompleteDialog.vue'
import OrderRemarkDialog from '../orders/OrderRemarkDialog.vue'
import UserInfoViewDialog from '../userinfo/UserInfoViewDialog.vue'

/** 用户订单 列表 */
defineOptions({ name: 'ServiceOrder' })

const detailRef = ref<InstanceType<typeof OrderDetailDrawer>>()
const remarkRef = ref<InstanceType<typeof OrderRemarkDialog>>()
const compensationRef = ref<InstanceType<typeof OrderCompensationDialog>>()
const rejectCompleteRef = ref<InstanceType<typeof OrderRejectCompleteDialog>>()
const message = useMessage() // 消息弹窗
const { t } = useI18n() // 国际化

const relatedTenants = ref<LinkedTenant[]>([])
const readonlyOrder = ref<ServiceOrder>()
const readonlyChat = ref<LinkedOrderChatMessage[]>([])
const chatLoading = shallowRef(false)
const chatPage = shallowRef(1)
const chatTotal = shallowRef(0)
const chatVisible = shallowRef(false)
async function loadLinkedChat() {
  if (!readonlyOrder.value) return
  chatLoading.value = true
  try {
    const data = await getLinkedOrderChat(readonlyOrder.value.id, chatPage.value)
    readonlyChat.value = data.list
    chatTotal.value = data.total
  }
  finally {
    chatLoading.value = false
  }
}
async function showLinkedChat(row?: ServiceOrder) {
  if (row) readonlyOrder.value = row
  chatPage.value = 1
  chatVisible.value = true
  await loadLinkedChat()
}

const loading = ref(true) // 列表的加载中
const list = ref<ServiceOrder[]>([]) // 列表的数据
const total = ref(0) // 列表的总页数
const queryParams = reactive<any>({
  tenantScope: 'all',
  orderTenantId: undefined,
  pageNo: 1,
  pageSize: 10,
  orderNo: undefined,
  orderRemark: undefined,
  isRepeated: undefined,
  userId: undefined,
  acceptorId: undefined,
  captainId: undefined,
  acceptTime: [],
  productId: undefined,
  productName: undefined,
  orderStatus: undefined,
  acceptorStatus: undefined,
  deadlineTime: [],
  startTime: [],
  completeTime: [],
  confirmTime: [],
  payStatus: undefined,
  payTime: [],
  payChannelCode: undefined,
  payOrderId: undefined,
  cancelTime: [],
  cancelUserId: undefined,
  refundApplyTime: [],
  refundAuditStatus: undefined,
  refundAuditTime: [],
  refundAuditUserId: undefined,
  refundTime: [],
  payRefundId: undefined,
  createTime: [],
})
const queryFormRef = ref() // 搜索的表单
const exportLoading = ref(false) // 导出的加载中
const smsDialogRef = ref<InstanceType<typeof OrderSmsDialog>>()
type EditableServiceOrder = ServiceOrder & { orderRemark?: string }

const selectedOrderStatus = ref<string | number | undefined>(undefined)
const orderStatusOptions = [
  { label: '待支付', value: 0 },
  { label: '进行中', value: 1 },
  { label: '已完成', value: 2 },
  { label: '已取消', value: 3 },
  { label: '退款中', value: 4 },
  { label: '已退款', value: 5 },
  { label: '存单中', value: 6 },
]
const payStatusOptions = [
  { label: '未支付', value: 0 },
  { label: '已支付', value: 1 },
  { label: '已退款', value: 2 },
]

const refundDialogVisible = ref(false)
const refundFormLoading = ref(false)
const refundForm = reactive<{ orderId?: number, auditStatus?: 1 | 2, auditReason?: string }>({})
const quickEditDialogVisible = ref(false)
const quickEditFormLoading = ref(false)
const quickEditForm = ref<any>({
  id: undefined,
  orderStatus: undefined,
  payStatus: undefined,
  orderRemark: '',
})

function openRefundDialog(row: any) {
  refundForm.orderId = row.id
  refundForm.auditStatus = undefined
  refundForm.auditReason = ''
  refundDialogVisible.value = true
}

async function submitRefundAudit() {
  if (!refundForm.orderId || !refundForm.auditStatus) return
  if (refundForm.auditStatus === 2 && !refundForm.auditReason?.trim()) {
    return message.warning('请填写拒绝原因')
  }
  refundFormLoading.value = true
  try {
    await ServiceOrderApi.auditRefund({
      orderId: refundForm.orderId,
      auditStatus: refundForm.auditStatus,
      auditReason: refundForm.auditStatus === 2 ? refundForm.auditReason?.trim() : undefined,
    })
    message.success('审核成功')
    refundDialogVisible.value = false
    await refreshAfterAction()
  }
  finally {
    refundFormLoading.value = false
  }
}

function resetQuickEditForm() {
  quickEditForm.value = {}
}

function openQuickEditDialog(row: EditableServiceOrder) {
  quickEditForm.value = {
    ...row,
    orderStatus: row.orderStatus ?? undefined,
    payStatus: row.payStatus ?? undefined,
    orderRemark: row.orderRemark || '',
  }
  quickEditDialogVisible.value = true
}

async function submitQuickEdit() {
  if (!quickEditForm.value.id) return
  quickEditFormLoading.value = true
  try {
    const payload: Partial<EditableServiceOrder> = {
      ...quickEditForm.value,
      orderStatus: quickEditForm.value.orderStatus,
      payStatus: quickEditForm.value.payStatus,
      orderRemark: quickEditForm.value.orderRemark,
    }
    await ServiceOrderApi.updateServiceOrder(payload as ServiceOrder)
    message.success('更新成功')
    quickEditDialogVisible.value = false
    await refreshAfterAction()
  }
  finally {
    quickEditFormLoading.value = false
  }
}

/** 查询列表；筛选变化或轮询重叠时只接收最后一次响应。 */
let listRequestSequence = 0
async function getList(haveLoading = true) {
  const sequence = ++listRequestSequence
  if (haveLoading) loading.value = true
  try {
    const data = await ServiceOrderApi.getServiceOrderPage({ ...queryParams })
    if (sequence !== listRequestSequence) return
    list.value = data.list || []
    total.value = data.total || 0
  }
  finally {
    if (sequence === listRequestSequence) loading.value = false
  }
}

/** 搜索按钮操作 */
function handleQuery() {
  queryParams.pageNo = 1
  getList()
}

function handleTenantScopeChange() {
  queryParams.orderTenantId = undefined
  handleQuery()
}

function handleStatusQuery(value: string | number | undefined) {
  handleOrderStatusFilterChange(value)
  handleQuery()
}

/** 重置按钮操作 */
function resetQuery() {
  queryFormRef.value.resetFields()
  selectedOrderStatus.value = undefined
  queryParams.orderStatus = undefined
  queryParams.acceptorStatus = undefined
  handleQuery()
}

/** 统一详情入口与操作分发，业务请求仍由各订单页面持有。 */
function openOrderDetail(row: OrderRecord) {
  void detailRef.value?.open(row)
}
async function refreshAfterAction() {
  await getList()
  await detailRef.value?.refresh()
}
async function handleOrderAction(action: OrderAction, row: OrderRecord) {
  if (row.canManageOrder === false && !['chat', 'voucher'].includes(action)) {
    message.warning('该订单由来源站管理，本站仅可查看')
    return
  }
  switch (action) {
    case 'remark':
      remarkRef.value?.open(row)
      break
    case 'edit':
      openQuickEditDialog(row as ServiceOrder)
      break
    case 'assign':
      openAssignPicker(row as ServiceOrder)
      break
    case 'transfer':
      openTransferPicker(row as ServiceOrder)
      break
    case 'chat':
      await openOrderConversationByOrderId(row as ServiceOrder)
      break
    case 'sms':
      void smsDialogRef.value?.open(row)
      break
    case 'complete':
      await handleAuditOrderComplete(row)
      break
    case 'rejectComplete':
      rejectCompleteRef.value?.open(row)
      break
    case 'compensation':
      compensationRef.value?.open(row)
      break
    case 'review':
      openRefundDialog(row)
      break
    case 'refund':
      await handleImmediateRefund(row)
      break
    case 'cancel':
      await handleCancelOrder(row)
      break
    case 'voucher':
      openVoucherPreview(row)
      break
    case 'delete':
      await handleDelete(row.id)
      break
  }
}

/** 删除按钮操作 */
async function handleDelete(id: number) {
  try {
    // 删除的二次确认
    await message.delConfirm()
    // 发起删除
    await ServiceOrderApi.deleteServiceOrder(id)
    await detailRef.value?.close()
    message.success(t('common.delSuccess'))
    // 刷新列表
    await refreshAfterAction()
  }
  catch {}
}
const checkedIds = ref<number[]>([])

/** 批量删除用户订单 */
async function handleDeleteBatch() {
  try {
    // 删除的二次确认
    await message.delConfirm()
    await ServiceOrderApi.deleteServiceOrderList(checkedIds.value)
    checkedIds.value = []
    message.success(t('common.delSuccess'))
    await refreshAfterAction()
  }
  catch {}
}

function handleRowCheckboxChange(records: ServiceOrder[]) {
  checkedIds.value = records.map(item => item.id)
}

function handleOrderStatusFilterChange(value: string | number | undefined) {
  selectedOrderStatus.value = value
  if (value === 'dispatching') {
    queryParams.orderStatus = 1
    queryParams.acceptorStatus = 0
  }
  else if (value === 'inProgress') {
    queryParams.orderStatus = 1
    queryParams.acceptorStatus = 1
  }
  else {
    queryParams.orderStatus = value as number | undefined
    queryParams.acceptorStatus = undefined
  }
}

/** 导出按钮操作 */
async function handleExport() {
  try {
    // 导出的二次确认
    await message.exportConfirm()
    // 发起导出
    exportLoading.value = true
    const data = await ServiceOrderApi.exportServiceOrder(queryParams)
    download.excel(data, '用户订单.xls')
  }
  catch {
  }
  finally {
    exportLoading.value = false
  }
}

// function formatRefundAuditStatus(value: number): any {
//   switch (value) {
//     case 1:
//       return { text: '审核通过', color: 'success' }
//     case 2:
//       return { text: '审核拒绝', color: 'danger' }
//     default:
//       return { text: '', color: 'primary' }
//   }
// }

// 用户信息弹窗
const userInfoDialogRef = ref()
function handleViewUserInfo(userId: number) {
  userInfoDialogRef.value.open(userId)
}

/** 初始化与激活期间的智能订单轮询：摘要未变跳过重查询 + 切屏暂停 + 在途防重 + 60s 有界兜底。 */
let activatedBefore = false
const orderPoller = useSmartPolling({
  intervalMs: 10000,
  fullFallbackMs: 60000,
  maxBackoffMs: 60000,
  fetchDigest: async () => {
    const res = await ServiceOrder_getPollDigest({
      tenantScope: queryParams.tenantScope,
      orderTenantId: queryParams.orderTenantId,
    })
    return res?.digest ?? null
  },
  task: async () => {
    await getList(false)
  },
})

onMounted(() => {
  getEffectiveTenants()
    .then((data) => {
      relatedTenants.value = data
    })
    .catch(() => {})
  void getList()
})
onActivated(() => {
  orderPoller.resetDigest()
  if (activatedBefore) void getList()
  activatedBefore = true
  orderPoller.start(false)
})
onDeactivated(() => {
  orderPoller.stop()
  listRequestSequence++
})

// 指定接单人
const assignPickerRef = ref<InstanceType<typeof UserInfoPickerDialog> | null>(null)
const currentPickerOrderId = ref<number | null>(null)
const currentPickerAction = ref<'assign' | 'transfer' | null>(null)

function openAssignPicker(row: ServiceOrder) {
  currentPickerOrderId.value = row.id
  currentPickerAction.value = 'assign'
  assignPickerRef.value?.open(undefined, row.categoryType, row.categoryId)
}

function openTransferPicker(row: ServiceOrder) {
  if (![1, 6].includes(row.orderStatus!)) {
    message.warning('仅订单状态为进行中或者存单时可转单')
    return
  }
  currentPickerOrderId.value = row.id
  currentPickerAction.value = 'transfer'
  assignPickerRef.value?.open(undefined, row.categoryType, row.categoryId)
}

async function handleAssignConfirm(user: any) {
  if (currentPickerOrderId.value == null || !currentPickerAction.value) return
  try {
    if (currentPickerAction.value === 'assign') {
      await acceptOrder({
        captchaVerification: undefined,
        orderId: currentPickerOrderId.value,
        teamId: undefined,
        remark: '指定接单人',
        userId: user.id,
      })
      message.success('指定接单人成功')
    }
    else {
      await transferOrder({
        orderId: currentPickerOrderId.value,
        userId: user.id,
      })
      message.success('转单成功')
    }
    await refreshAfterAction()
  }
  catch {
    message.error(currentPickerAction.value === 'assign' ? '指定接单人失败' : '转单失败')
  }
  finally {
    currentPickerOrderId.value = null
    currentPickerAction.value = null
  }
}

// 结单证明预览
const voucherPreviewVisible = ref(false)
const voucherPreviewUrl = ref('')
const voucherPreviewList = computed<string[]>(() => {
  try {
    const val = voucherPreviewUrl.value
    if (!val) return []
    const parsed = JSON.parse(val)
    return Array.isArray(parsed) ? parsed : typeof parsed === 'string' ? [parsed] : []
  }
  catch {
    return voucherPreviewUrl.value ? [voucherPreviewUrl.value] : []
  }
})
function openVoucherPreview(row: any) {
  const url = row?.completeVoucher
  if (!url) {
    return message.warning('暂无结单证明')
  }
  voucherPreviewUrl.value = url
  voucherPreviewVisible.value = true
}
async function handleImmediateRefund(row: any) {
  try {
    const { value } = await ElMessageBox.prompt('请输入退款原因', '提示', {
      inputPlaceholder: '请填写退款原因',
      inputValidator: (v: string) => !!v?.trim() || '请填写退款原因',
      confirmButtonText: '确认',
      cancelButtonText: '取消',
      type: 'warning',
    })
    const data: any = {}
    if (row?.id) data.orderId = row.id
    data.refundRemark = value.trim()
    await ServiceOrder_updateOrderRefunded(data)
    message.success('操作成功')
    await refreshAfterAction()
  }
  catch {}
}
async function handleCancelOrder(row: any) {
  try {
    await message.confirm('确认取消当前接单人的接单？订单将回到待接单状态。')
    const data: any = {}
    if (row?.id) data.orderId = row.id
    await ServiceOrder_cancelAcceptOrder(data)
    message.success('操作成功')
    await refreshAfterAction()
  }
  catch {}
}
async function handleAuditOrderComplete(row: any) {
  try {
    await message.confirm('确认完成该订单？')
    const params: any = {
      retoreToUnComplete: false,
    }
    if (row?.id) params.orderId = row.id
    await ServiceOrder_auditOrderComplete(params)
    message.success('操作成功')
    await refreshAfterAction()
  }
  catch {}
}

// 会话记录弹窗
const recordDialogVisible = ref(false)
const recordConversationId = ref<number | undefined>()
async function openOrderConversationByOrderId(row: ServiceOrder) {
  if (row.relatedOrder) {
    await showLinkedChat(row)
    return
  }
  const orderId = row.id
  try {
    const data: any = await OrderConversationApi.getOrderConversationPage({
      pageNo: 1,
      pageSize: 1,
      orderId,
    })
    const first = data?.list?.[0]
    if (!first) {
      message.warning('未找到该订单的会话记录')
      return
    }
    recordConversationId.value = first.id
    recordDialogVisible.value = true
  }
  catch {}
}
</script>

<template>
  <ContentWrap class="order-filters">
    <el-form ref="queryFormRef" :model="queryParams" :inline="true" label-width="80px" class="order-query-form" @submit.prevent="handleQuery">
      <ResponsiveFold>
        <el-form-item label="订单号" prop="orderNo">
          <el-input
            v-model="queryParams.orderNo"
            placeholder="请输入订单号" aria-label="订单号" clearable
            class="!w-[240px]"
            @keyup.enter="handleQuery"
          />
        </el-form-item>
        <el-form-item label="下单备注" prop="orderRemark">
          <el-input
            v-model="queryParams.orderRemark"
            placeholder="请输入下单备注" aria-label="下单备注" clearable
            class="!w-[240px]"
            @keyup.enter="handleQuery"
          />
        </el-form-item>
        <el-form-item label="用户ID" prop="userId">
          <UserSelectInput
            v-model="queryParams.userId"
            placeholder="请选择用户"
            @change="handleQuery"
          />
        </el-form-item>

        <el-form-item label="接单人ID" prop="captainId">
          <UserSelectInput
            v-model="queryParams.captainId"
            placeholder="请选择接单人"
            @change="handleQuery"
          />
        </el-form-item>
        <el-form-item label="订单状态" prop="orderStatus">
          <el-select
            v-model="selectedOrderStatus"
            placeholder="请选择订单状态"
            clearable
            class="!w-[240px]"
            @change="handleStatusQuery"
          >
            <el-option label="待支付" :value="0" />
            <el-option label="派单中" value="dispatching" />
            <el-option label="进行中" value="inProgress" />
            <el-option label="已完成" :value="2" />
            <el-option label="已取消" :value="3" />
            <el-option label="退款中" :value="4" />
            <el-option label="已退款" :value="5" />
            <el-option label="存单中" :value="6" />
          </el-select>
        </el-form-item>
        <el-form-item label="支付状态" prop="payStatus">
          <el-select
            v-model="queryParams.payStatus"
            placeholder="请选择支付状态"
            clearable
            class="!w-[240px]"
          >
            <el-option label="未支付" :value="0" />
            <el-option label="已支付" :value="1" />
            <el-option label="已退款" :value="2" />
          </el-select>
        </el-form-item>
        <el-form-item label="订单范围" prop="tenantScope">
          <el-select v-model="queryParams.tenantScope" class="!w-[240px]" @change="handleTenantScopeChange">
            <el-option label="本站" value="local" /><el-option label="关联的租户" value="related" /><el-option label="本站及关联" value="all" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="queryParams.tenantScope !== 'local'" label="来源租户" prop="orderTenantId">
          <el-select v-model="queryParams.orderTenantId" clearable class="!w-[240px]" @change="handleQuery">
            <el-option v-for="tenant in relatedTenants" :key="tenant.id" :label="tenant.name" :value="tenant.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="商品名称" prop="productName">
          <PaginationSelect
            v-model="queryParams.productName"
            placeholder="请选择商品名称"
            clearable
            filterable
            search-key="productTitle"
            :api="ProductApi.getProductPage"
            label-key="productTitle"
            value-key="productTitle"
            :page-size="10"
            width="240px"
            @change="handleQuery"
          />
        </el-form-item>
        <el-form-item label="是否复购" prop="isRepeated">
          <el-select
            v-model="queryParams.isRepeated"
            placeholder="请选择复购状态"
            clearable
            class="!w-[240px]"
          >
            <el-option label="是" :value="true" />
            <el-option label="否" :value="false" />
          </el-select>
        </el-form-item>
        <el-form-item label="退款状态" prop="refundAuditStatus">
          <el-select
            v-model="queryParams.refundAuditStatus"
            placeholder="请选择退款审核状态"
            clearable
            class="!w-[240px]"
          >
            <el-option label="审核通过" :value="1" />
            <el-option label="审核拒绝" :value="2" />
          </el-select>
        </el-form-item>
        <el-form-item label="创建时间" prop="createTime">
          <el-date-picker
            v-model="queryParams.createTime"
            value-format="YYYY-MM-DD HH:mm:ss"
            format="YYYY-MM-DD HH:mm:ss"
            type="daterange"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            :default-time="[new Date('1 00:00:00'), new Date('1 23:59:59')]"
            class="!w-[380px]"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="handleQuery">
            <Icon icon="ep:search" class="mr-1" />查询
          </el-button><el-button @click="resetQuery">
            重置
          </el-button><el-button v-hasPermi="['gamer:service-order:export']" :loading="exportLoading" @click="handleExport">
            <el-icon class="mr-1">
              <Download />
            </el-icon>导出
          </el-button>
        </el-form-item>
      </ResponsiveFold>
    </el-form>
  </ContentWrap>

  <OrderListTable
    type="fighter"
    :rows="list"
    :loading="loading"
    :total="total"
    @detail="openOrderDetail"
    @action="handleOrderAction"
    @user="handleViewUserInfo"
    @selection="handleRowCheckboxChange"
  >
    <template #toolbar>
      <el-button
        v-hasPermi="['gamer:service-order:delete']"
        type="danger"
        plain
        size="small"
        :disabled="isEmpty(checkedIds)"
        @click="handleDeleteBatch"
      >
        批量删除
      </el-button>
    </template>
    <template #pagination>
      <Pagination
        v-model:page="queryParams.pageNo"
        v-model:limit="queryParams.pageSize"
        :total="total"
        @pagination="getList"
      />
    </template>
  </OrderListTable>
  <OrderDetailDrawer
    ref="detailRef"
    type="fighter"
    :orders="list"
    @action="handleOrderAction"
    @user="handleViewUserInfo"
    @success="getList"
  />

  <OrderRemarkDialog ref="remarkRef" type="fighter" @success="refreshAfterAction" />
  <OrderCompensationDialog ref="compensationRef" type="fighter" @success="refreshAfterAction" />
  <OrderRejectCompleteDialog ref="rejectCompleteRef" type="fighter" @success="refreshAfterAction" />
  <OrderSmsDialog ref="smsDialogRef" />

  <!-- 指定接单人弹窗 -->
  <UserInfoPickerDialog ref="assignPickerRef" @confirm="handleAssignConfirm" />

  <!-- 退款审核弹窗 -->
  <Dialog v-model="refundDialogVisible" title="退款审核" width="480px">
    <el-form v-loading="refundFormLoading" :model="refundForm" label-width="80px">
      <el-form-item label="审核">
        <el-radio-group v-model="refundForm.auditStatus">
          <el-radio :value="1">
            通过
          </el-radio>
          <el-radio :value="2">
            拒绝
          </el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item v-if="refundForm.auditStatus === 2" label="拒绝原因">
        <el-input v-model="refundForm.auditReason" type="textarea" placeholder="请输入拒绝原因" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="refundDialogVisible = false">
        取 消
      </el-button>
      <el-button
        type="primary"
        :disabled="
          !refundForm.auditStatus || (refundForm.auditStatus === 2 && !refundForm.auditReason?.trim())
        "
        @click="submitRefundAudit"
      >
        确 定
      </el-button>
    </template>
  </Dialog>

  <!-- 快速编辑弹窗 -->
  <Dialog
    v-model="quickEditDialogVisible"
    title="编辑订单"
    width="480px"
    @closed="resetQuickEditForm"
  >
    <el-form :model="quickEditForm" label-width="100px">
      <el-form-item label="订单状态">
        <el-select v-model="quickEditForm.orderStatus" placeholder="请选择订单状态" clearable>
          <el-option
            v-for="item in orderStatusOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="支付状态">
        <el-select v-model="quickEditForm.payStatus" placeholder="请选择支付状态" clearable>
          <el-option
            v-for="item in payStatusOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="订单备注">
        <el-input
          v-model="quickEditForm.orderRemark"
          type="textarea"
          placeholder="请输入订单备注"
          :rows="3"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="quickEditDialogVisible = false">
        取 消
      </el-button>
      <el-button
        type="primary"
        :loading="quickEditFormLoading"
        :disabled="!quickEditForm.id"
        @click="submitQuickEdit"
      >
        确 定
      </el-button>
    </template>
  </Dialog>

  <!-- 会话记录弹窗 -->
  <el-dialog v-model="recordDialogVisible" title="会话记录" width="80%">
    <OrderConversationMessage :embed="true" :conversation-id="recordConversationId" />
  </el-dialog>

  <!-- 结单证明预览 -->
  <Dialog v-model="voucherPreviewVisible" title="结单证明" align-center width="80vw">
    <div class="flex items-center justify-center">
      <div v-if="voucherPreviewList.length" class="relative w-full">
        <div
          class="absolute right-2 top-2 z-1000 rounded px-2 py-1 text-xs text-white"
          style="background: rgba(0, 0, 0, 0.5)"
        >
          共 {{ voucherPreviewList.length }} 张
        </div>
        <el-carousel height="70vh" indicator-position="outside" arrow="hover" :autoplay="false">
          <el-carousel-item v-for="(img, idx) in voucherPreviewList" :key="idx">
            <div class="h-full flex items-center justify-center">
              <el-image
                :src="img"
                :preview-src-list="voucherPreviewList"
                :initial-index="idx"
                fit="contain"
                class="h-full"
                preview-teleported
              />
            </div>
          </el-carousel-item>
        </el-carousel>
      </div>
    </div>
  </Dialog>

  <!-- 用户信息查看弹窗 -->
  <UserInfoViewDialog ref="userInfoDialogRef" />
  <Dialog v-model="chatVisible" title="关联订单聊天记录（只读）" width="720px">
    <div v-loading="chatLoading">
      <el-empty v-if="!readonlyChat.length" description="暂无聊天记录" />
      <div v-for="item in readonlyChat" :key="item.id" class="mb-4 border-b pb-3">
        <div class="mb-1 text-gray-400">
          {{ item.senderName }} · {{ formatDate(new Date(item.createTime)) }}
        </div>
        <div class="whitespace-pre-wrap break-all">
          {{ item.messageContent }}
        </div>
        <el-link v-if="item.fileUrl" :href="item.fileUrl" target="_blank" type="primary">
          查看附件
        </el-link>
      </div>
      <Pagination
        v-model:page="chatPage"
        :limit="20"
        :total="chatTotal"
        @pagination="loadLinkedChat"
      />
    </div>
  </Dialog>
</template>

<style scoped>
.order-query-form :deep(.el-form-item) {
  margin-right: 16px;
  margin-bottom: 16px;
}
.order-query-form :deep(.el-form-item:last-child) {
  margin-right: 0;
}
</style>
