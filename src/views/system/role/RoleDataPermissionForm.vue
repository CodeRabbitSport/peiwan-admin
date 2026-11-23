<script lang="ts" setup>
import * as DeptApi from '@/api/system/dept'
import * as PermissionApi from '@/api/system/permission'
import type * as RoleApi from '@/api/system/role'
import { SystemDataScopeEnum } from '@/utils/constants'
import { DICT_TYPE, getIntDictOptions } from '@/utils/dict'
import { defaultProps, handleTree } from '@/utils/tree'

defineOptions({ name: 'SystemRoleDataPermissionForm' })

// 提供 open 方法，用于打开弹窗

/** 提交表单 */
const emit = defineEmits<{ success: [] }>()
const { t } = useI18n() // 国际化
const message = useMessage() // 消息弹窗

const dialogVisible = ref(false) // 弹窗的是否展示
const formLoading = ref(false) // 表单的加载中：1）修改时的数据加载；2）提交的按钮禁用
const loadFailed = shallowRef(false)
const formData = ref({
  id: undefined as number | undefined,
  name: '',
  code: '',
  dataScope: undefined as number | undefined,
  dataScopeDeptIds: [] as number[],
})
const formRef = ref() // 表单 Ref
const deptOptions = ref<any[]>([]) // 部门树形结构
const deptExpand = ref(true) // 展开/折叠
const treeRef = ref() // 菜单树组件 Ref
const treeNodeAll = ref(false) // 全选/全不选
const checkStrictly = ref(true) // 是否严格模式，即父子不关联
let requestVersion = 0

/** 打开弹窗 */
async function open(row: RoleApi.RoleVO) {
  const version = ++requestVersion
  dialogVisible.value = true
  resetForm()
  formLoading.value = true
  loadFailed.value = false
  deptOptions.value = []
  try {
    const departments = await DeptApi.getSimpleDeptList()
    if (version !== requestVersion || !dialogVisible.value) return
    deptOptions.value = handleTree(departments)
    Object.assign(formData.value, row)
    await nextTick()
    if (version !== requestVersion || !dialogVisible.value) return
    row.dataScopeDeptIds?.forEach((deptId: number) => treeRef.value?.setChecked(deptId, true, false))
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
  if (formLoading.value || loadFailed.value || !formData.value.id || formData.value.dataScope === undefined) return
  formLoading.value = true
  try {
    const data = {
      roleId: formData.value.id,
      dataScope: formData.value.dataScope,
      dataScopeDeptIds:
        formData.value.dataScope !== SystemDataScopeEnum.DEPT_CUSTOM
          ? []
          : treeRef.value.getCheckedKeys(false),
    }
    await PermissionApi.assignRoleDataScope(data)
    message.success(t('common.updateSuccess'))
    dialogVisible.value = false
    // 发送操作成功的事件
    emit('success')
  }
  finally {
    formLoading.value = false
  }
}

/** 重置表单 */
function resetForm() {
  // 重置选项
  treeNodeAll.value = false
  deptExpand.value = true
  checkStrictly.value = true
  // 重置表单
  formData.value = {
    id: undefined,
    name: '',
    code: '',
    dataScope: undefined,
    dataScopeDeptIds: [],
  }
  treeRef.value?.setCheckedNodes([])
  formRef.value?.resetFields()
}

/** 全选/全不选 */
function handleCheckedTreeNodeAll() {
  treeRef.value.setCheckedNodes(treeNodeAll.value ? deptOptions.value : [])
}

/** 展开/折叠全部 */
function handleCheckedTreeExpand() {
  const nodes = treeRef.value?.store.nodesMap
  for (const node in nodes) {
    if (nodes[node].expanded === deptExpand.value) {
      continue
    }
    nodes[node].expanded = deptExpand.value
  }
}
</script>

<template>
  <Dialog v-model="dialogVisible" title="数据权限" width="800" @close="requestVersion++">
    <el-alert v-if="loadFailed" title="部门加载失败，请关闭后重试" type="error" :closable="false" class="mb-4" />
    <el-form ref="formRef" v-loading="formLoading" :model="formData" label-width="80px">
      <el-form-item label="角色名称">
        <el-tag>{{ formData.name }}</el-tag>
      </el-form-item>
      <el-form-item label="角色标识">
        <el-tag>{{ formData.code }}</el-tag>
      </el-form-item>
      <el-form-item label="权限范围">
        <el-select v-model="formData.dataScope">
          <el-option
            v-for="item in getIntDictOptions(DICT_TYPE.SYSTEM_DATA_SCOPE)"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item
        v-show="formData.dataScope === SystemDataScopeEnum.DEPT_CUSTOM"
        label="部门范围"
        label-width="80px"
      >
        <el-card class="h-400px w-full !overflow-y-scroll" shadow="never">
          <template #header>
            全选/全不选:
            <el-switch
              v-model="treeNodeAll"
              active-text="是"
              inactive-text="否"
              inline-prompt
              @change="handleCheckedTreeNodeAll()"
            />
            全部展开/折叠:
            <el-switch
              v-model="deptExpand"
              active-text="展开"
              inactive-text="折叠"
              inline-prompt
              @change="handleCheckedTreeExpand"
            />
            父子联动(选中父节点，自动选择子节点):
            <el-switch v-model="checkStrictly" active-text="是" inactive-text="否" inline-prompt />
          </template>
          <el-tree
            ref="treeRef"
            :check-strictly="!checkStrictly"
            :data="deptOptions"
            :props="defaultProps"
            default-expand-all
            empty-text="加载中，请稍后"
            node-key="id"
            show-checkbox
          />
        </el-card>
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
