<script setup lang="ts">
import DeptPage from '@/views/system/dept/index.vue'
import OperateLogPage from '@/views/system/operatelog/index.vue'
import PostPage from '@/views/system/post/index.vue'
import RolePage from '@/views/system/role/index.vue'
import SystemUserPage from '@/views/system/user/index.vue'

defineOptions({ name: 'TenantStaffAudit' })

const route = useRoute()

const allTabs = [
  { key: 'user', label: '员工账号管理', icon: 'ep:user', component: SystemUserPage },
  { key: 'role', label: '角色与菜单权限', icon: 'ep:lock', component: RolePage },
  { key: 'operatelog', label: '后台操作日志', icon: 'ep:tickets', component: OperateLogPage },
  { key: 'dept', label: '部门架构', icon: 'ep:office-building', component: DeptPage },
  { key: 'post', label: '岗位管理', icon: 'ep:suitcase', component: PostPage },
] as const

const availableTabs = computed(() => {
  const raw = String((route.meta.query as Record<string, unknown> | undefined)?.tabs || '')
  if (!raw) return allTabs
  const allowed = new Set(raw.split(',').filter(Boolean))
  const filtered = allTabs.filter(item => allowed.has(item.key))
  return filtered.length ? filtered : allTabs
})

const activeTab = shallowRef<string>('user')

watch(
  () => [route.query.tab, availableTabs.value],
  () => {
    const requested = String(route.query.tab || '')
    if (availableTabs.value.some(t => t.key === requested)) {
      activeTab.value = requested
    }
    else if (!availableTabs.value.some(t => t.key === activeTab.value)) {
      activeTab.value = availableTabs.value[0]?.key || 'user'
    }
  },
  { immediate: true },
)

const currentComponent = computed(
  () => availableTabs.value.find(item => item.key === activeTab.value)?.component || SystemUserPage,
)
</script>

<template>
  <section class="staff-audit">
    <el-tabs v-model="activeTab" class="hub-tabs">
      <el-tab-pane v-for="tab in availableTabs" :key="tab.key" :name="tab.key">
        <template #label>
          <span class="flex items-center gap-1.5">
            <Icon :icon="tab.icon" />
            {{ tab.label }}
          </span>
        </template>
      </el-tab-pane>
    </el-tabs>

    <KeepAlive>
      <component :is="currentComponent" :key="activeTab" />
    </KeepAlive>
  </section>
</template>

<style scoped>
.hub-tabs {
  margin-bottom: 14px;
  padding: 0 18px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
}
.hub-tabs :deep(.el-tabs__header) {
  margin-bottom: 0;
}
.hub-tabs :deep(.el-tabs__nav-wrap::after) {
  display: none;
}
.hub-tabs :deep(.el-tabs__item) {
  height: 46px;
  font-size: 14px;
  font-weight: 500;
}
</style>
