import type { AxiosError, AxiosInstance, AxiosResponse, InternalAxiosRequestConfig } from 'axios'

import axios from 'axios'
import { ElMessage, ElMessageBox, ElNotification } from 'element-plus'
import qs from 'qs'

import { config } from '@/config/axios/config'
import { deleteUserCache } from '@/hooks/web/useCache'
import { useEmitt } from '@/hooks/web/useEmitt'
import { resetRouter } from '@/router'
import {
  getAccessToken,
  getAuthSessionId,
  getRefreshToken,
  getTenantId,
  getVisitTenantId,
  removeToken,
  setTenantId,
  setToken,
} from '@/utils/auth'
import { ApiEncrypt } from '@/utils/encrypt'

import errorCode from './errorCode'

const tenantEnable = import.meta.env.VITE_APP_TENANT_ENABLE
const { result_code, base_url, request_timeout } = config

// 需要忽略的提示。忽略后，自动 Promise.reject('error')
const ignoreMsgs = [
  '无效的刷新令牌', // 刷新令牌被删除时，不用提示
  '刷新令牌已过期', // 使用刷新令牌，刷新获取新的访问令牌时，结果因为过期失败，此时需要忽略。否则，会导致继续 401，无法跳转到登出界面
]
export const AUTH_EXPIRED_ERROR_CODE = 'AUTH_EXPIRED'
export const AUTH_SESSION_CHANGED_ERROR_CODE = 'AUTH_SESSION_CHANGED'
export const AUTH_EXPIRED_EVENT = 'auth-expired'

interface AuthExpiredError extends Error {
  code: typeof AUTH_EXPIRED_ERROR_CODE
  isAuthExpired: true
}

interface AuthSessionChangedError extends Error {
  code: typeof AUTH_SESSION_CHANGED_ERROR_CODE
  isAuthSessionChanged: true
}

interface AuthSessionSnapshot {
  sessionId: string
  accessToken: string
  refreshToken: string
  tenantId: string
  visitTenantId: string
}

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retried401?: boolean
  _sentAccessToken?: string
  _sentSession?: AuthSessionSnapshot
}

interface QueuedRequest {
  sentSession?: AuthSessionSnapshot
  resolve: (token: string) => void
  reject: (error: unknown) => void
}

function createAuthExpiredError(message: string): AuthExpiredError {
  const err = new Error(message) as AuthExpiredError
  err.code = AUTH_EXPIRED_ERROR_CODE
  err.isAuthExpired = true
  return err
}

function createAuthSessionChangedError(message: string): AuthSessionChangedError {
  const err = new Error(message) as AuthSessionChangedError
  err.code = AUTH_SESSION_CHANGED_ERROR_CODE
  err.isAuthSessionChanged = true
  return err
}

export function isAuthExpiredError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const maybe = error as { code?: string, isAuthExpired?: boolean }
  return maybe.isAuthExpired === true || maybe.code === AUTH_EXPIRED_ERROR_CODE
}

export function isAuthSessionChangedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const maybe = error as { code?: string, isAuthSessionChanged?: boolean }
  return maybe.isAuthSessionChanged === true || maybe.code === AUTH_SESSION_CHANGED_ERROR_CODE
}

function readAuthSession(): AuthSessionSnapshot {
  return {
    sessionId: getAuthSessionId(),
    accessToken: getAccessToken() || '',
    refreshToken: getRefreshToken() || '',
    tenantId: getTenantId() != null ? String(getTenantId()) : '',
    visitTenantId: getVisitTenantId() != null ? String(getVisitTenantId()) : '',
  }
}

function getSessionSignature(session: AuthSessionSnapshot): string {
  return `${session.sessionId}|${session.tenantId}|${session.refreshToken}`
}

function isSameAuthIdentity(a: AuthSessionSnapshot | undefined, b: AuthSessionSnapshot): boolean {
  if (!a) return true
  if (a.sessionId !== b.sessionId) return false
  // 允许从空 tenantId 兜底补全为当前域名租户；但已有租户变更或被清空视为身份变化
  if (a.tenantId && a.tenantId !== b.tenantId) return false
  return true
}

function isSameRequestContext(a: AuthSessionSnapshot | undefined, b: AuthSessionSnapshot): boolean {
  if (!a) return true
  return isSameAuthIdentity(a, b) && a.visitTenantId === b.visitTenantId
}

// 是否显示重新登录
export const isRelogin = { show: false }
// 已确认鉴权失效且重新登录弹窗处于打开状态时的会话签名，阻止弹窗期间重复刷新令牌
let isReloginDialogOpen = false
let expiredSessionSignature: string | null = null
// Axios 无感知刷新令牌，参考 https://www.dashingdog.cn/article/11 与 https://segmentfault.com/a/1190000020210980 实现
// 请求队列
const requestList: QueuedRequest[] = []
// 是否正在刷新中
let isRefreshToken = false
// 请求白名单，无须 token 的接口
const whiteList: string[] = ['/login', '/refresh-token']

// 创建axios实例
const service: AxiosInstance = axios.create({
  baseURL: base_url, // api 的 base_url
  timeout: request_timeout, // 请求超时时间
  withCredentials: false, // 禁用 Cookie 等信息
  // 自定义参数序列化函数
  paramsSerializer: (params) => {
    return qs.stringify(params, { allowDots: true })
  },
})

// request拦截器
service.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // 是否需要设置 token
    let isToken = (config!.headers || {}).isToken === false
    whiteList.some((v) => {
      if (config.url && config.url.includes(v)) {
        return (isToken = false)
      }
    })
    const accessToken = getAccessToken()
    const retryConfig = config as RetryableRequestConfig
    if (accessToken && !isToken) {
      config.headers.Authorization = `Bearer ${accessToken}` // 让每个请求携带自定义token
      retryConfig._sentAccessToken = accessToken
      retryConfig._sentSession = readAuthSession()
    }
    else {
      retryConfig._sentAccessToken = undefined
      retryConfig._sentSession = undefined
    }
    // 设置租户
    if (tenantEnable && tenantEnable === 'true') {
      const tenantId = getTenantId()
      if (tenantId) config.headers['tenant-id'] = tenantId
      // 只有登录时，才设置 visit-tenant-id 访问租户
      const visitTenantId = getVisitTenantId()
      if (config.headers.Authorization && visitTenantId) {
        config.headers['visit-tenant-id'] = visitTenantId
      }
    }
    const method = config.method?.toUpperCase()
    // 防止 GET 请求缓存
    if (method === 'GET') {
      config.headers['Cache-Control'] = 'no-cache'
      config.headers.Pragma = 'no-cache'
    }
    // 自定义参数序列化函数
    else if (method === 'POST') {
      const contentType = config.headers['Content-Type'] || config.headers['content-type']
      if (contentType === 'application/x-www-form-urlencoded') {
        if (config.data && typeof config.data !== 'string') {
          config.data = qs.stringify(config.data)
        }
      }
      // 处理 multipart/form-data 文件上传
      else if (contentType === 'multipart/form-data') {
        if (config.data && !(config.data instanceof FormData)) {
          const formData = new FormData()
          Object.keys(config.data).forEach((key) => {
            formData.append(key, config.data[key])
          })
          config.data = formData
        }
      }
    }
    // 是否 API 加密
    if ((config!.headers || {}).isEncrypt) {
      try {
        // 加密请求数据
        if (config.data) {
          config.data = ApiEncrypt.encryptRequest(config.data)
          // 设置加密标识头
          config.headers[ApiEncrypt.getEncryptHeader()] = 'true'
        }
      }
      catch (error) {
        console.error('请求数据加密失败:', error)
        throw error
      }
    }
    return config
  },
  (error: AxiosError) => {
    // Do something with request error
    console.log(error) // for debug
    return Promise.reject(error)
  },
)

// response 拦截器
service.interceptors.response.use(
  async (response: AxiosResponse<any>) => {
    let { data } = response
    const config = response.config
    if (!data) {
      // 返回“[HTTP]请求没有返回值”;
      throw new Error()
    }

    // 检查是否需要解密响应数据
    const encryptHeader = ApiEncrypt.getEncryptHeader()
    const isEncryptResponse
      = response.headers[encryptHeader] === 'true'
        || response.headers[encryptHeader.toLowerCase()] === 'true'
    if (isEncryptResponse && typeof data === 'string') {
      try {
        // 解密响应数据
        data = ApiEncrypt.decryptResponse(data)
      }
      catch (error) {
        console.error('响应数据解密失败:', error)
        throw new Error(`响应数据解密失败: ${(error as Error).message}`)
      }
    }

    const { t } = useI18n()
    // 未设置状态码则默认成功状态
    // 二进制数据则直接返回，例如说 Excel 导出
    if (
      response.request.responseType === 'blob'
      || response.request.responseType === 'arraybuffer'
    ) {
      // 注意：如果导出的响应为 json，说明可能失败了，不直接返回进行下载
      if (response.data.type !== 'application/json') {
        return response.data
      }
      data = await new Response(response.data).json()
    }
    const code = data.code || result_code
    // 获取错误信息
    const msg = data.msg || errorCode[code] || errorCode.default
    if (ignoreMsgs.includes(msg)) {
      // 如果是忽略的错误码，直接返回 msg 异常
      return Promise.reject(msg)
    }
    else if (code === 401) {
      return handleUnauthorizedResponse(config as RetryableRequestConfig)
    }
    else if (code === 500) {
      ElMessage.error(t('sys.api.errMsg500'))
      return Promise.reject(Object.assign(new Error(msg), { code: 500 }))
    }
    else if (code === 901) {
      ElMessage.error({
        offset: 300,
        dangerouslyUseHTMLString: true,
        message:
          `<div>${
            t('sys.api.errMsg901')
          }</div>`
          + `<div> &nbsp; </div>`
          + `<div>参考 https://doc.iocoder.cn/ 教程</div>`
          + `<div> &nbsp; </div>`
          + `<div>5 分钟搭建本地环境</div>`,
      })
      return Promise.reject(new Error(msg))
    }
    else if (code !== 200) {
      if (msg === '无效的刷新令牌') {
        // hard coding：忽略这个提示，直接登出
        console.log(msg)
        return handleAuthorized()
      }
      else {
        ElNotification.error({ title: msg })
      }
      return Promise.reject(Object.assign(new Error(msg || 'error'), { code }))
    }
    else {
      return data
    }
  },
  (error: AxiosError) => {
    if (error.response?.status === 401 && error.config) {
      return handleUnauthorizedResponse(error.config as RetryableRequestConfig)
    }
    console.log(`err${error}`) // for debug
    let { message } = error
    const { t } = useI18n()
    if (message === 'Network Error') {
      message = t('sys.api.errorMessage')
    }
    else if (message.includes('timeout')) {
      message = t('sys.api.apiTimeoutMessage')
    }
    else if (message.includes('Request failed with status code')) {
      message = t('sys.api.apiRequestFailed') + message.substr(message.length - 3)
    }
    ElMessage.error(message)
    return Promise.reject(error)
  },
)

function isSessionMarkedExpired(session: AuthSessionSnapshot): boolean {
  if (!isRelogin.show) {
    isReloginDialogOpen = false
    expiredSessionSignature = null
    return false
  }
  return isReloginDialogOpen
    && expiredSessionSignature !== null
    && expiredSessionSignature === getSessionSignature(session)
}

function retryWithToken(config: RetryableRequestConfig, token: string) {
  config._retried401 = true
  config._sentAccessToken = token
  config._sentSession = readAuthSession()
  if (config.headers) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return service(config)
}

async function runWithCrossTabRefreshLock<T>(fn: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return await navigator.locks.request('peiwan_admin_refresh_token_lock', async () => await fn())
  }
  return await fn()
}

async function resolveTenantId() {
  const cachedTenantId = getTenantId()
  if (cachedTenantId || tenantEnable !== 'true') {
    return cachedTenantId
  }
  // 使用独立 axios 实例绕过 401 刷新拦截器，避免租户查询返回 401 时与刷新队列互相死锁
  const res = await axios.get(`${base_url}/system/tenant/get-by-website`, {
    params: { website: window.location.hostname },
    timeout: request_timeout,
  })
  const tenantId = res?.data?.data?.id
  if (tenantId) {
    setTenantId(tenantId)
    return tenantId
  }
  return undefined
}

function isRefreshHttpAuthFailure(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const status = (error as { response?: { status?: number } }).response?.status
  return status === 400 || status === 401 || status === 403
}

async function handleUnauthorizedResponse(retryConfig: RetryableRequestConfig) {
  const sentSession = retryConfig._sentSession
  const sentToken = retryConfig._sentAccessToken
  const currentSession = readAuthSession()

  // 其他标签页已退出登录
  if (sentToken && !currentSession.accessToken && !currentSession.refreshToken) {
    return handleAuthorized()
  }

  // 其他标签页已切换账号或切换访问租户，严禁用新上下文重发旧请求，也不要踢出当前有效会话
  if (sentSession && !isSameRequestContext(sentSession, currentSession)) {
    return Promise.reject(createAuthSessionChangedError('登录会话或访问租户已变更，已取消重试'))
  }

  // 重新登录弹窗已打开且当前会话仍为已失效会话，直接拒绝，避免弹窗期间反复调用刷新接口
  if (isSessionMarkedExpired(currentSession)) {
    const { t } = useI18n()
    return Promise.reject(createAuthExpiredError(t('sys.api.timeoutMessage')))
  }

  // 已使用刷新后的令牌重试过但仍 401，直接走重新登录，避免递归
  if (retryConfig._retried401) {
    return handleAuthorized()
  }

  // 当前请求在旧令牌下发出，期间同一会话且同一访问租户已完成刷新，直接用新令牌重试
  if (sentToken && currentSession.accessToken && currentSession.accessToken !== sentToken) {
    return retryWithToken(retryConfig, currentSession.accessToken)
  }

  // 如果当前标签页正在刷新令牌，将请求挂起等待刷新结果
  if (isRefreshToken) {
    return new Promise((resolve, reject) => {
      requestList.push({
        sentSession,
        resolve: (token: string) => {
          const latestSession = readAuthSession()
          if (sentSession && !isSameRequestContext(sentSession, latestSession)) {
            reject(createAuthSessionChangedError('登录会话或访问租户已变更，已取消重试'))
            return
          }
          resolve(retryWithToken(retryConfig, token))
        },
        reject,
      })
    })
  }

  isRefreshToken = true
  try {
    const newToken = await runWithCrossTabRefreshLock(async () => {
      // 拿到跨标签页锁后再核对一次，防止其他标签页已退出、切换账号或刚刚刷新完成
      const lockedSession = readAuthSession()
      if (sentToken && !lockedSession.accessToken && !lockedSession.refreshToken) {
        throw createAuthExpiredError('当前会话已退出')
      }
      if (sentSession && !isSameAuthIdentity(sentSession, lockedSession)) {
        throw createAuthSessionChangedError('登录账号已变更，已取消刷新')
      }
      if (isSessionMarkedExpired(lockedSession)) {
        throw createAuthExpiredError('当前会话已失效')
      }
      if (sentToken && lockedSession.accessToken && lockedSession.accessToken !== sentToken) {
        return lockedSession.accessToken
      }
      const currentRefreshToken = lockedSession.refreshToken
      if (!currentRefreshToken) {
        throw createAuthExpiredError('缺少刷新令牌')
      }

      let refreshTokenRes: AxiosResponse<any>
      try {
        refreshTokenRes = await refreshToken(currentRefreshToken)
      }
      catch (err) {
        // 仅 400/401/403 视为刷新令牌鉴权失效；超时、断网、429、5xx 属于瞬时异常，保留登录态
        if (isRefreshHttpAuthFailure(err)) {
          const msg = (err as { response?: { data?: { msg?: string } } }).response?.data?.msg
          throw createAuthExpiredError(msg || '刷新令牌已失效')
        }
        throw err
      }

      const payload = refreshTokenRes?.data
      const isOk = Boolean(payload && (payload.code === 0 || payload.code === 200) && payload.data?.accessToken)
      if (!isOk) {
        const bizCode = Number(payload?.code)
        // 429 或 5xx 业务码按瞬时异常保留登录态
        if (bizCode === 429 || bizCode >= 500) {
          throw Object.assign(new Error(payload?.msg || '刷新令牌服务暂不可用'), { code: bizCode })
        }
        throw createAuthExpiredError(payload?.msg || '刷新令牌已失效')
      }

      // 写回前再次确认原会话未被退出或切换，防止迟到的刷新结果复活已删除/旧账号令牌
      const afterSession = readAuthSession()
      const stillOriginalSession = Boolean(
        afterSession.refreshToken
        && afterSession.refreshToken === currentRefreshToken
        && isSameAuthIdentity(sentSession, afterSession),
      )
      if (!stillOriginalSession) {
        throw createAuthSessionChangedError('登录会话已变更，放弃写回旧令牌')
      }

      setToken(payload.data, { preserveSession: true })
      isReloginDialogOpen = false
      expiredSessionSignature = null
      return payload.data.accessToken as string
    })

    const queued = requestList.splice(0, requestList.length)
    queued.forEach(item => item.resolve(newToken))

    const latestSession = readAuthSession()
    if (sentSession && !isSameRequestContext(sentSession, latestSession)) {
      return Promise.reject(createAuthSessionChangedError('登录会话或访问租户已变更，已取消重试'))
    }
    return retryWithToken(retryConfig, newToken)
  }
  catch (e) {
    // 刷新失败时直接 reject 队列中的所有请求，严禁用过期令牌回放引发 401 风暴
    const queued = requestList.splice(0, requestList.length)
    if (isAuthExpiredError(e)) {
      queued.forEach(item => item.reject(e))
      return handleAuthorized()
    }
    if (isAuthSessionChangedError(e)) {
      const latestSession = readAuthSession()
      queued.forEach(item => item.reject(e))
      if (!latestSession.accessToken && !latestSession.refreshToken) {
        return handleAuthorized()
      }
      return Promise.reject(e)
    }
    // 瞬时异常（超时 / 断网 / 429 / 5xx / 租户查询暂时失败）：保留登录态，不踢用户下线
    queued.forEach(item => item.reject(e))
    return Promise.reject(e)
  }
  finally {
    isRefreshToken = false
  }
}

async function refreshToken(currentRefreshToken: string) {
  const tenantId = await resolveTenantId()
  if (!tenantId && tenantEnable === 'true') {
    throw new Error('租户标识缺失，暂缓刷新令牌')
  }
  const headers: Record<string, string> = {}
  if (tenantId) {
    headers['tenant-id'] = String(tenantId)
  }
  return await axios.post(
    `${base_url}/system/auth/refresh-token?refreshToken=${encodeURIComponent(currentRefreshToken)}`,
    null,
    { headers, timeout: request_timeout },
  )
}
function handleAuthorized() {
  const { t } = useI18n()
  const { emitter } = useEmitt()
  emitter.emit(AUTH_EXPIRED_EVENT)
  const expiredError = createAuthExpiredError(t('sys.api.timeoutMessage'))
  if (!isRelogin.show) {
    // 如果已经到登录页面则不进行弹窗提示
    if (window.location.href.includes('login')) {
      return Promise.reject(expiredError)
    }
    isRelogin.show = true
    isReloginDialogOpen = true
    expiredSessionSignature = getSessionSignature(readAuthSession())
    ElMessageBox.confirm(t('sys.api.timeoutMessage'), t('common.confirmTitle'), {
      showCancelButton: false,
      closeOnClickModal: false,
      showClose: false,
      closeOnPressEscape: false,
      confirmButtonText: t('login.relogin'),
      type: 'warning',
    }).then(() => {
      resetRouter() // 重置静态路由表
      deleteUserCache() // 删除用户缓存
      removeToken()
      isRelogin.show = false
      isReloginDialogOpen = false
      expiredSessionSignature = null
      // 干掉token后再走一次路由让它过router.beforeEach的校验
      window.location.href = window.location.href
    })
  }
  return Promise.reject(expiredError)
}
export { service }
