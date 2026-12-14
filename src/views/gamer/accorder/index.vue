<script setup lang="ts">
import type { OrderAction, OrderRecord } from '../orders/orderTypes'

import { Download } from '@element-plus/icons-vue'
import { ElMessageBox } from 'element-plus'

import type { AccOrder, AccOrderAcceptor } from '@/api/gamer/accorder'
import {
  AccOrder_acceptOrder,
  AccOrder_auditOrderComplete,
  AccOrder_cancelAcceptOrder,
  AccOrder_transferOrder,
  AccOrder_updateOrderRefunded,
  AccOrderApi,
} from '@/api/gamer/accorder'
import { AccOrderConversationApi } from '@/api/gamer/accorderconversation'
import { UserInfoApi } from '@/api/gamer/userinfo'
import ResponsiveFold from '@/components/ResponsiveFold/index.vue'
import UserSelectInput from '@/components/UserSelectInput/index.vue'
import UserInfoPickerDialog from '@/components/UserSelectInput/UserInfoPickerDialog.vue'
import UserMultiSelectInput from '@/components/UserSelectInput/UserMultiSelectInput.vue'
import download from '@/utils/download'
import AccOrderConversationMessage from '@/views/gamer/accorderconversationmessage/index.vue'
import OrderSmsDialog from '@/views/gamer/components/OrderSmsDialog.vue'

import OrderDetailDrawer from '../orders/OrderDetailDrawer.vue'
import OrderListTable from '../orders/OrderListTable.vue'
import OrderRejectCompleteDialog from '../orders/OrderRejectCompleteDialog.vue'
import OrderRemarkDialog from '../orders/OrderRemarkDialog.vue'
import UserInfoViewDialog from '../userinfo/UserInfoViewDialog.vue'

/** 用户陪玩订单 列表 */
defineOptions({ name: 'AccOrder' })

const detailRef = ref<InstanceType<typeof OrderDetailDrawer>>()
const remarkRef = ref<InstanceType<typeof OrderRemarkDialog>>()
const rejectCompleteRef = ref<InstanceType<typeof OrderRejectCompleteDialog>>()
const message = useMessage() // 消息弹窗
const { t } = useI18n() // 国际化

const loading = ref(true) // 列表的加载中
const list = ref<AccOrder[]>([]) // 列表的数据
const total = ref(0) // 列表的总页数
const queryParams = reactive<any>({
  pageNo: 1,
  pageSize: 10,
  orderNo: undefined,
  orderRemark: undefined,
  isRepeated: undefined,
  userId: undefined,
  captainId: undefined,
  categoryId: undefined,
  levelDecided: undefined,
  orderStatus: undefined,
  acceptorStatus: undefined,
  payStatus: undefined,
  refundAuditStatus: undefined,
  createTime: [],
})
const queryFormRef = ref() // 搜索的表单
const exportLoading = ref(false) // 导出的加载中
const smsDialogRef = ref<InstanceType<typeof OrderSmsDialog>>()
const selectedOrderStatus = ref<string | number | undefined>(undefined)
const acceptorUserMap = ref<Record<number, any>>({})

type AccOrderWithAcceptor = AccOrder & {
  captainAvatar?: string
  captainNickname?: string
  captainMobile?: string
}

const displayList = computed(() => list.value.map(normalizeAccOrderAcceptor))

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
    await AccOrderApi.auditRefund({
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

function openQuickEditDialog(row: AccOrder) {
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
    await AccOrderApi.updateAccOrder(quickEditForm.value as AccOrder)
    message.success('更新成功')
    quickEditDialogVisible.value = false
    await refreshAfterAction()
  }
  finally {
    quickEditFormLoading.value = false
  }
}

function getAcceptorUserId(row: AccOrder): number | undefined {
  const acceptor = Array.isArray(row.acceptorList) ? row.acceptorList[0] : undefined
  return acceptor?.acceptorId || row.captainId
}

function normalizeAccOrderAcceptor(row: AccOrder): AccOrder {
  if (Array.isArray(row.acceptorList) && row.acceptorList.length) return row

  const userId = getAcceptorUserId(row)
  if (!userId) return row

  const userInfo = acceptorUserMap.value[userId]
  const rowWithAcceptor = row as AccOrderWithAcceptor
  const acceptor: AccOrderAcceptor = {
    id: userId,
    orderId: row.id,
    acceptorId: userId,
    avatar: rowWithAcceptor.captainAvatar || userInfo?.avatar,
    nickname: rowWithAcceptor.captainNickname || userInfo?.nickname,
    mobile: rowWithAcceptor.captainMobile || userInfo?.mobile || userInfo?.phone,
    confirmTime: row.acceptConfirmTime,
    completeTime: row.completeTime,
    acceptorAmount: row.acceptorAmount,
  }

  return {
    ...row,
    acceptorList: [acceptor],
  }
}

async function fillAcceptorUserMap(rows: AccOrder[]) {
  const ids = Array.from(
    new Set(
      rows
        .filter(row => !Array.isArray(row.acceptorList) || row.acceptorList.length === 0)
        .map(getAcceptorUserId)
        .filter((id): id is number => id != null),
    ),
  ).filter(id => !acceptorUserMap.value[id])

  if (!ids.length) return

  const users = await Promise.all(
    ids.map(async (id) => {
      try {
        const data = await UserInfoApi.getUserInfoPage({ pageNo: 1, pageSize: 1, id })
        return [id, data?.list?.[0]] as const
      }
      catch {
        return [id, null] as const
      }
    }),
  )

  acceptorUserMap.value = {
    ...acceptorUserMap.value,
    ...Object.fromEntries(users.filter(([, user]) => !!user)),
  }
}

/** 查询列表，丢弃较早筛选条件产生的迟到响应。 */
let listRequestSequence = 0
async function getList() {
  const sequence = ++listRequestSequence
  loading.value = true
  try {
    const data = await AccOrderApi.getAccOrderPage({ ...queryParams })
    if (sequence !== listRequestSequence) return
    list.value = data.list || []
    total.value = data.total || 0
    await fillAcceptorUserMap(data.list || [])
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
      openQuickEditDialog(row as AccOrder)
      break
    case 'assign':
      openAssignPicker(row as AccOrder)
      break
    case 'transfer':
      openTransferPicker(row as AccOrder)
      break
    case 'chat':
      await openAccOrderConversationByOrderId(row.id)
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
  }
}

/** 删除按钮操作 */
// async function handleDelete(id: number) {
//   try {
//     // 删除的二次确认
//     await message.delConfirm()
//     // 发起删除
//     await AccOrderApi.deleteAccOrder(id)
//     message.success(t('common.delSuccess'))
//     // 刷新列表
//     await refreshAfterAction()
//   }
//   catch { }
// }
const checkedIds = ref<number[]>([])

/** 批量删除用户陪玩订单 */
async function _handleDeleteBatch() {
  try {
    // 删除的二次确认
    await message.delConfirm()
    await AccOrderApi.deleteAccOrderList(checkedIds.value)
    checkedIds.value = []
    message.success(t('common.delSuccess'))
    await refreshAfterAction()
  }
  catch {}
}

function handleRowCheckboxChange(records: AccOrder[]) {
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
    const data = await AccOrderApi.exportAccOrder(queryParams)
    download.excel(data, '用户陪玩订单.xls')
  }
  catch {
  }
  finally {
    exportLoading.value = false
  }
}

// 用户信息弹窗
const userInfoDialogRef = ref()
function handleViewUserInfo(userId: number) {
  userInfoDialogRef.value.open(userId)
}

/** 初始化 */
let activatedBefore = false
onMounted(() => {
  void getList()
})
onActivated(() => {
  if (activatedBefore) void getList()
  activatedBefore = true
})
onDeactivated(() => {
  listRequestSequence++
})

// 指定接单人 / 转单
const assignPickerRef = ref<InstanceType<typeof UserInfoPickerDialog> | null>(null)
const currentPickerOrderId = ref<number | null>(null)
const currentPickerAction = ref<'assign' | 'transfer' | null>(null)

function openAssignPicker(row: AccOrder) {
  currentPickerOrderId.value = row.id
  currentPickerAction.value = 'assign'
  // categoryType=1 代表陪玩
  assignPickerRef.value?.open(undefined, 1, row.categoryId)
}

function openTransferPicker(row: AccOrder) {
  if (![1, 6].includes(row.orderStatus!)) {
    message.warning('仅订单状态为进行中或者存单时可转单')
    return
  }
  currentPickerOrderId.value = row.id
  currentPickerAction.value = 'transfer'
  // categoryType=1 代表陪玩
  assignPickerRef.value?.open(undefined, 1, row.categoryId)
}

async function handleAssignConfirm(user: any) {
  if (currentPickerOrderId.value == null || !currentPickerAction.value) return
  try {
    if (currentPickerAction.value === 'assign') {
      await AccOrder_acceptOrder({
        captchaVerification: undefined,
        orderId: currentPickerOrderId.value,
        teamId: undefined,
        remark: '指定接单人',
        userId: user.id,
      })
      message.success('指定接单人成功')
    }
    else {
      await AccOrder_transferOrder({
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
    await AccOrder_updateOrderRefunded(data)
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
    await AccOrder_cancelAcceptOrder(data)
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
    await AccOrder_auditOrderComplete(params)
    message.success('操作成功')
    await refreshAfterAction()
  }
  catch {}
}

// 会话记录弹窗（陪玩订单）
const recordDialogVisible = ref(false)
const recordConversationId = ref<number | undefined>()
async function openAccOrderConversationByOrderId(orderId: number) {
  try {
    const data: any = await AccOrderConversationApi.getAccOrderConversationPage({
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
          <UserMultiSelectInput
            v-model="queryParams.userId"
            :multiple="false"
            placeholder="请选择用户"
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
        <el-form-item label="接单人" prop="captainId">
          <UserSelectInput
            v-model="queryParams.captainId"
            placeholder="请选择接单人"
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
            <el-option label="待审核" :value="0" />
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
          </el-button><el-button v-hasPermi="['gamer:acc-order:export']" :loading="exportLoading" @click="handleExport">
            <el-icon class="mr-1">
              <Download />
            </el-icon>导出
          </el-button>
        </el-form-item>
      </ResponsiveFold>
    </el-form>
  </ContentWrap>

  <OrderListTable
    type="companion"
    :rows="displayList"
    :loading="loading"
    :total="total"
    @detail="openOrderDetail"
    @action="handleOrderAction"
    @user="handleViewUserInfo"
    @selection="handleRowCheckboxChange"
  >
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
    type="companion"
    :orders="displayList"
    @action="handleOrderAction"
    @user="handleViewUserInfo"
    @success="getList"
  />

  <!-- 指定接单人弹窗 -->
  <UserInfoPickerDialog ref="assignPickerRef" @confirm="handleAssignConfirm" />
  <OrderRemarkDialog ref="remarkRef" type="companion" @success="refreshAfterAction" />
  <OrderRejectCompleteDialog ref="rejectCompleteRef" type="companion" @success="refreshAfterAction" />
  <OrderSmsDialog ref="smsDialogRef" />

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
  <el-dialog v-model="recordDialogVisible" title="会话记录" width="80%" destroy-on-close>
    <AccOrderConversationMessage :embed="true" :conversation-id="recordConversationId" />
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
