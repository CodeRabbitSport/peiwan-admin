<script lang="ts" setup>
import type { RouteRecordRaw } from 'vue-router'

import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import * as TenantApi from '@/api/system/tenant'
import { CACHE_KEY, useCache } from '@/hooks/web/useCache'
import { useMessage } from '@/hooks/web/useMessage'
import { usePermissionStore } from '@/store/modules/permission'
import { useTagsViewStore } from '@/store/modules/tagsView'
import { getVisitTenantId, setVisitTenantId } from '@/utils/auth'

const message = useMessage()
const router = useRouter()
const permissionStore = usePermissionStore()
const tagsViewStore = useTagsViewStore()
const { wsCache } = useCache()

const value = ref<number | undefined>(Number(getVisitTenantId()) || undefined)
const tenants = ref<TenantApi.TenantVO[]>([])
const switching = ref(false)

async function handleChange(id: number | string | undefined) {
  switching.value = true
  try {
    const tenantId = Number(id) || undefined
    value.value = tenantId
    if (tenantId) setVisitTenantId(tenantId)
    else wsCache.delete(CACHE_KEY.VisitTenantId)

    // 访问上下文改变后，菜单、已注册路由及缓存标签页一起切换。
    permissionStore.addRouters.forEach((route) => {
      if (route.name && router.hasRoute(route.name)) router.removeRoute(route.name)
    })
    permissionStore.generateRoutes()
    permissionStore.setMenuTabRouters([])
    tagsViewStore.$reset()
    permissionStore.getAddRouters.forEach((route) => {
      router.addRoute(route as unknown as RouteRecordRaw)
    })

    // 经过重定向页卸载上一租户的页面，避免首页相同时复用旧数据。
    await router.replace('/redirect/index')
    const tenant = tenants.value.find(item => item.id === tenantId)
    if (permissionStore.getPerspective === 'hq') message.success('已返回总站')
    else if (tenant) message.success(`切换当前租户为: ${tenant.name}`)
  }
  finally {
    switching.value = false
  }
}

onMounted(async () => {
  tenants.value = await TenantApi.getTenantList()
})
</script>

<template>
  <div>
    <el-select
      v-model="value"
      filterable
      placeholder="请选择租户"
      class="!w-180px"
      :loading="switching"
      :disabled="switching"
      clearable
      @change="handleChange"
    >
      <el-option v-for="item in tenants" :key="item.id" :label="item.name" :value="item.id" />
    </el-select>
  </div>
</template>
