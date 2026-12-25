import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const cacheStore = new Map<string, any>()

vi.mock('@/hooks/web/useCache', () => ({
  CACHE_KEY: {
    ROLE_ROUTERS: 'roleRouters',
  },
  useCache: () => ({
    wsCache: {
      get: (k: string) => cacheStore.get(k),
      set: (k: string, v: any) => cacheStore.set(k, v),
    },
  }),
}))

vi.mock('@/hooks/web/useI18n', () => ({
  useI18n: () => ({ t: (k: string) => k }),
}))

const { usePermissionStore } = await import('./permission')

describe('permissionStore 双视角菜单与数据概览置顶整合', () => {
  beforeEach(() => {
    cacheStore.clear()
    setActivePinia(createPinia())
  })

  it('租户视角下将「数据概览(/index)」并入「工作台」首项，并隐藏顶层重复 Home 项', async () => {
    cacheStore.set('roleRouters', [
      {
        id: 1,
        parentId: 0,
        path: '/gamer',
        name: '业务',
        visible: true,
        alwaysShow: true,
        children: [
          {
            id: 2,
            parentId: 1,
            path: 'service-order',
            name: '打手单',
            component: 'gamer/serviceorder/index',
            visible: true,
          },
          {
            id: 3,
            parentId: 1,
            path: 'product',
            name: '商品',
            component: 'gamer/product/index',
            visible: true,
          },
        ],
      },
    ])

    const store = usePermissionStore()
    await store.generateRoutes()

    expect(store.getHasHqMenus).toBe(false)
    expect(store.getPerspective).toBe('tenant')

    const visibleMenus = store.getRouters.filter(r => !r.meta?.hidden)
    expect(visibleMenus.map(r => r.meta?.title)).toEqual(['工作台', '商品与游戏'])
    expect(visibleMenus[0].children?.filter(c => !c.meta?.hidden).map(c => c.meta?.title)).toEqual([
      '数据概览',
      '统一订单',
    ])
  })

  it('超管账号调用 setPerspective("hq") 后切换为总站 3 域菜单并将租户数据看板设为 affix', async () => {
    cacheStore.set('roleRouters', [
      {
        id: 1,
        parentId: 0,
        path: '/gamer',
        name: '业务',
        visible: true,
        children: [
          {
            id: 2,
            parentId: 1,
            path: 'product',
            name: '商品',
            component: 'gamer/product/index',
            visible: true,
          },
        ],
      },
      {
        id: 10,
        parentId: 0,
        path: '/system',
        name: '系统',
        visible: true,
        children: [
          {
            id: 11,
            parentId: 10,
            path: 'tenant',
            name: '租户',
            component: 'system/tenant/index',
            visible: true,
          },
          {
            id: 12,
            parentId: 10,
            path: 'menu',
            name: '菜单',
            component: 'system/menu/index',
            visible: true,
          },
        ],
      },
      {
        id: 20,
        parentId: 0,
        path: '/infra',
        name: '运维',
        visible: true,
        children: [
          {
            id: 21,
            parentId: 20,
            path: 'redis',
            name: 'Redis',
            component: 'infra/redis/index',
            visible: true,
          },
        ],
      },
    ])

    const store = usePermissionStore()
    await store.generateRoutes()
    expect(store.getHasHqMenus).toBe(true)

    await store.setPerspective('hq')
    expect(store.getPerspective).toBe('hq')

    const visibleMenus = store.getRouters.filter(r => !r.meta?.hidden)
    expect(visibleMenus.map(r => r.meta?.title)).toEqual([
      '租户经营',
      '系统与通道',
      '运维与审计',
    ])
    const hqDashboard = visibleMenus[0].children?.find(c => c.name === 'HqTenantDashboard')
    expect(hqDashboard?.meta?.affix).toBe(true)
  })
})
