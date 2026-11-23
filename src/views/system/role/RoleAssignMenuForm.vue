<script lang="ts" setup>
import type { ElTree } from 'element-plus'

import * as MenuApi from '@/api/system/menu'
import * as PermissionApi from '@/api/system/permission'
import type { RoleVO } from '@/api/system/role'
import { defaultProps, handleTree } from '@/utils/tree'

defineOptions({ name: 'SystemRoleAssignMenuForm' })

const emit = defineEmits<{ success: [] }>()
const { t } = useI18n()
const message = useMessage()
const dialogVisible = shallowRef(false)
const formLoading = shallowRef(false)
const loadFailed = shallowRef(false)
const formData = reactive({ id: 0, name: '', code: '' })
const menuOptions = ref<MenuApi.MenuVO[]>([])
const menuExpand = shallowRef(false)
const treeRef = ref<InstanceType<typeof ElTree>>()
const treeNodeAll = shallowRef(false)
let requestVersion = 0

async function open(row: RoleVO) {
  const version = ++requestVersion
  dialogVisible.value = true
  formLoading.value = true
  loadFailed.value = false
  Object.assign(formData, { id: row.id, name: row.name, code: row.code })
  menuOptions.value = []
  treeNodeAll.value = false
  menuExpand.value = false
  treeRef.value?.setCheckedKeys([])
  try {
    const [menus, menuIds] = await Promise.all([
      MenuApi.getSimpleMenusList(),
      PermissionApi.getRoleMenuList(row.id),
    ])
    if (version !== requestVersion || !dialogVisible.value) return
    menuOptions.value = handleTree(menus)
    await nextTick()
    if (version !== requestVersion || !dialogVisible.value) return
    menuIds.forEach((menuId: number) => treeRef.value?.setChecked(menuId, true, false))
  }
  catch {
    if (version === requestVersion) loadFailed.value = true
  }
  finally {
    if (version === requestVersion) formLoading.value = false
  }
}
defineExpose({ open })

async function submitForm() {
  if (formLoading.value || loadFailed.value || !formData.id || !treeRef.value) return
  formLoading.value = true
  try {
    await PermissionApi.assignRoleMenu({
      roleId: formData.id,
      menuIds: [
        ...treeRef.value.getCheckedKeys(false),
        ...treeRef.value.getHalfCheckedKeys(),
      ] as number[],
    })
    message.success(t('common.updateSuccess'))
    dialogVisible.value = false
    emit('success')
  }
  finally {
    formLoading.value = false
  }
}

function handleCheckedTreeNodeAll() {
  treeRef.value?.setCheckedKeys(treeNodeAll.value ? menuOptions.value.map(menu => menu.id) : [])
}

function handleCheckedTreeExpand() {
  const nodes = treeRef.value?.store.nodesMap
  if (!nodes) return
  Object.values(nodes).forEach(node => node.expanded = menuExpand.value)
}
</script>

<template>
  <Dialog v-model="dialogVisible" title="菜单与按钮权限" @close="requestVersion++">
    <el-alert
      title="仅可分配本站已开通且您有权管理的菜单和按钮权限，首页统计也可单独授权。"
      type="info"
      :closable="false"
      class="mb-4"
    />
    <el-alert v-if="loadFailed" title="权限加载失败，请关闭后重试" type="error" :closable="false" class="mb-4" />
    <el-form v-loading="formLoading" :model="formData" label-width="80px">
      <el-form-item label="角色名称">
        <el-tag>{{ formData.name }}</el-tag>
      </el-form-item>
      <el-form-item label="角色标识">
        <el-tag>{{ formData.code }}</el-tag>
      </el-form-item>
      <el-form-item label="菜单权限">
        <el-card class="h-400px w-full !overflow-y-scroll" shadow="never">
          <template #header>
            全选/全不选：
            <el-switch v-model="treeNodeAll" :disabled="formLoading || loadFailed" @change="handleCheckedTreeNodeAll" />
            全部展开/折叠：
            <el-switch v-model="menuExpand" @change="handleCheckedTreeExpand" />
          </template>
          <el-tree
            ref="treeRef"
            :data="menuOptions"
            :props="defaultProps"
            empty-text="暂无可分配的菜单权限"
            node-key="id"
            show-checkbox
          />
        </el-card>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button :disabled="formLoading || loadFailed" :loading="formLoading" type="primary" @click="submitForm">
        确定
      </el-button>
      <el-button @click="dialogVisible = false">
        取消
      </el-button>
    </template>
  </Dialog>
</template>
