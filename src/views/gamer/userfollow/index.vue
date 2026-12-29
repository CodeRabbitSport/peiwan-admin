<script setup lang="ts">
import type { UserFollow } from '@/api/gamer/userfollow'
import { UserFollowApi } from '@/api/gamer/userfollow'
import UserSelectInput from '@/components/UserSelectInput/index.vue'
import download from '@/utils/download'
import { dateFormatter } from '@/utils/formatTime'
import { isEmpty } from '@/utils/is'

import { useCommunityReferences } from '../community/useCommunityReferences'
import UserInfoViewDialog from '../userinfo/UserInfoViewDialog.vue'
import UserFollowForm from './UserFollowForm.vue'

/** 用户关注关系 列表 */
defineOptions({ name: 'UserFollow' })
const userDialogRef = ref<InstanceType<typeof UserInfoViewDialog>>()
const { users, loadReferences, userName } = useCommunityReferences()
let listRequest = 0

const message = useMessage() // 消息弹窗
const { t } = useI18n() // 国际化

const loading = ref(true) // 列表的加载中
const list = ref<UserFollow[]>([]) // 列表的数据
const total = ref(0) // 列表的总页数
const checkedIds = ref<number[]>([])
const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  followerId: undefined as string | number | undefined,
  followedId: undefined as string | number | undefined,
  createTime: [],
})
const queryFormRef = ref() // 搜索的表单
const exportLoading = ref(false) // 导出的加载中

/** 查询列表 */
async function getList() {
  const version = ++listRequest
  loading.value = true
  try {
    const data = await UserFollowApi.getUserFollowPage(queryParams)
    if (version !== listRequest) return
    const rows = data.list as UserFollow[]
    await loadReferences(rows.flatMap(row => [row.followerId, row.followedId]))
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
  handleQuery()
}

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
    await UserFollowApi.deleteUserFollow(id)
    message.success(t('common.delSuccess'))
    // 刷新列表
    await getList()
  }
  catch {}
}

/** 批量删除用户关注关系 */
async function handleDeleteBatch() {
  try {
    // 删除的二次确认
    await message.delConfirm()
    await UserFollowApi.deleteUserFollowList(checkedIds.value)
    checkedIds.value = []
    message.success(t('common.delSuccess'))
    await getList()
  }
  catch {}
}

function handleRowCheckboxChange(records: UserFollow[]) {
  checkedIds.value = records.map(item => item.id)
}

/** 导出按钮操作 */
async function handleExport() {
  try {
    // 导出的二次确认
    await message.exportConfirm()
    // 发起导出
    exportLoading.value = true
    const data = await UserFollowApi.exportUserFollow(queryParams)
    download.excel(data, '用户关注关系.xls')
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
      <el-form-item label="关注用户" prop="followerId">
        <UserSelectInput
          v-model="queryParams.followerId"
          placeholder="请选择关注用户"
          @change="handleQuery"
        />
      </el-form-item>
      <el-form-item label="被关注用户" prop="followedId">
        <UserSelectInput
          v-model="queryParams.followedId"
          placeholder="请选择被关注用户"
          @change="handleQuery"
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
          v-hasPermi="['gamer:user-follow:create']"
          type="primary"
          plain
          @click="openForm('create')"
        >
          <Icon icon="ep:plus" class="mr-5px" /> 新增
        </el-button>
        <el-button
          v-hasPermi="['gamer:user-follow:export']"
          type="success"
          plain
          :loading="exportLoading"
          @click="handleExport"
        >
          <Icon icon="ep:download" class="mr-5px" /> 导出
        </el-button>
        <el-button
          v-hasPermi="['gamer:user-follow:delete']"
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
      <el-table-column label="记录ID" align="center" prop="id" width="90" />
      <el-table-column label="关注用户" min-width="220">
        <template #default="{ row }">
          <div v-if="row.followerId" class="community-user">
            <el-avatar :size="28" :src="users[row.followerId]?.avatar">
              <Icon icon="ep:user" />
            </el-avatar>
            <el-button link type="primary" class="reference-link" @click="userDialogRef?.open(row.followerId)">
              {{ userName(row.followerId) }}
            </el-button>
          </div>
          <span v-else>—</span>
        </template>
      </el-table-column>
      <el-table-column label="被关注用户" min-width="220">
        <template #default="{ row }">
          <div v-if="row.followedId" class="community-user">
            <el-avatar :size="28" :src="users[row.followedId]?.avatar">
              <Icon icon="ep:user" />
            </el-avatar>
            <el-button link type="primary" class="reference-link" @click="userDialogRef?.open(row.followedId)">
              {{ userName(row.followedId) }}
            </el-button>
          </div>
          <span v-else>—</span>
        </template>
      </el-table-column>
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
            v-hasPermi="['gamer:user-follow:update']"
            link
            type="primary"
            @click="openForm('update', scope.row.id)"
          >
            编辑
          </el-button>
          <el-button
            v-hasPermi="['gamer:user-follow:delete']"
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
  <UserFollowForm ref="formRef" @success="getList" />
  <UserInfoViewDialog ref="userDialogRef" />
</template>

<style scoped src="../community/community.css"></style>
