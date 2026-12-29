<script setup lang="ts">
import type { UserMomentRedPacket } from '@/api/gamer/usermomentredpacket'
import { UserMomentRedPacketApi } from '@/api/gamer/usermomentredpacket'
import download from '@/utils/download'
import { dateFormatter } from '@/utils/formatTime'
import { isEmpty } from '@/utils/is'

import { useCommunityReferences } from '../community/useCommunityReferences'
import UserMomentDetailDrawer from '../usermoment/UserMomentDetailDrawer.vue'
import UserMomentRedPacketForm from './UserMomentRedPacketForm.vue'

/** 用户动态红包 列表 */
defineOptions({ name: 'UserMomentRedPacket' })

// 接收来自父层弹窗传入的动态ID（可选）
const props = defineProps<{ momentId?: number, embedded?: boolean }>()
const momentDrawerRef = ref<InstanceType<typeof UserMomentDetailDrawer>>()
const { loadReferences, getMomentTitle } = useCommunityReferences()

const message = useMessage() // 消息弹窗
const { t } = useI18n() // 国际化

const loading = ref(true) // 列表的加载中
const list = ref<UserMomentRedPacket[]>([]) // 列表的数据
const total = ref(0) // 列表的总页数
const checkedIds = ref<number[]>([])
const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  momentId: props.momentId,
  totalCount: undefined,
  packetType: undefined,
  expireTime: [],
  createTime: [],
})
const queryFormRef = ref() // 搜索的表单
const exportLoading = ref(false) // 导出的加载中

/** 查询列表 */
async function getList() {
  loading.value = true
  try {
    if (props.momentId) queryParams.momentId = props.momentId
    const data = await UserMomentRedPacketApi.getUserMomentRedPacketPage(queryParams)
    if (!props.momentId) await loadReferences([], data.list.map((row: UserMomentRedPacket) => row.momentId))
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
  queryParams.momentId = props.momentId
  handleQuery()
}

// 当从父组件传入 momentId 时，自动按该动态筛选
watch(
  () => props.momentId,
  (val) => {
    queryParams.momentId = val
    handleQuery()
  },
)

/** 添加/修改操作 */
const formRef = ref()
function openForm(type: string, id?: number) {
  formRef.value.open(type, id)
}

/** 批量删除用户动态红包 */
async function handleDeleteBatch() {
  try {
    // 删除的二次确认
    await message.delConfirm()
    await UserMomentRedPacketApi.deleteUserMomentRedPacketList(checkedIds.value)
    checkedIds.value = []
    message.success(t('common.delSuccess'))
    await getList()
  }
  catch {}
}

function handleRowCheckboxChange(records: UserMomentRedPacket[]) {
  checkedIds.value = records.map(item => item.id)
}

/** 导出按钮操作 */
async function handleExport() {
  try {
    // 导出的二次确认
    await message.exportConfirm()
    // 发起导出
    exportLoading.value = true
    const data = await UserMomentRedPacketApi.exportUserMomentRedPacket(queryParams)
    download.excel(data, '用户动态红包.xls')
  }
  catch {
  }
  finally {
    exportLoading.value = false
  }
}

/** 初始化 */
onMounted(() => {
  getList()
})
</script>

<template>
  <ContentWrap>
    <!-- 搜索工作栏 -->
    <el-form
      ref="queryFormRef"
      class="community-search"
      :model="queryParams"
      :inline="true"
      label-width="auto"
    >
      <el-form-item v-if="!props.momentId" label="动态ID" prop="momentId">
        <el-input
          v-model="queryParams.momentId"
          placeholder="请输入动态ID"
          clearable

          class="!w-[240px]"
        />
      </el-form-item>
      <!-- <el-form-item label="红包个数" prop="totalCount">
        <el-input
          v-model="queryParams.totalCount"
          placeholder="请输入红包个数"
          clearable

          class="!w-[240px]"
        />
      </el-form-item> -->

      <el-form-item label="过期时间" prop="expireTime">
        <el-date-picker
          v-model="queryParams.expireTime"
          value-format="YYYY-MM-DD HH:mm:ss"
          type="daterange"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          :default-time="[new Date('1 00:00:00'), new Date('1 23:59:59')]"
          class="!w-[220px]"
        />
      </el-form-item>
      <el-form-item label="创建时间" prop="createTime">
        <el-date-picker
          v-model="queryParams.createTime"
          value-format="YYYY-MM-DD HH:mm:ss"
          type="daterange"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          :default-time="[new Date('1 00:00:00'), new Date('1 23:59:59')]"
          class="!w-[220px]"
        />
      </el-form-item>
      <el-form-item class="filter-actions">
        <el-button @click="handleQuery">
          <Icon icon="ep:search" class="mr-[5px]" /> 搜索
        </el-button>
        <el-button @click="resetQuery">
          <Icon icon="ep:refresh" class="mr-[5px]" /> 重置
        </el-button>
        <el-button
          v-hasPermi="['gamer:user-moment-red-packet:create']"
          type="primary"
          plain
          @click="openForm('create')"
        >
          <Icon icon="ep:plus" class="mr-[5px]" /> 新增
        </el-button>
        <el-button
          v-hasPermi="['gamer:user-moment-red-packet:export']"
          type="success"
          plain
          :loading="exportLoading"
          @click="handleExport"
        >
          <Icon icon="ep:download" class="mr-[5px]" /> 导出
        </el-button>
        <el-button
          v-hasPermi="['gamer:user-moment-red-packet:delete']"
          type="danger"
          plain
          :disabled="isEmpty(checkedIds)"
          @click="handleDeleteBatch"
        >
          <Icon icon="ep:delete" class="mr-[5px]" /> 批量删除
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
      <el-table-column label="记录ID" align="center" prop="id" width="90" />
      <el-table-column v-if="!props.momentId" label="动态" min-width="240">
        <template #default="{ row }">
          <el-button v-if="row.momentId" link type="primary" class="reference-link" @click="momentDrawerRef?.open(row.momentId)">
            {{ getMomentTitle(row.momentId) }}
          </el-button>
          <span v-else>—</span>
        </template>
      </el-table-column>
      <el-table-column label="红包总金额" align="center" prop="amount" />
      <el-table-column label="红包个数" align="center" prop="totalCount" />
      <!-- <el-table-column label="红包类型: 1=普通,2=拼手气" align="center" prop="packetType" /> -->
      <!-- <el-table-column label="祝福语" align="center" prop="message" /> -->
      <el-table-column
        label="过期时间"
        align="center"
        prop="expireTime"
        :formatter="dateFormatter"
        width="180px"
      />
      <el-table-column
        label="创建时间"
        align="center"
        prop="createTime"
        :formatter="dateFormatter"
        width="180px"
      />
      <!-- <el-table-column label="操作" align="center" min-width="120px">
        <template #default="scope">
          <el-button
            v-hasPermi="['gamer:user-moment-red-packet:update']"
            link
            type="primary"
            @click="openForm('update', scope.row.id)"
          >
            编辑
          </el-button>
          <el-button
            v-hasPermi="['gamer:user-moment-red-packet:delete']"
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
  <UserMomentRedPacketForm ref="formRef" @success="getList" />
  <UserMomentDetailDrawer v-if="!props.embedded" ref="momentDrawerRef" />
</template>

<style scoped src="../community/community.css"></style>
