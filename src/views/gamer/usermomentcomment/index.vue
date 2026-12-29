<script setup lang="ts">
import type { UserMomentComment } from '@/api/gamer/usermomentcomment'
import { UserMomentCommentApi } from '@/api/gamer/usermomentcomment'
import UserSelectInput from '@/components/UserSelectInput/index.vue'
import download from '@/utils/download'
import { dateFormatter } from '@/utils/formatTime'
import { isEmpty } from '@/utils/is'

import { useCommunityReferences } from '../community/useCommunityReferences'
import UserInfoViewDialog from '../userinfo/UserInfoViewDialog.vue'
import UserMomentDetailDrawer from '../usermoment/UserMomentDetailDrawer.vue'
import UserMomentCommentForm from './UserMomentCommentForm.vue'

/** 用户动态评论 列表 */
defineOptions({ name: 'UserMomentComment' })

// 接收来自父层弹窗传入的用户ID或动态ID（可选）
const props = defineProps<{ userId?: number, momentId?: number, embedded?: boolean }>()
const userDialogRef = ref<InstanceType<typeof UserInfoViewDialog>>()
const momentDrawerRef = ref<InstanceType<typeof UserMomentDetailDrawer>>()
const { users, loadReferences, userName, getMomentTitle } = useCommunityReferences()
let listRequest = 0

const message = useMessage() // 消息弹窗
const { t } = useI18n() // 国际化

const loading = ref(true) // 列表的加载中
const list = ref<UserMomentComment[]>([]) // 列表的数据
const total = ref(0) // 列表的总页数
const checkedIds = ref<number[]>([])
const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  momentId: props.momentId,
  userId: props.userId as string | number | undefined,
  parentId: undefined,
  location: undefined,
  publishIp: undefined,
  createTime: [],
})
const queryFormRef = ref() // 搜索的表单
const exportLoading = ref(false) // 导出的加载中

/** 查询列表 */
async function getList() {
  const version = ++listRequest
  loading.value = true
  try {
    if (props.momentId) queryParams.momentId = props.momentId
    if (props.userId) queryParams.userId = props.userId
    const data = await UserMomentCommentApi.getUserMomentCommentPage(queryParams)
    if (version !== listRequest) return
    const rows = data.list as UserMomentComment[]
    await loadReferences(rows.map(row => row.userId), props.momentId ? [] : rows.map(row => row.momentId))
    if (version !== listRequest) return
    list.value = rows
    total.value = data.total
  }
  finally {
    if (version === listRequest) loading.value = false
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
  queryParams.userId = props.userId
  queryParams.momentId = props.momentId
  handleQuery()
}

// 当从父组件传入 userId 或 momentId 时，自动按该条件筛选
watch(
  () => [props.userId, props.momentId],
  () => {
    queryParams.userId = props.userId
    queryParams.momentId = props.momentId
    handleQuery()
  },
)

/** 添加/修改操作 */
const formRef = ref()
function openForm(type: string, id?: number) {
  formRef.value.open(type, id)
}

/** 删除按钮操作 */
async function handleDelete(id: number) {
  try {
    // 删除的二次确认
    await message.delConfirm()
    // 发起删除
    await UserMomentCommentApi.deleteUserMomentComment(id)
    message.success(t('common.delSuccess'))
    // 刷新列表
    await getList()
  }
  catch {}
}

/** 批量删除用户动态评论 */
async function handleDeleteBatch() {
  try {
    // 删除的二次确认
    await message.delConfirm()
    await UserMomentCommentApi.deleteUserMomentCommentList(checkedIds.value)
    checkedIds.value = []
    message.success(t('common.delSuccess'))
    await getList()
  }
  catch {}
}

function handleRowCheckboxChange(records: UserMomentComment[]) {
  checkedIds.value = records.map(item => item.id)
}

/** 导出按钮操作 */
async function handleExport() {
  try {
    // 导出的二次确认
    await message.exportConfirm()
    // 发起导出
    exportLoading.value = true
    const data = await UserMomentCommentApi.exportUserMomentComment(queryParams)
    download.excel(data, '用户动态评论.xls')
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

          class="!w-240px"
        />
      </el-form-item>
      <el-form-item v-if="!props.userId" label="评论用户" prop="userId">
        <UserSelectInput
          v-model="queryParams.userId"
          placeholder="请选择评论用户"
          @change="handleQuery"
        />
      </el-form-item>
      <el-form-item label="父评论ID" prop="parentId">
        <el-input
          v-model="queryParams.parentId"
          placeholder="请输入父评论ID"
          clearable

          class="!w-240px"
        />
      </el-form-item>
      <el-form-item label="发布地点" prop="location">
        <el-input
          v-model="queryParams.location"
          placeholder="请输入发布地点"
          clearable

          class="!w-240px"
        />
      </el-form-item>
      <el-form-item label="发布IP" prop="publishIp">
        <el-input
          v-model="queryParams.publishIp"
          placeholder="请输入发布IP"
          clearable

          class="!w-240px"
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
          class="!w-220px"
        />
      </el-form-item>
      <el-form-item class="filter-actions">
        <el-button @click="handleQuery">
          <Icon icon="ep:search" class="mr-5px" /> 搜索
        </el-button>
        <el-button @click="resetQuery">
          <Icon icon="ep:refresh" class="mr-5px" /> 重置
        </el-button>
        <el-button
          v-hasPermi="['gamer:user-moment-comment:create']"
          type="primary"
          plain
          @click="openForm('create')"
        >
          <Icon icon="ep:plus" class="mr-5px" /> 新增
        </el-button>
        <el-button
          v-hasPermi="['gamer:user-moment-comment:export']"
          type="success"
          plain
          :loading="exportLoading"
          @click="handleExport"
        >
          <Icon icon="ep:download" class="mr-5px" /> 导出
        </el-button>
        <el-button
          v-hasPermi="['gamer:user-moment-comment:delete']"
          type="danger"
          plain
          :disabled="isEmpty(checkedIds)"
          @click="handleDeleteBatch"
        >
          <Icon icon="ep:delete" class="mr-5px" /> 批量删除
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
      <el-table-column label="评论ID" align="center" prop="id" width="90" />
      <el-table-column v-if="!props.momentId" label="动态" min-width="240">
        <template #default="{ row }">
          <el-button v-if="row.momentId" link type="primary" class="reference-link" @click="momentDrawerRef?.open(row.momentId)">
            {{ getMomentTitle(row.momentId) }}
          </el-button>
          <span v-else>—</span>
        </template>
      </el-table-column>
      <el-table-column label="评论用户" min-width="170">
        <template #default="{ row }">
          <div v-if="row.userId" class="community-user">
            <el-avatar :size="28" :src="users[row.userId]?.avatar">
              <Icon icon="ep:user" />
            </el-avatar>
            <el-button link type="primary" class="reference-link" @click="userDialogRef?.open(row.userId)">
              {{ userName(row.userId) }}
            </el-button>
          </div>
          <span v-else>—</span>
        </template>
      </el-table-column>
      <el-table-column label="评论内容" prop="content" min-width="240" />
      <el-table-column label="回复关系" align="center" width="100">
        <template #default="{ row }">
          {{ row.parentId ? `回复 #${row.parentId}` : '主评论' }}
        </template>
      </el-table-column>
      <el-table-column label="发布地点" align="center" prop="location" min-width="120" />
      <el-table-column label="发布IP" align="center" prop="publishIp" min-width="150" />
      <el-table-column
        label="创建时间"
        align="center"
        prop="createTime"
        :formatter="dateFormatter"
        width="180px"
      />
      <el-table-column label="操作" align="center" width="120" fixed="right">
        <template #default="scope">
          <el-button
            v-hasPermi="['gamer:user-moment-comment:update']"
            link
            type="primary"
            @click="openForm('update', scope.row.id)"
          >
            编辑
          </el-button>
          <el-button
            v-hasPermi="['gamer:user-moment-comment:delete']"
            link
            type="danger"
            @click="handleDelete(scope.row.id)"
          >
            删除
          </el-button>
        </template>
      </el-table-column>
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
  <UserMomentCommentForm ref="formRef" @success="getList" />
  <UserInfoViewDialog ref="userDialogRef" />
  <UserMomentDetailDrawer v-if="!props.embedded" ref="momentDrawerRef" />
</template>

<style scoped src="../community/community.css"></style>
