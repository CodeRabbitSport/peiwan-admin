<script lang="ts" setup>
import * as PermissionApi from '@/api/system/permission'
import * as RoleApi from '@/api/system/role'
import type * as UserApi from '@/api/system/user'
import { checkRole } from '@/utils/permission'

defineOptions({ name: 'SystemUserAssignRoleForm' })

// 提供 open 方法，用于打开弹窗

/** 提交表单 */
const emit = defineEmits<{ success: [refresh: boolean] }>()
const { t } = useI18n() // 国际化
const message = useMessage() // 消息弹窗

const dialogVisible = ref(false) // 弹窗的是否展示
const formLoading = ref(false) // 表单的加载中：1）修改时的数据加载；2）提交的按钮禁用
const formData = ref({
  id: -1,
  nickname: '',
  username: '',
  roleIds: [] as number[],
})
const formRef = ref() // 表单 Ref
const roleList = ref([

] as RoleApi.RoleVO[]) // 角色的列表
const loadFailed = shallowRef(false)
const canAssignAdmin = computed(() => checkRole(['tenant_admin']))
let requestVersion = 0

const formRules = reactive<any>({
  roleIds: [{ required: true, message: '角色不能为空', trigger: 'blur' }],
})
/** 打开弹窗 */
async function open(row: UserApi.UserVO) {
  const version = ++requestVersion
  dialogVisible.value = true
  resetForm()
  // 设置数据
  formData.value.id = row.id
  formData.value.username = row.username
  formData.value.nickname = row.nickname
  // 获得角色拥有的菜单集合
  formLoading.value = true
  loadFailed.value = false
  roleList.value = []
  try {
    const [roleIds, roles] = await Promise.all([
      PermissionApi.getUserRoleList(row.id),
      RoleApi.getSimpleRoleList(),
    ])
    if (version !== requestVersion || !dialogVisible.value) return
    formData.value.roleIds = roleIds
    roleList.value = roles
  }
  catch {
    if (version === requestVersion) loadFailed.value = true
  }
  finally {
    if (version === requestVersion) formLoading.value = false
  }
}
defineExpose({ open }) // 定义 success 事件，用于操作成功后的回调
async function submitForm() {
  // 校验表单
  if (!formRef.value || formLoading.value || loadFailed.value) return
  const valid = await formRef.value.validate()
  if (!valid) return
  // 提交请求
  formLoading.value = true
  try {
    await PermissionApi.assignUserRole({
      userId: formData.value.id,
      roleIds: formData.value.roleIds,
    })
    message.success(t('common.updateSuccess'))
    dialogVisible.value = false
    // 发送操作成功的事件
    emit('success', true)
  }
  finally {
    formLoading.value = false
  }
}

/** 重置表单 */
function resetForm() {
  formData.value = {
    id: -1,
    nickname: '',
    username: '',
    roleIds: [],
  }
  formRef.value?.resetFields()
}
</script>

<template>
  <Dialog v-model="dialogVisible" title="分配角色" @close="requestVersion++">
    <el-alert title="角色分配仅对本站后台账号生效。" type="info" :closable="false" class="mb-4" />
    <el-alert v-if="loadFailed" title="角色加载失败，请关闭后重试" type="error" :closable="false" class="mb-4" />
    <el-form
      ref="formRef" v-loading="formLoading" :model="formData" label-width="80px"
      :rules="formRules"
    >
      <el-form-item label="用户名称">
        <el-input v-model="formData.username" :disabled="true" />
      </el-form-item>
      <el-form-item label="用户昵称">
        <el-input v-model="formData.nickname" :disabled="true" />
      </el-form-item>
      <el-form-item label="角色" prop="roleIds">
        <el-select v-model="formData.roleIds" multiple placeholder="请选择角色">
          <el-option
            v-for="item in roleList" :key="item.id" :label="item.name" :value="item.id"
            :disabled="item.type === 1 && !canAssignAdmin"
          />
        </el-select>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button :disabled="formLoading || loadFailed" type="primary" @click="submitForm">
        确 定
      </el-button>
      <el-button @click="dialogVisible = false">
        取 消
      </el-button>
    </template>
  </Dialog>
</template>
