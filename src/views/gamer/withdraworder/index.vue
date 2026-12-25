<script setup lang="ts">
import { Download } from '@element-plus/icons-vue'

import type { WithdrawOrder } from '@/api/gamer/withdraworder'
import { WithdrawOrderApi } from '@/api/gamer/withdraworder'
import SummaryCard from '@/components/SummaryCard/index.vue'
import { fenToYuan } from '@/utils'
import download from '@/utils/download'
import { formatDate } from '@/utils/formatTime'

import UserWithdrawAccountList from '../userwithdrawaccount/index.vue'
import WithdrawOrderForm from './WithdrawOrderForm.vue'

/** 提现订单 列表 */
defineOptions({ name: 'WithdrawOrder' })

const message = useMessage() // 消息弹窗
// const { t } = useI18n() // 国际化

const loading = ref(true) // 列表的加载中
const list = ref<WithdrawOrder[]>([]) // 列表的数据
const total = ref(0) // 列表的总页数
const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  no: undefined,
  userId: undefined,
  channel: undefined,
  phone: undefined,
  realName: undefined,
  accountNo: undefined,
  bankName: undefined,
  openid: undefined,
  withdrawType: undefined,
  status: undefined,
  payTransferId: undefined,
  transferChannelCode: undefined,
  createTime: [],
})
const queryFormRef = ref() // 搜索的表单
const exportLoading = ref(false) // 导出的加载中

/** 查询列表 */
async function getList() {
  loading.value = true
  try {
    const data = await WithdrawOrderApi.getWithdrawOrderPage(queryParams)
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

// /** 删除按钮操作 */
// async function handleDelete(id: number) {
//   try {
//     // 删除的二次确认
//     await message.delConfirm()
//     // 发起删除
//     await WithdrawOrderApi.deleteWithdrawOrder(id)
//     message.success(t('common.delSuccess'))
//     // 刷新列表
//     await getList()
//   }
//   catch { }
// }

const checkedIds = ref<number[]>([])
const checkedRows = ref<WithdrawOrder[]>([])
const accountDrawerVisible = shallowRef(false)
const batchApproving = shallowRef(false)

function handleRowCheckboxChange(records: WithdrawOrder[]) {
  checkedRows.value = records
  checkedIds.value = records.map(item => item.id)
}

const withdrawStats = computed(() => {
  let pendingFen = 0
  let pendingCount = 0
  let approvedFen = 0
  let failedOrRejectedCount = 0

  for (const row of list.value) {
    if (row.status === 0) {
      pendingCount++
      pendingFen += Number(row.amount || 0)
    }
    else if (row.status === 1) {
      approvedFen += Number(row.actualAmount ?? row.amount ?? 0)
    }
    else if (row.status === 2 || row.status === 3 || row.transactionStatus === 20) {
      failedOrRejectedCount++
    }
  }

  return {
    pendingYuan: Number(fenToYuan(pendingFen)),
    pendingCount,
    approvedYuan: Number(fenToYuan(approvedFen)),
    failedOrRejectedCount,
  }
})

const batchApprovableRows = computed(() =>
  checkedRows.value.filter(row => (row.status === 0 || row.status === 3) && row.withdrawType === 2),
)

async function handleBatchApprove() {
  if (!batchApprovableRows.value.length) {
    message.warning('请勾选待审核的普通到账提现单')
    return
  }
  try {
    await message.confirm(`确认批量通过已勾选的 ${batchApprovableRows.value.length} 笔提现订单？`)
    batchApproving.value = true
    for (const row of batchApprovableRows.value) {
      await WithdrawOrderApi.WithdrawOrder_approveWithdrawOrder({ id: row.id })
    }
    message.success('批量审核通过成功')
    checkedIds.value = []
    checkedRows.value = []
    await getList()
  }
  catch {}
  finally {
    batchApproving.value = false
  }
}

// 拒绝弹窗相关
const rejectDialogVisible = ref(false)
const rejectReason = ref('')
const currentRejectRow = ref<WithdrawOrder | null>(null)

/** 审核通过提现订单 */
async function handleApproveWithdraw(row: WithdrawOrder) {
  try {
    // 只有急速到账才能审核通过
    // if (row.withdrawType !== 1) {
    //   message.warning('只有急速到账的订单才能进行审核通过操作')
    //   return
    // }
    await message.confirm('确认通过该提现订单吗？')
    await WithdrawOrderApi.WithdrawOrder_approveWithdrawOrder({ id: row.id })
    message.success('审核通过成功')
    await getList()
  }
  catch { }
}

/** 打开拒绝弹窗 */
function handleRejectWithdraw(row: WithdrawOrder) {
  currentRejectRow.value = row
  rejectReason.value = ''
  rejectDialogVisible.value = true
}

/** 确认拒绝提现订单 */
async function confirmRejectWithdraw() {
  if (!rejectReason.value.trim()) {
    message.warning('请输入拒绝原因')
    return
  }
  try {
    await WithdrawOrderApi.WithdrawOrder_rejectWithdrawOrder({
      id: currentRejectRow.value!.id,
      reason: rejectReason.value,
    })
    message.success('审核拒绝成功')
    rejectDialogVisible.value = false
    await getList()
  }
  catch { }
}

/** 导出按钮操作（已隐藏按钮，保留逻辑以备后用） */
async function handleExport() {
  try {
    await message.exportConfirm()
    exportLoading.value = true
    const params = JSON.parse(JSON.stringify(queryParams))
    delete params.pageNo
    delete params.pageSize
    const data = await WithdrawOrderApi.exportWithdrawOrder(params)
    download.excel(data, '提现订单.xlsx')
  }
  catch {
  }
  finally {
    exportLoading.value = false
  }
}

function getTransactionStatus(status: number): { text: string, color: any } {
  switch (status) {
    case 0:
      return { text: '等待打款', color: 'info' }
    case 10:
      return { text: '打款成功', color: 'success' }
    case 20:
      return { text: '打款失败', color: 'danger' }
    case 5:
      return { text: '未确认收款', color: 'primary' }
    default:
      return { text: '-', color: 'info' }
  }
}

/** 初始化 */
onMounted(() => {
  getList()
})
</script>

<template>
  <!-- 提现页保留顶部 4 格 KPI 汇总条 -->
  <el-row :gutter="14" class="mb-2">
    <el-col :xs="24" :sm="12" :lg="6" class="mb-3">
      <el-card shadow="never" :loading="loading">
        <SummaryCard
          title="提现记录总数"
          icon="ep:tickets"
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
          title="本页待审金额"
          icon="ep:clock"
          icon-color="bg-amber-50"
          icon-bg-color="text-amber-600"
          prefix="¥ "
          :decimals="2"
          :value="withdrawStats.pendingYuan"
        />
        <div class="mt-1 text-xs text-[var(--el-text-color-secondary)]">
          本页待审核 {{ withdrawStats.pendingCount }} 笔
        </div>
      </el-card>
    </el-col>
    <el-col :xs="24" :sm="12" :lg="6" class="mb-3">
      <el-card shadow="never" :loading="loading">
        <SummaryCard
          title="本页已通过到账"
          icon="ep:circle-check"
          icon-color="bg-emerald-50"
          icon-bg-color="text-emerald-600"
          prefix="¥ "
          :decimals="2"
          :value="withdrawStats.approvedYuan"
        />
      </el-card>
    </el-col>
    <el-col :xs="24" :sm="12" :lg="6" class="mb-3">
      <el-card shadow="never" :loading="loading">
        <SummaryCard
          title="本页拒绝 / 打款异常"
          icon="ep:warning"
          icon-color="bg-rose-50"
          icon-bg-color="text-rose-600"
          :value="withdrawStats.failedOrRejectedCount"
          suffix=" 笔"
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
      <el-form-item label="提现订单号" prop="no" label-width="90px">
        <el-input
          v-model="queryParams.no"
          placeholder="请输入提现订单号"
          clearable
          class="!w-[240px]"
        />
      </el-form-item>
      <el-form-item label="用户ID" prop="userId">
        <UserSelectInput
          v-model="queryParams.userId"
          placeholder="请选择用户"
          @change="handleQuery"
        />
      </el-form-item>
      <el-form-item label="提现渠道" prop="channel">
        <el-select
          v-model="queryParams.channel"
          placeholder="请输入提现渠道"
          clearable
          class="!w-[240px]"
        >
          <el-option label="微信收款" :value="1" />
          <el-option label="支付宝收款" :value="2" />
          <el-option label="银行卡收款" :value="3" />
          <!-- <el-option label="支付宝账号收款" :value="4" /> -->
        </el-select>
      </el-form-item>

      <el-form-item label="账号" prop="accountNo">
        <el-input
          v-model="queryParams.accountNo"
          placeholder="请输入账号"
          clearable
          class="!w-[240px]"
        />
      </el-form-item>

      <el-form-item label="提现状态" prop="status">
        <el-select
          v-model="queryParams.status"
          placeholder="请选择提现状态"
          clearable
          class="!w-[240px]"
        >
          <el-option label="待审核" :value="0" />
          <el-option label="审核通过" :value="1" />
          <el-option label="审核拒绝" :value="2" />
          <el-option label="打款失败" :value="3" />
        </el-select>
      </el-form-item>

      <el-form-item>
        <el-button @click="handleQuery">
          <Icon icon="ep:search" class="mr-[5px]" /> 搜索
        </el-button>
        <el-button @click="resetQuery">
          <Icon icon="ep:refresh" class="mr-[5px]" /> 重置
        </el-button>

        <el-button
          v-hasPermi="['gamer:withdraw-order:export']"
          type="success"
          plain
          :loading="exportLoading"
          @click="handleExport"
        >
          <el-icon>
            <Download />
          </el-icon> 导出
        </el-button>
        <el-button
          type="primary"
          plain
          :disabled="!batchApprovableRows.length"
          :loading="batchApproving"
          @click="handleBatchApprove"
        >
          <Icon icon="ep:check" class="mr-[4px]" /> 批量通过
        </el-button>
        <el-button @click="accountDrawerVisible = true">
          <Icon icon="ep:credit-card" class="mr-[4px]" /> 收款账户管理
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
      @selection-change="handleRowCheckboxChange"
    >
      <el-table-column type="selection" width="55" />
      <el-table-column label="ID" align="center" prop="id" />
      <el-table-column label="提现订单号" align="center" prop="no" width="180px" />
      <el-table-column label="用户ID" align="center" prop="userId" />
      <el-table-column label="用户昵称" align="center" prop="userNickname" />
      <el-table-column label="提现信息" align="center" min-width="220px">
        <template #default="scope">
          <div class="flex flex-col items-center gap-1">
            <el-tag
              :type="scope.row.channel === 1 ? 'success' : scope.row.channel === 2 ? 'warning' : scope.row.channel === 3 ? 'danger' : 'info'"
            >
              {{ scope.row.channel === 1 ? '微信收款' : scope.row.channel === 2 ? '支付宝收款' : scope.row.channel === 3
                ? '银行卡收款' : '支付宝账号收款' }}
            </el-tag>
            <div v-if="scope.row.phone">
              手机号：{{ scope.row.phone }}
            </div>
            <div v-if="scope.row.realName">
              真实姓名：{{ scope.row.realName }}
            </div>
            <div v-if="scope.row.accountNo">
              账号：{{ scope.row.accountNo }}
            </div>
            <div v-if="scope.row.bankName">
              银行名称：{{ scope.row.bankName }}
            </div>
            <div v-if="scope.row.qrCodeUrl" class="mt-1">
              <el-image
                :src="scope.row.qrCodeUrl"
                :preview-src-list="[scope.row.qrCodeUrl]"
                fit="cover"
                preview-teleported
                style="width: 48px; height: 48px"
              />
            </div>
          </div>
        </template>
      </el-table-column>
      <!-- <el-table-column label="微信用户openid（仅微信极速到账需要）" align="center" prop="openid" /> -->
      <el-table-column label="金额信息" align="center" min-width="180px">
        <template #default="scope">
          <div class="flex flex-col items-start gap-1">
            <div>提现金额：{{ fenToYuan(scope.row.amount) }}</div>
            <div v-if="scope.row.feeRate !== undefined && scope.row.feeRate !== null">
              手续费比例：{{ scope.row.feeRate }}%
            </div>
            <div v-if="scope.row.feeAmount !== undefined && scope.row.feeAmount !== null">
              手续费金额：{{ fenToYuan(scope.row.feeAmount) }}
            </div>
            <div v-if="scope.row.actualAmount !== undefined && scope.row.actualAmount !== null">
              实际到账金额：{{ fenToYuan(scope.row.actualAmount) }}
            </div>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="到账类型" align="center" prop="withdrawType" width="120px">
        <template #default="scope">
          <el-tag :type="scope.row.withdrawType === 1 ? 'success' : scope.row.withdrawType === 2 ? 'warning' : 'info'">
            {{ scope.row.withdrawType === 1 ? '急速到账' : scope.row.withdrawType === 2 ? '普通到账' : '其他' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="提现状态" align="center" prop="status" width="160">
        <template #default="scope">
          <div class="flex flex-col items-center gap-1">
            <!-- 状态是0和3时，可以审核通过或拒绝 -->
            <template v-if="scope.row.status === 0 || scope.row.status === 3">
              <el-button-group>
                <!-- 如果到账类型为普通到账，则可以审核通过 -->
                <el-button
                  v-if="scope.row.withdrawType === 2" size="small" type="success"
                  @click="handleApproveWithdraw(scope.row)"
                >
                  通过
                </el-button>
                <!--  如果到账类型为急速到账和普通到账且转账状态为打款失败，则可以拒绝 -->
                <el-button
                  v-if="scope.row.transactionStatus === 20 || scope.row.withdrawType === 2"
                  size="small" type="danger" @click="handleRejectWithdraw(scope.row)"
                >
                  拒绝
                </el-button>
              </el-button-group>
              <el-tag :type="scope.row.status === 0 ? 'info' : 'danger'">
                {{ scope.row.status === 0 ? '待审核' : '打款失败' }}
              </el-tag>
            </template>
            <template v-else>
              <el-tag v-if="scope.row.status === 0 && !scope.row.transactionTime" type="warning">
                等待用户确认收款
              </el-tag>
              <el-tag v-else-if="scope.row.status === 0 && scope.row.payTransferId" type="info">
                转账中
              </el-tag>
              <el-tag v-else :type="scope.row.status === 1 ? 'success' : scope.row.status === 2 ? 'danger' : 'info'">
                {{ scope.row.status === 1 ? '审核通过' : scope.row.status === 2 ? '审核拒绝' : '打款失败' }}
              </el-tag>
            </template>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="提现备注" align="center" prop="withdrawRemark" />
      <el-table-column label="拒绝原因" align="center" prop="rejectReason" />
      <!-- <el-table-column label="转账单编号" align="center" prop="payTransferId" /> -->
      <!-- <el-table-column label="转账渠道" align="center" prop="transferChannelCode" /> -->
      <!-- <el-table-column
        label="交易时间"
        align="center"
        prop="transactionTime"
        :formatter="dateFormatter"
        width="180px"
      /> -->
      <el-table-column label="转账状态" align="center" prop="transactionStatus" width="160">
        <template #default="scope">
          <el-tag :type="getTransactionStatus(scope.row.transactionStatus).color">
            {{ getTransactionStatus(scope.row.transactionStatus).text }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="错误提示" align="center" prop="transactionErrorMsg" min-width="200" />
      <el-table-column label="时间" align="center" prop="createTime" width="240px">
        <template #default="scope">
          <div>申请时间：{{ scope.row.createTime ? formatDate(scope.row.createTime) : '--' }}</div>
          <div>提现时间：{{ scope.row.status === 1 && scope.row.transactionTime ? formatDate(scope.row.transactionTime) : '--' }}</div>
        </template>
      </el-table-column>
      <!-- <el-table-column label="操作" align="center" min-width="120px">
        <template #default="scope">
          <el-button
            v-hasPermi="['gamer:withdraw-order:update']"
            link
            type="primary"
            @click="openForm('update', scope.row.id)"
          >
            编辑
          </el-button>
          <el-button
            v-hasPermi="['gamer:withdraw-order:delete']"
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
      v-model:page="queryParams.pageNo" v-model:limit="queryParams.pageSize" :total="total"
      @pagination="getList"
    />
  </ContentWrap>

  <!-- 表单弹窗：添加/修改 -->
  <WithdrawOrderForm ref="formRef" @success="getList" />

  <!-- 拒绝弹窗 -->
  <Dialog v-model="rejectDialogVisible" title="拒绝提现" width="500px">
    <el-form label-width="80px">
      <el-form-item label="拒绝原因" required>
        <el-input
          v-model="rejectReason" type="textarea" :rows="4" placeholder="请输入拒绝原因" maxlength="200"
          show-word-limit
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button type="primary" @click="confirmRejectWithdraw">
        确 定
      </el-button>
      <el-button @click="rejectDialogVisible = false">
        取 消
      </el-button>
    </template>
  </Dialog>

  <!-- 收款账户管理抽屉 -->
  <el-drawer
    v-model="accountDrawerVisible"
    title="用户提现收款账户管理"
    size="80%"
    destroy-on-close
    append-to-body
  >
    <UserWithdrawAccountList />
  </el-drawer>
</template>
