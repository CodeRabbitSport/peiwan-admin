<script setup lang="ts">
import ApiAccessLogPage from '@/views/infra/apiAccessLog/index.vue'
import ApiErrorLogPage from '@/views/infra/apiErrorLog/index.vue'
import BuildPage from '@/views/infra/build/index.vue'
import CodegenPage from '@/views/infra/codegen/index.vue'
import InfraConfigPage from '@/views/infra/config/index.vue'
import DataSourceConfigPage from '@/views/infra/dataSourceConfig/index.vue'
import DruidPage from '@/views/infra/druid/index.vue'
import InfraFilePage from '@/views/infra/file/index.vue'
import JobPage from '@/views/infra/job/index.vue'
import RedisPage from '@/views/infra/redis/index.vue'
import ServerPage from '@/views/infra/server/index.vue'
import SkywalkingPage from '@/views/infra/skywalking/index.vue'
import SwaggerPage from '@/views/infra/swagger/index.vue'
import WebSocketPage from '@/views/infra/webSocket/index.vue'
import LoginLogPage from '@/views/system/loginlog/index.vue'
import OperateLogPage from '@/views/system/operatelog/index.vue'

defineOptions({ name: 'HqInfraOps' })

const route = useRoute()

const allTabs = [
  { key: 'loginlog', label: '登录审计日志', component: LoginLogPage },
  { key: 'operatelog', label: '操作审计日志', component: OperateLogPage },
  { key: 'apiAccessLog', label: 'API 访问日志', component: ApiAccessLogPage },
  { key: 'apiErrorLog', label: 'API 异常日志', component: ApiErrorLogPage },
  { key: 'job', label: '定时任务调度', component: JobPage },
  { key: 'redis', label: 'Redis 缓存监控', component: RedisPage },
  { key: 'server', label: '服务节点监控', component: ServerPage },
  { key: 'druid', label: '数据库 Druid', component: DruidPage },
  { key: 'config', label: '系统底层参数', component: InfraConfigPage },
  { key: 'file', label: '上传文件列表', component: InfraFilePage },
  { key: 'dataSource', label: '数据源配置', component: DataSourceConfigPage },
  { key: 'codegen', label: '代码生成器', component: CodegenPage },
  { key: 'swagger', label: '接口文档', component: SwaggerPage },
  { key: 'skywalking', label: '链路追踪', component: SkywalkingPage },
  { key: 'webSocket', label: 'WebSocket 测试', component: WebSocketPage },
  { key: 'build', label: '表单构建器', component: BuildPage },
] as const

const availableTabs = computed(() => {
  const raw = String((route.meta.query as Record<string, unknown> | undefined)?.tabs || '')
  if (!raw) return allTabs
  const allowed = new Set(raw.split(',').filter(Boolean))
  const filtered = allTabs.filter(item => allowed.has(item.key))
  return filtered.length ? filtered : allTabs
})

const activeTab = shallowRef<string>('loginlog')

watch(
  () => [route.query.tab, availableTabs.value],
  () => {
    const requested = String(route.query.tab || '')
    if (availableTabs.value.some(t => t.key === requested)) {
      activeTab.value = requested
    }
    else if (!availableTabs.value.some(t => t.key === activeTab.value)) {
      activeTab.value = availableTabs.value[0]?.key || 'loginlog'
    }
  },
  { immediate: true },
)

const currentComponent = computed(
  () => availableTabs.value.find(item => item.key === activeTab.value)?.component || LoginLogPage,
)
</script>

<template>
  <section class="hq-infra-ops">
    <el-tabs v-model="activeTab" class="hub-tabs">
      <el-tab-pane
        v-for="tab in availableTabs"
        :key="tab.key"
        :label="tab.label"
        :name="tab.key"
      />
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
  font-size: 13.5px;
  font-weight: 500;
}
</style>
