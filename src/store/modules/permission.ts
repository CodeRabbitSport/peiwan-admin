import { cloneDeep } from 'lodash-es'
import { defineStore } from 'pinia'

import { CACHE_KEY, useCache } from '@/hooks/web/useCache'
import remainingRouter from '@/router/modules/remaining'
import { store } from '@/store'
import type { AdminPerspective } from '@/utils/adminMenuOrganizer'
import { detectHasHqMenus, organizeAdminRoutes } from '@/utils/adminMenuOrganizer'
import { flatMultiLevelRoutes, generateRoute, Layout } from '@/utils/routerHelper'

const { wsCache } = useCache()
const PERSPECTIVE_CACHE_KEY = 'adminPerspective'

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
    const hqDashboardGroup = dynamicMenus.find(item => item.name === 'HqBusinessRoot')
    const hqDashboard = hqDashboardGroup?.children?.find(child => child.name === 'HqTenantDashboard')
    if (hqDashboard) {
      hqDashboard.meta = {
        ...hqDashboard.meta,
        affix: true,
      }
    }
  }

  return baseRemaining.concat(dynamicMenus)
}

export interface PermissionState {
  routers: AppRouteRecordRaw[]
  addRouters: AppRouteRecordRaw[]
  menuTabRouters: AppRouteRecordRaw[]
  perspective: AdminPerspective
  hasHqMenus: boolean
}

export const usePermissionStore = defineStore('permission', {
  state: (): PermissionState => ({
    routers: [],
    addRouters: [],
    menuTabRouters: [],
    perspective: (wsCache.get(PERSPECTIVE_CACHE_KEY) as AdminPerspective) || 'tenant',
    hasHqMenus: false,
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
    getHasHqMenus(): boolean {
      return this.hasHqMenus
    },
  },
  actions: {
    async generateRoutes(): Promise<unknown> {
      return new Promise<void>((resolve) => {
        let res: AppCustomRouteRecordRaw[] = []
        const roleRouters = wsCache.get(CACHE_KEY.ROLE_ROUTERS)
        if (roleRouters) {
          res = roleRouters as AppCustomRouteRecordRaw[]
        }

        const cleanRoutes = filterRemovedModuleRoutes(res)
        this.hasHqMenus = detectHasHqMenus(cleanRoutes)
        if (!this.hasHqMenus && this.perspective !== 'tenant') {
          this.perspective = 'tenant'
          wsCache.set(PERSPECTIVE_CACHE_KEY, 'tenant')
        }

        const organizedRoutes = organizeAdminRoutes(cleanRoutes, {
          perspective: this.perspective,
        })
        const routerMap: AppRouteRecordRaw[] = generateRoute(organizedRoutes)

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
        resolve()
      })
    },
    async setPerspective(next: AdminPerspective): Promise<void> {
      const target: AdminPerspective = this.hasHqMenus ? next : 'tenant'
      this.perspective = target
      wsCache.set(PERSPECTIVE_CACHE_KEY, target)
      await this.generateRoutes()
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
