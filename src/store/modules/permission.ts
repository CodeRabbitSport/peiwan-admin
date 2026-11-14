import { cloneDeep } from 'lodash-es'
import { defineStore } from 'pinia'

import { CACHE_KEY, useCache } from '@/hooks/web/useCache'
import remainingRouter from '@/router/modules/remaining'
import { store } from '@/store'
import { mergeOrderRoutes } from '@/utils/orderRoutes'
import { flatMultiLevelRoutes, generateRoute } from '@/utils/routerHelper'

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

export interface PermissionState {
  routers: AppRouteRecordRaw[]
  addRouters: AppRouteRecordRaw[]
  menuTabRouters: AppRouteRecordRaw[]
}

export const usePermissionStore = defineStore('permission', {
  state: (): PermissionState => ({
    routers: [],
    addRouters: [],
    menuTabRouters: [],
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
  },
  actions: {
    async generateRoutes(): Promise<unknown> {
      return new Promise<void>(async (resolve) => {
        // 获得菜单列表，它在登录的时候，setUserInfoAction 方法中已经进行获取
        let res: AppCustomRouteRecordRaw[] = []
        const roleRouters = wsCache.get(CACHE_KEY.ROLE_ROUTERS)
        if (roleRouters) {
          res = roleRouters as AppCustomRouteRecordRaw[]
        }
        const routerMap: AppRouteRecordRaw[] = generateRoute(mergeOrderRoutes(filterRemovedModuleRoutes(res)))
        // 动态路由，404一定要放到最后面
        // preschooler：vue-router@4以后已支持静态404路由，此处可不再追加
        this.addRouters = routerMap.concat([
          {
            path: '/:path(.*)*',
            // redirect: '/404',
            component: () => import('@/views/Error/404.vue'),
            name: '404Page',
            meta: {
              hidden: true,
              breadcrumb: false,
            },
          },
        ])
        // 渲染菜单的所有路由
        this.routers = cloneDeep(remainingRouter).concat(routerMap)
        resolve()
      })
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
