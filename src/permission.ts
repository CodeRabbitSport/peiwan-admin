import type { RouteRecordRaw } from 'vue-router'

import { isAuthExpiredError, isRelogin } from '@/config/axios/service'
import { CACHE_KEY, deleteUserCache, useCache } from '@/hooks/web/useCache'
import { useNProgress } from '@/hooks/web/useNProgress'
import { usePageLoading } from '@/hooks/web/usePageLoading'
import { useTitle } from '@/hooks/web/useTitle'
import { useDictStoreWithOut } from '@/store/modules/dict'
import { usePermissionStoreWithOut } from '@/store/modules/permission'
import { useTagsViewStoreWithOut } from '@/store/modules/tagsView'
import { useUserStoreWithOut } from '@/store/modules/user'
import { getAccessToken, getTenantId, removeToken } from '@/utils/auth'

import router from './router'

const { start, done } = useNProgress()

const { loadStart, loadDone } = usePageLoading()
const { wsCache } = useCache()

const dynamicRouteReloadKey = 'admin:dynamic-route-reloaded'

function clearTenantVisitForTenantAccount() {
  const account = wsCache.get(CACHE_KEY.USER)
  const tenantId = account?.user?.tenantId ?? account?.tenantId ?? getTenantId()
  if (Number(tenantId) !== 1) wsCache.delete(CACHE_KEY.VisitTenantId)
}

function parseURL(url: string | null | undefined): { basePath: string, paramsObject: { [key: string]: string } } {
  // 如果输入为 null 或 undefined，返回空字符串和空对象
  if (url == null) {
    return { basePath: '', paramsObject: {} }
  }

  // 找到问号 (?) 的位置，它之前是基础路径，之后是查询参数
  const questionMarkIndex = url.indexOf('?')
  let basePath = url
  const paramsObject: { [key: string]: string } = {}

  // 如果找到了问号，说明有查询参数
  if (questionMarkIndex !== -1) {
    // 获取 basePath
    basePath = url.substring(0, questionMarkIndex)

    // 从 URL 中获取查询字符串部分
    const queryString = url.substring(questionMarkIndex + 1)

    // 使用 URLSearchParams 遍历参数
    const searchParams = new URLSearchParams(queryString)
    searchParams.forEach((value, key) => {
      // 封装进 paramsObject 对象
      paramsObject[key] = value
    })
  }

  // 返回 basePath 和 paramsObject
  return { basePath, paramsObject }
}

// 路由不重定向白名单
const whiteList = [
  '/login',
  '/social-login',
  '/auth-redirect',
  '/bind',
  '/register',
  '/oauthLogin/gitee',
]

// 路由加载前
router.beforeEach(async (to, from, next) => {
  start()
  loadStart()
  if (getAccessToken()) {
    if (to.path === '/login') {
      next({ path: '/' })
    }
    else {
      // 获取所有字典
      const dictStore = useDictStoreWithOut()
      const userStore = useUserStoreWithOut()
      const permissionStore = usePermissionStoreWithOut()
      if (!dictStore.getIsSetDict) {
        await dictStore.setDictMap()
      }
      if (!userStore.getIsSetUser) {
        isRelogin.show = true
        try {
          await userStore.setUserInfoAction()
        }
        catch (error) {
          if (isAuthExpiredError(error)) {
            removeToken()
            deleteUserCache()
            userStore.resetState()
            next(`/login?redirect=${to.fullPath}`)
            return
          }
          throw error
        }
        finally {
          isRelogin.show = false
        }
        clearTenantVisitForTenantAccount()
        // 在同一标签页换账号时，移除上一账号的动态路由和固定首页。
        if (permissionStore.addRouters.length) {
          permissionStore.addRouters.forEach(route => router.removeRoute(route.name))
          useTagsViewStoreWithOut().$reset()
          permissionStore.setMenuTabRouters([])
        }
        permissionStore.generateRoutes()
        permissionStore.getAddRouters.forEach((route) => {
          router.addRoute(route as unknown as RouteRecordRaw) // 动态添加可访问路由表
        })
        const redirectPath = from.query.redirect || to.path
        // 修复跳转时不带参数的问题
        const redirect = decodeURIComponent(redirectPath as string)
        const { paramsObject: query } = parseURL(redirect)
        const nextData = to.path === redirect ? { ...to, replace: true } : { path: redirect, query }
        next(nextData)
      }
      else if (to.path === '/index' && permissionStore.getPerspective === 'hq') {
        const home = permissionStore.getRouters.find(group => !group.meta.hidden)?.children?.[0]
        next(home ? { name: home.name, replace: true } : { path: '/403', replace: true })
      }
      else {
        next()
      }
    }
  }
  else {
    if (whiteList.includes(to.path)) {
      next()
    }
    else {
      next(`/login?redirect=${to.fullPath}`) // 否则全部重定向到登录页
    }
  }
})

router.afterEach((to) => {
  useTitle(to?.meta?.title as string)
  done() // 结束Progress
  loadDone()
  sessionStorage.removeItem(dynamicRouteReloadKey)
})

// 动态路由组件加载失败时，Vue Router 不会触发 afterEach，页面遮罩会一直保留。
// Vite 热更新或发布后旧模块地址失效时，自动刷新一次即可重新获取路由组件；
// 连续失败则停止重试并释放遮罩，避免页面陷入无限刷新。
router.onError((error) => {
  done()
  loadDone()

  const message = error instanceof Error ? error.message : String(error)
  const isDynamicImportError = /Failed to fetch dynamically imported module|Importing a module script failed|Unable to preload CSS/.test(message)
  if (!isDynamicImportError || sessionStorage.getItem(dynamicRouteReloadKey)) return

  sessionStorage.setItem(dynamicRouteReloadKey, '1')
  window.location.reload()
})
