import { pathResolve } from './routerHelper'

/** 合并菜单入口，保留原订单地址作为类型重定向。只处理已授权下发的菜单。 */
export function mergeOrderRoutes(routes: AppCustomRouteRecordRaw[]): AppCustomRouteRecordRaw[] {
  const entries: { route: AppCustomRouteRecordRaw, path: string, type: 'fighter' | 'companion' }[]
    = []
  function collect(items: AppCustomRouteRecordRaw[], parent = '') {
    for (const route of items) {
      const path = route.path.startsWith('/') ? route.path : pathResolve(parent, route.path)
      const component = (route.component || '').replace(/^\//, '').split('?')[0]
      if (component === 'gamer/serviceorder/index' || component === 'gamer/accorder/index') {
        entries.push({
          route,
          path,
          type: component.includes('/accorder/') ? 'companion' : 'fighter',
        })
      }
      if (route.children) collect(route.children, path)
    }
  }
  collect(routes)
  const visibleEntries = entries.filter(item => item.route.visible !== false)
  const canonical = visibleEntries.find(item => item.type === 'fighter') || visibleEntries[0]
  if (!canonical) return routes
  const types = [...new Set(visibleEntries.map(item => item.type))].join(',')
  const entryMap = new Map(entries.map(item => [item.route, item]))
  function merge(items: AppCustomRouteRecordRaw[]): AppCustomRouteRecordRaw[] {
    return items.map((route) => {
      const entry = entryMap.get(route)
      if (entry === canonical) {
        return {
          ...route,
          name: '订单列表',
          componentName: 'OrderManagement',
          component: `gamer/orders/index?orderTypes=${types}&initialType=${canonical.type}`,
          keepAlive: true,
        }
      }
      if (entry && entry.route.visible !== false) {
        return { ...route, visible: false, redirect: `${canonical.path}?type=${entry.type}` }
      }
      if (route.children) {
        const children = merge(route.children)
        return {
          ...route,
          children,
          visible: children.every(child => child.visible === false) ? false : route.visible,
        }
      }
      return { ...route }
    })
  }
  return merge(routes)
}
