<script setup lang="ts">
import type { Gift } from '@/api/gamer/gift'
import { GiftApi } from '@/api/gamer/gift'
import type { GiftOrder } from '@/api/gamer/giftorder'
import { GiftOrderApi } from '@/api/gamer/giftorder'
import SummaryCard from '@/components/SummaryCard/index.vue'
import { fenToYuan } from '@/utils'
import { dateFormatter, formatDate } from '@/utils/formatTime'

import GiftConfigList from '../gift/index.vue'
import GiftOrderForm from './GiftOrderForm.vue'
import GiftOrderRefundDialog from './GiftOrderRefundDialog.vue'

/** 礼物赠送订单 列表 */
defineOptions({ name: 'GiftOrder' })

// const message = useMessage() // 消息弹窗
// const { t } = useI18n() // 国际化

const loading = ref(true) // 列表的加载中
const list = ref<GiftOrder[]>([]) // 列表的数据
const total = ref(0) // 列表的总页数
const giftList = ref<Gift[]>([]) // 礼物列表
const paymentStatuses = [
  { value: 0, label: '未支付', type: 'info' },
  { value: 10, label: '已支付', type: 'success' },
  { value: 2, label: '已退款', type: 'warning' },
  { value: 30, label: '已关闭', type: 'danger' },
] as const

function paymentStatus(status?: number) {
  const value = status === 1 ? 10 : status === 20 ? 2 : status
  return paymentStatuses.find(item => item.value === value) || { label: '未知状态', type: 'info' as const }
}

const refundStatuses = [
  { value: -1, label: '未申请', type: 'info' },
  { value: 0, label: '退款中', type: 'warning' },
  { value: 10, label: '已退款', type: 'success' },
  { value: 20, label: '退款失败', type: 'danger' },
] as const
const refundVisible = shallowRef(false)
const refundOrder = shallowRef<GiftOrder | null>(null)

function refundStatus(order: GiftOrder) {
  const value = [2, 20].includes(Number(order.payStatus)) || order.refundStatus === 10
    ? 10
    : order.refundStatus === 20 ? 20 : order.refundApplyTime || order.payRefundId ? 0 : -1
  return refundStatuses.find(item => item.value === value)!
}

function canRefund(order: GiftOrder) {
  return [1, 10].includes(Number(order.payStatus)) && [-1, 20].includes(refundStatus(order).value)
}

function openRefund(order: GiftOrder) {
  refundOrder.value = order
  refundVisible.value = true
}

const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  orderNo: undefined,
  senderId: undefined,
  receiverId: undefined,
  giftId: undefined,
  payStatus: undefined as number | undefined,
  payChannelCode: undefined,
  payOrderId: undefined,
  refundStatus: undefined as number | undefined,
  payRefundId: undefined,
  bizType: undefined,
  createTime: [],
})
const queryFormRef = ref() // 搜索的表单
// const exportLoading = ref(false) // 导出的加载中

/** 获取礼物列表 */
async function getGiftList() {
  try {
    const data = await GiftApi.getGiftPage({ pageNo: 1, pageSize: 100, status: true })
    giftList.value = data.list
  }
  catch {
    giftList.value = []
  }
}

/** 查询列表 */
async function getList() {
  loading.value = true
  try {
    const data = await GiftOrderApi.getGiftOrderPage(queryParams)
    list.value = data.list
    total.value = data.total
  }
  finally {
    loading.value = false
  }
}

/** 搜索按钮操作 */
function handleQuery() {
  queryParams.pageNo = 1
  getList()
}

/** 重置按钮操作 */
function resetQuery() {
  queryFormRef.value.resetFields()
  handleQuery()
}

/** 添加/修改操作 */
const formRef = ref()
// function openForm(type: string, id?: number) {
//   formRef.value.open(type, id)
// }

/** 删除按钮操作 */
// async function handleDelete(id: number) {
//   try {
//     // 删除的二次确认
//     await message.delConfirm()
//     // 发起删除
//     await GiftOrderApi.deleteGiftOrder(id)
//     message.success(t('common.delSuccess'))
//     // 刷新列表
//     await getList()
//   }
//   catch {}
// }
const checkedIds = ref<number[]>([])
const giftConfigDrawerVisible = shallowRef(false)

const giftPageStats = computed(() => {
  let paidFen = 0
  let feeFen = 0
  let refundFen = 0
  for (const row of list.value) {
    if ([1, 10].includes(Number(row.payStatus))) {
      paidFen += Number(row.actualAmount || 0)
      feeFen += Number(row.platformFee || 0)
    }
    if (refundStatus(row).value === 10) {
      refundFen += Number(row.refundAmount || row.actualAmount || 0)
    }
  }
  return {
    paidYuan: Number(fenToYuan(paidFen)),
    feeYuan: Number(fenToYuan(feeFen)),
    refundYuan: Number(fenToYuan(refundFen)),
  }
})

/** 批量删除礼物赠送订单 */
// async function handleDeleteBatch() {
//   try {
//     // 删除的二次确认
//     await message.delConfirm()
//     await GiftOrderApi.deleteGiftOrderList(checkedIds.value)
//     checkedIds.value = []
//     message.success(t('common.delSuccess'))
//     await getList()
//   }
//   catch {}
// }

function handleRowCheckboxChange(records: GiftOrder[]) {
  checkedIds.value = records.map(item => item.id!)
}

/** 导出按钮操作 */
// async function handleExport() {
//   try {
//     // 导出的二次确认
//     await message.exportConfirm()
//     // 发起导出
//     exportLoading.value = true
//     const data = await GiftOrderApi.exportGiftOrder(queryParams)
//     download.excel(data, '礼物赠送订单.xls')
//   }
//   catch {
//   }
//   finally {
//     exportLoading.value = false
//   }
// }

/** 初始化 */
onMounted(() => {
  getGiftList()
  getList()
})
</script>

<template>
  <!-- 财务礼物打赏页保留 4 格 KPI 汇总条 -->
  <el-row :gutter="14" class="mb-2">
    <el-col :xs="24" :sm="12" :lg="6" class="mb-3">
      <el-card shadow="never" :loading="loading">
        <SummaryCard
          title="打赏订单总数"
          icon="ep:present"
          icon-color="bg-blue-50"
          icon-bg-color="text-blue-600"
          :value="total"
          suffix=" 笔"
        />
      </el-card>
    </el-col>
    <el-col :xs="24" :sm="12" :lg="6" class="mb-3">
      <el-card shadow="never" :loading="loading">
        <SummaryCard
          title="本页已支付打赏"
          icon="ep:money"
          icon-color="bg-emerald-50"
          icon-bg-color="text-emerald-600"
          prefix="¥ "
          :decimals="2"
          :value="giftPageStats.paidYuan"
        />
      </el-card>
    </el-col>
    <el-col :xs="24" :sm="12" :lg="6" class="mb-3">
      <el-card shadow="never" :loading="loading">
        <SummaryCard
          title="本页平台抽成"
          icon="ep:trend-charts"
          icon-color="bg-amber-50"
          icon-bg-color="text-amber-600"
          prefix="¥ "
          :decimals="2"
          :value="giftPageStats.feeYuan"
        />
      </el-card>
    </el-col>
    <el-col :xs="24" :sm="12" :lg="6" class="mb-3">
      <el-card shadow="never" :loading="loading">
        <SummaryCard
          title="本页已退打赏"
          icon="ep:refresh-left"
          icon-color="bg-rose-50"
          icon-bg-color="text-rose-600"
          prefix="¥ "
          :decimals="2"
          :value="giftPageStats.refundYuan"
        />
      </el-card>
    </el-col>
  </el-row>

  <ContentWrap>
    <!-- 搜索工作栏 -->
    <el-form
      ref="queryFormRef"
      class="-mb-[15px]"
      :model="queryParams"
      :inline="true"
      label-width="68px"
    >
      <el-form-item label="赠送人" prop="senderId">
        <UserSelectInput
          v-model="queryParams.senderId"
          placeholder="请选择用户"
          @change="handleQuery"
        />
      </el-form-item>
      <el-form-item label="被赠送人" prop="receiverId" label-width="100px">
        <UserSelectInput
          v-model="queryParams.receiverId"
          placeholder="请选择用户"
          @change="handleQuery"
        />
      </el-form-item>
      <el-form-item label="礼物" prop="giftId">
        <el-select
          v-model="queryParams.giftId"
          placeholder="请选择礼物"
          clearable
          class="!w-[240px]"
        >
          <el-option
            v-for="gift in giftList"
            :key="gift.id"
            :label="gift.giftName"
            :value="gift.id"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="支付状态" prop="payStatus">
        <el-select
          v-model="queryParams.payStatus"
          placeholder="全部支付状态"
          clearable
          class="!w-[180px]"
          @change="handleQuery"
        >
          <el-option
            v-for="status in paymentStatuses"
            :key="status.value"
            :label="status.label"
            :value="status.value"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="退款状态" prop="refundStatus">
        <el-select v-model="queryParams.refundStatus" placeholder="全部退款状态" clearable class="!w-[180px]" @change="handleQuery">
          <el-option v-for="status in refundStatuses" :key="status.value" :label="status.label" :value="status.value" />
        </el-select>
      </el-form-item>

      <el-form-item>
        <el-button type="primary" @click="handleQuery">
          <Icon icon="ep:search" class="mr-[5px]" /> 搜索
        </el-button>
        <el-button @click="resetQuery">
          <Icon icon="ep:refresh" class="mr-[5px]" /> 重置
        </el-button>
        <el-button type="primary" plain @click="giftConfigDrawerVisible = true">
          <Icon icon="ep:present" class="mr-[5px]" /> 礼物与分成配置
        </el-button>
      </el-form-item>
    </el-form>
  </ContentWrap>

  <!-- 列表 -->
  <ContentWrap>
    <el-table
      v-loading="loading"
      row-key="id"
      :data="list"
      :stripe="true"
      :show-overflow-tooltip="true"
      @selection-change="handleRowCheckboxChange"
    >
      <el-table-column type="selection" width="55" />
      <el-table-column label="ID" align="center" prop="id" />
      <el-table-column label="订单编号" align="center" prop="orderNo" />
      <el-table-column label="支付状态" align="center" prop="payStatus" width="110">
        <template #default="{ row }">
          <el-tag :type="paymentStatus(row.payStatus).type">
            {{ paymentStatus(row.payStatus).label }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="退款信息" align="center" width="190">
        <template #default="{ row }">
          <el-tag :type="refundStatus(row).type">
            {{ refundStatus(row).label }}
          </el-tag>
          <template v-if="refundStatus(row).value !== -1">
            <div class="mt-[4px] text-[12px]">
              已退 {{ fenToYuan(row.refundAmount || 0) }}元
            </div>
            <div v-if="row.refundTime" class="text-[12px]">
              {{ formatDate(new Date(row.refundTime)) }}
            </div>
            <div v-if="row.refundApplyReason" class="text-[12px]">
              原因：{{ row.refundApplyReason }}
            </div>
          </template>
        </template>
      </el-table-column>
      <el-table-column label="赠送人ID" align="center" prop="senderId" />
      <el-table-column label="赠送人昵称" align="center" prop="senderNickname" width="120px" />
      <el-table-column label="被赠送人ID" align="center" prop="receiverId" width="120px" />
      <el-table-column label="被赠送人昵称" align="center" prop="receiverNickname" width="120px" />
      <!-- <el-table-column label="礼物ID" align="center" prop="giftId" /> -->
      <el-table-column label="礼物名称" align="center" prop="giftName" />
      <el-table-column label="礼物图片" align="center" prop="giftImage">
        <template #default="scope">
          <!-- 图片类型 -->
          <el-image
            :src="scope.row.giftImage"
            :preview-src-list="[scope.row.giftImage]"
            fit="cover"
            style="width: 60px; height: 60px; border-radius: 6px;"
            preview-teleported
          />
        </template>
      </el-table-column>
      <el-table-column label="抽成(%)" align="center" prop="giftRate" />
      <el-table-column label="数量" align="center" prop="quantity" />
      <el-table-column label="金额信息" align="center" min-width="180px">
        <template #default="scope">
          <div style="line-height: 1.8;">
            <div>总金额: {{ fenToYuan(scope.row.totalAmount) }}</div>
            <!-- <div>优惠金额: {{ fenToYuan(scope.row.couponAmount) }}</div> -->
            <div>{{ [1, 2, 10, 20].includes(scope.row.payStatus) ? '实付' : '应付' }}: {{ fenToYuan(scope.row.actualAmount) }}</div>
            <div>抽成: {{ fenToYuan(scope.row.platformFee) }}</div>
          </div>
        </template>
      </el-table-column>

      <el-table-column
        label="创建时间"
        align="center"
        prop="createTime"
        :formatter="dateFormatter"
        width="180px"
      />
      <el-table-column label="操作" fixed="right" align="center" width="115">
        <template #default="{ row }">
          <el-button v-if="canRefund(row)" v-hasPermi="['gamer:gift-order:refund']" link type="danger" @click="openRefund(row)">
            {{ refundStatus(row).value === 20 ? '重试退款' : '退款' }}
          </el-button>
          <span v-else>{{ refundStatus(row).value === 0 ? '退款处理中' : '—' }}</span>
        </template>
      </el-table-column>
      <!-- <el-table-column label="操作" align="center" min-width="120px">
        <template #default="scope">
          <el-button
            v-hasPermi="['gamer:gift-order:update']"
            link
            type="primary"
            @click="openForm('update', scope.row.id)"
          >
            编辑
          </el-button>
          <el-button
            v-hasPermi="['gamer:gift-order:delete']"
            link
            type="danger"
            @click="handleDelete(scope.row.id)"
          >
            删除
          </el-button>
        </template>
      </el-table-column> -->
    </el-table>
    <!-- 分页 -->
    <Pagination
      v-model:page="queryParams.pageNo"
      v-model:limit="queryParams.pageSize"
      :total="total"
      @pagination="getList"
    />
  </ContentWrap>

  <!-- 表单弹窗：添加/修改 -->
  <GiftOrderForm ref="formRef" @success="getList" />
  <GiftOrderRefundDialog v-model="refundVisible" :order="refundOrder" @success="getList" />

  <!-- 顶角收编的礼物与抽成配置抽屉 -->
  <el-drawer
    v-model="giftConfigDrawerVisible"
    title="礼物池与平台抽成配置"
    size="80%"
    destroy-on-close
    append-to-body
    @closed="getGiftList"
  >
    <GiftConfigList />
  </el-drawer>
</template>
