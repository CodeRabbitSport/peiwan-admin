import { cloneDeep } from 'lodash-es'
import { defineStore } from 'pinia'

import { CACHE_KEY, useCache } from '@/hooks/web/useCache'
import remainingRouter from '@/router/modules/remaining'
import { store } from '@/store'
import type { AdminPerspective } from '@/utils/adminMenuOrganizer'
import { organizeAdminRoutes } from '@/utils/adminMenuOrganizer'
import { getTenantId, getVisitTenantId } from '@/utils/auth'
import { flatMultiLevelRoutes, generateRoute, Layout } from '@/utils/routerHelper'

const { wsCache } = useCache()

// 后端菜单和浏览器缓存可能仍包含已移除模块，生成路由前统一过滤。
const removedModulePattern = /^\/?(?:bpm|crm|erp|iot|mall)(?:\/|\?|$)/

function filterRemovedModuleRoutes(routes: AppCustomRouteRecordRaw[]): AppCustomRouteRecordRaw[] {
  return routes.flatMap((route) => {
    if (removedModulePattern.test(route.path) || removedModulePattern.test(route.component || '')) {
      return []
    }
    if (route.children?.length) {
      const children = filterRemovedModuleRoutes(route.children)
      return children.length ? [{ ...route, children }] : []
    }
    return [route]
  })
}

function buildMenuRouters(
  routerMap: AppRouteRecordRaw[],
  perspective: AdminPerspective,
): AppRouteRecordRaw[] {
  const baseRemaining = cloneDeep(remainingRouter)
  const dynamicMenus = cloneDeep(routerMap)

  const homeRoute = baseRemaining.find(item => item.path === '/' && item.name === 'Home')
  const homeIndexChild = homeRoute?.children?.find(child => child.path === 'index')

  if (homeRoute) {
    homeRoute.meta = {
      ...homeRoute.meta,
      hidden: true,
    }
    if (homeRoute.children) {
      homeRoute.children = homeRoute.children.map(child => ({
        ...child,
        meta: { ...child.meta, hidden: true, affix: false },
      }))
    }
  }

  if (perspective === 'tenant' && homeIndexChild) {
    const overviewEntry: AppRouteRecordRaw = {
      ...cloneDeep(homeIndexChild),
      meta: {
        ...homeIndexChild.meta,
        title: '数据概览',
        icon: '',
        hidden: false,
        affix: true,
      },
    }

    const workspaceGroup = dynamicMenus.find(item => item.name === 'TenantWorkspaceRoot')
    if (workspaceGroup) {
      workspaceGroup.children = [overviewEntry, ...(workspaceGroup.children || [])]
    }
    else {
      dynamicMenus.unshift({
        path: '/',
        component: Layout,
        name: 'TenantWorkspaceRoot',
        redirect: '/index',
        meta: {
          title: '工作台',
          icon: 'ep:monitor',
          hidden: false,
          alwaysShow: true,
        },
        children: [overviewEntry],
      })
    }
  }
  else if (perspective === 'hq') {
    // 总站优先进入租户数据看板，无看板权限时固定首个已授权页面。
    const home = dynamicMenus.find(group => !group.meta.hidden)?.children?.[0]
    if (home) home.meta.affix = true
  }

  return baseRemaining.concat(dynamicMenus)
}

export interface PermissionState {
  routers: AppRouteRecordRaw[]
  addRouters: AppRouteRecordRaw[]
  menuTabRouters: AppRouteRecordRaw[]
  perspective: AdminPerspective
  isHqAccount: boolean
}

export const usePermissionStore = defineStore('permission', {
  state: (): PermissionState => ({
    routers: [],
    addRouters: [],
    menuTabRouters: [],
    perspective: 'tenant',
    isHqAccount: false,
  }),
  getters: {
    getRouters(): AppRouteRecordRaw[] {
      return this.routers
    },
    getAddRouters(): AppRouteRecordRaw[] {
      return flatMultiLevelRoutes(cloneDeep(this.addRouters))
    },
    getMenuTabRouters(): AppRouteRecordRaw[] {
      return this.menuTabRouters
    },
    getPerspective(): AdminPerspective {
      return this.perspective
    },
    getIsHqAccount(): boolean {
      return this.isHqAccount
    },
  },
  actions: {
    generateRoutes() {
      const account = wsCache.get(CACHE_KEY.USER)
      const tenantId = account?.user?.tenantId ?? account?.tenantId ?? getTenantId()
      this.isHqAccount = Number(tenantId) === 1
      const visitTenantId = Number(getVisitTenantId())
      const isVisitingTenant = this.isHqAccount && visitTenantId > 0 && visitTenantId !== 1
      this.perspective = this.isHqAccount && !isVisitingTenant ? 'hq' : 'tenant'

      const routes = filterRemovedModuleRoutes(wsCache.get(CACHE_KEY.ROLE_ROUTERS) || [])
      const routerMap = generateRoute(organizeAdminRoutes(routes, { perspective: this.perspective }))
      this.addRouters = routerMap.concat([
        {
          path: '/:path(.*)*',
          component: () => import('@/views/Error/404.vue'),
          name: '404Page',
          meta: {
            hidden: true,
            breadcrumb: false,
          },
        },
      ])
      this.routers = buildMenuRouters(routerMap, this.perspective)
    },
    setMenuTabRouters(routers: AppRouteRecordRaw[]): void {
      this.menuTabRouters = routers
    },
  },
  persist: false,
})

export function usePermissionStoreWithOut() {
  return usePermissionStore(store)
}
