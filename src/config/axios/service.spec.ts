import type { InternalAxiosRequestConfig } from 'axios'

import axios from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockState = {
  sessionId: 'session-a',
  accessToken: 'old-access',
  refreshToken: 'old-refresh',
  tenantId: 186 as number | undefined,
  visitTenantId: undefined as number | undefined,
}

const confirmMock = vi.fn(() => new Promise(() => {}))
const messageErrorMock = vi.fn()
const notificationErrorMock = vi.fn()
const resetRouterMock = vi.fn()
const deleteUserCacheMock = vi.fn()

vi.mock('element-plus', () => ({
  ElMessage: { error: messageErrorMock },
  ElMessageBox: { confirm: confirmMock },
  ElNotification: { error: notificationErrorMock },
}))

vi.mock('@/router', () => ({
  resetRouter: resetRouterMock,
}))

vi.mock('@/hooks/web/useCache', () => ({
  deleteUserCache: deleteUserCacheMock,
}))

vi.mock('@/hooks/web/useI18n', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

vi.mock('@/utils/auth', () => ({
  getAccessToken: () => mockState.accessToken,
  getAuthSessionId: () => mockState.sessionId,
  getRefreshToken: () => mockState.refreshToken,
  getTenantId: () => mockState.tenantId,
  getVisitTenantId: () => mockState.visitTenantId,
  setTenantId: (tenantId: number) => {
    mockState.tenantId = tenantId
  },
  setToken: (token: { accessToken: string, refreshToken: string }, options?: { preserveSession?: boolean }) => {
    if (!options?.preserveSession) {
      mockState.sessionId = `session-${Date.now()}-${Math.random()}`
    }
    mockState.accessToken = token.accessToken
    mockState.refreshToken = token.refreshToken
  },
  removeToken: () => {
    mockState.sessionId = ''
    mockState.accessToken = ''
    mockState.refreshToken = ''
  },
}))

vi.mock('@/utils/encrypt', () => ({
  ApiEncrypt: {
    getEncryptHeader: () => 'api-encrypt',
    encryptRequest: (data: unknown) => data,
    decryptResponse: (data: unknown) => data,
  },
}))

function okResponse(config: InternalAxiosRequestConfig, data: unknown, status = 200) {
  return {
    data,
    status,
    statusText: 'OK',
    headers: {},
    config,
    request: { responseType: config.responseType },
  }
}

describe('axios service 401 refresh flow', () => {
  beforeEach(() => {
    mockState.sessionId = 'session-a'
    mockState.accessToken = 'old-access'
    mockState.refreshToken = 'old-refresh'
    mockState.tenantId = 186
    mockState.visitTenantId = undefined
    delete axios.defaults.headers.common['tenant-id']
    confirmMock.mockClear()
    messageErrorMock.mockClear()
    notificationErrorMock.mockClear()
    vi.restoreAllMocks()
    vi.resetModules()
  })

  it('deduplicates concurrent 401 refreshes and replays queued requests with new token', async () => {
    const { service, isRelogin } = await import('./service')
    isRelogin.show = false

    let resolveRefresh!: (val: any) => void
    const postSpy = vi.spyOn(axios, 'post').mockImplementation(
      () => new Promise(resolve => (resolveRefresh = resolve)),
    )

    const seenAuthHeaders: string[] = []
    service.defaults.adapter = async (config) => {
      const auth = String(config.headers?.Authorization ?? '')
      seenAuthHeaders.push(auth)
      if (auth === 'Bearer old-access') {
        return okResponse(config, { code: 401, msg: '账号未登录', data: null })
      }
      return okResponse(config, { code: 0, msg: 'success', data: { url: config.url } })
    }

    const p1 = service.get('/a')
    const p2 = service.get('/b')
    const p3 = service.get('/c')

    await vi.waitFor(() => expect(postSpy).toHaveBeenCalledTimes(1))
    expect(postSpy).toHaveBeenCalledWith(
      expect.stringContaining('/system/auth/refresh-token?refreshToken=old-refresh'),
      null,
      expect.objectContaining({ headers: { 'tenant-id': '186' } }),
    )
    expect(axios.defaults.headers.common['tenant-id']).toBeUndefined()

    resolveRefresh({
      data: { code: 0, msg: 'success', data: { accessToken: 'new-access', refreshToken: 'new-refresh' } },
    })

    const results = await Promise.all([p1, p2, p3])
    expect(results).toHaveLength(3)
    expect(postSpy).toHaveBeenCalledTimes(1)
    expect(seenAuthHeaders.filter(h => h === 'Bearer old-access')).toHaveLength(3)
    expect(seenAuthHeaders.filter(h => h === 'Bearer new-access')).toHaveLength(3)
  })

  it('reuses updated token directly when a stale 401 response arrives after refresh', async () => {
    const { service, isRelogin } = await import('./service')
    isRelogin.show = false

    const postSpy = vi.spyOn(axios, 'post').mockResolvedValue({
      data: { code: 0, msg: 'success', data: { accessToken: 'new-access', refreshToken: 'new-refresh' } },
    })

    let releaseLate401!: () => void
    service.defaults.adapter = async (config) => {
      const auth = String(config.headers?.Authorization ?? '')
      if (auth === 'Bearer old-access' && config.url === '/late') {
        await new Promise<void>(resolve => (releaseLate401 = resolve))
        return okResponse(config, { code: 401, msg: '账号未登录', data: null })
      }
      if (auth === 'Bearer old-access') {
        return okResponse(config, { code: 401, msg: '账号未登录', data: null })
      }
      return okResponse(config, { code: 0, msg: 'success', data: 'ok' })
    }

    const latePromise = service.get('/late')
    await service.get('/fast')
    expect(postSpy).toHaveBeenCalledTimes(1)
    expect(mockState.accessToken).toBe('new-access')

    releaseLate401()
    await latePromise
    expect(postSpy).toHaveBeenCalledTimes(1)
  })

  it('rejects queued requests without replaying expired token when refresh fails', async () => {
    const { service, isRelogin, AUTH_EXPIRED_EVENT, isAuthExpiredError } = await import('./service')
    const { useEmitt } = await import('@/hooks/web/useEmitt')
    isRelogin.show = false

    const expiredEvents = vi.fn()
    useEmitt().emitter.on(AUTH_EXPIRED_EVENT, expiredEvents)

    let resolveRefresh!: (val: any) => void
    const postSpy = vi.spyOn(axios, 'post').mockImplementation(
      () => new Promise(resolve => (resolveRefresh = resolve)),
    )

    let adapterCalls = 0
    service.defaults.adapter = async (config) => {
      adapterCalls++
      return okResponse(config, { code: 401, msg: '账号未登录', data: null })
    }

    const p1 = service.get('/a')
    const p2 = service.get('/b')
    const p3 = service.get('/c')

    await vi.waitFor(() => expect(postSpy).toHaveBeenCalledTimes(1))
    resolveRefresh({ data: { code: 400, msg: '无效的刷新令牌', data: null } })

    const settled = await Promise.allSettled([p1, p2, p3])
    expect(settled.every(r => r.status === 'rejected' && isAuthExpiredError(r.reason))).toBe(true)
    // 绝不回放队列：只发了最初的 3 次请求
    expect(adapterCalls).toBe(3)
    expect(postSpy).toHaveBeenCalledTimes(1)
    expect(confirmMock).toHaveBeenCalledTimes(1)
    expect(expiredEvents).toHaveBeenCalledTimes(1)
  })

  it('does not deadlock isRefreshToken when refreshToken is missing', async () => {
    const { service, isRelogin, isAuthExpiredError } = await import('./service')
    isRelogin.show = true // 模拟在登录或守卫期间抑制弹窗
    mockState.refreshToken = ''

    const postSpy = vi.spyOn(axios, 'post').mockResolvedValue({
      data: { code: 0, msg: 'success', data: { accessToken: 'recovered-access', refreshToken: 'recovered-refresh' } },
    })

    service.defaults.adapter = async (config) => {
      const auth = String(config.headers?.Authorization ?? '')
      if (auth === 'Bearer old-access') {
        return okResponse(config, { code: 401, msg: '账号未登录', data: null })
      }
      return okResponse(config, { code: 0, msg: 'success', data: 'ok' })
    }

    await expect(service.get('/first')).rejects.toSatisfy(isAuthExpiredError)
    expect(postSpy).not.toHaveBeenCalled()

    // 恢复 refreshToken 后必须还能正常刷新（未死锁）
    mockState.refreshToken = 'valid-refresh'
    isRelogin.show = false
    await expect(service.get('/second')).resolves.toMatchObject({ data: 'ok' })
    expect(postSpy).toHaveBeenCalledTimes(1)
  })

  it('stops retrying when the retried request still returns 401', async () => {
    const { service, isRelogin, isAuthExpiredError } = await import('./service')
    isRelogin.show = false

    const postSpy = vi.spyOn(axios, 'post').mockResolvedValue({
      data: { code: 0, msg: 'success', data: { accessToken: 'still-bad', refreshToken: 'new-refresh' } },
    })

    let calls = 0
    service.defaults.adapter = async (config) => {
      calls++
      return okResponse(config, { code: 401, msg: '账号未登录', data: null })
    }

    await expect(service.get('/always-401')).rejects.toSatisfy(isAuthExpiredError)
    expect(calls).toBe(2) // 首次 + 重试 1 次
    expect(postSpy).toHaveBeenCalledTimes(1)
  })

  it('reuses token updated by another tab while waiting on Web Locks', async () => {
    const { service, isRelogin } = await import('./service')
    isRelogin.show = false

    const originalLocks = navigator.locks
    const requestLockMock = vi.fn(async (_name: string, cb: () => Promise<unknown>) => {
      // 模拟另一个标签页在当前标签页拿到锁前已完成刷新
      mockState.accessToken = 'tab-a-access'
      mockState.refreshToken = 'tab-a-refresh'
      return await cb()
    })
    Object.defineProperty(navigator, 'locks', {
      configurable: true,
      value: { request: requestLockMock },
    })

    try {
      const postSpy = vi.spyOn(axios, 'post')
      service.defaults.adapter = async (config) => {
        if (config.headers?.Authorization === 'Bearer old-access') {
          return okResponse(config, { code: 401, msg: '账号未登录', data: null })
        }
        return okResponse(config, { code: 0, msg: 'success', data: 'from-tab-a-token' })
      }

      await expect(service.get('/cross-tab')).resolves.toMatchObject({ data: 'from-tab-a-token' })
      expect(requestLockMock).toHaveBeenCalledTimes(1)
      expect(postSpy).not.toHaveBeenCalled()
    }
    finally {
      Object.defineProperty(navigator, 'locks', {
        configurable: true,
        value: originalLocks,
      })
    }
  })

  it('reloads tenantId via standalone axios.get when missing without hitting service interceptor', async () => {
    const { service, isRelogin } = await import('./service')
    isRelogin.show = false
    mockState.tenantId = undefined

    const getSpy = vi.spyOn(axios, 'get').mockResolvedValue({
      data: { code: 0, msg: 'success', data: { id: 186, name: '傲风电竞' } },
    })
    const postSpy = vi.spyOn(axios, 'post').mockResolvedValue({
      data: { code: 0, msg: 'success', data: { accessToken: 'new-access', refreshToken: 'new-refresh' } },
    })

    service.defaults.adapter = async (config) => {
      if (config.url?.includes('get-by-website')) {
        throw new Error('should not route tenant fallback through service instance')
      }
      if (config.headers?.Authorization === 'Bearer old-access') {
        return okResponse(config, { code: 401, msg: '账号未登录', data: null })
      }
      return okResponse(config, { code: 0, msg: 'success', data: 'ok' })
    }

    await expect(service.get('/need-tenant')).resolves.toMatchObject({ data: 'ok' })
    expect(postSpy).toHaveBeenCalledTimes(1)
    if (import.meta.env.VITE_APP_TENANT_ENABLE === 'true') {
      expect(getSpy).toHaveBeenCalledTimes(1)
      expect(mockState.tenantId).toBe(186)
    }
  })

  it('preserves login state when refresh fails with timeout, 502/503, or 429', async () => {
    const { service, isRelogin, AUTH_EXPIRED_EVENT, isAuthExpiredError } = await import('./service')
    const { useEmitt } = await import('@/hooks/web/useEmitt')
    isRelogin.show = false

    const expiredEvents = vi.fn()
    useEmitt().emitter.on(AUTH_EXPIRED_EVENT, expiredEvents)

    service.defaults.adapter = async config => okResponse(config, { code: 401, msg: '账号未登录', data: null })

    for (const transientError of [
      Object.assign(new Error('timeout of 30000ms exceeded'), { code: 'ECONNABORTED' }),
      Object.assign(new Error('Bad Gateway'), { response: { status: 502 } }),
      Object.assign(new Error('Too Many Requests'), { response: { status: 429 } }),
    ]) {
      vi.spyOn(axios, 'post').mockRejectedValueOnce(transientError)
      await expect(service.get('/transient')).rejects.toSatisfy((err: unknown) => !isAuthExpiredError(err))
      expect(confirmMock).not.toHaveBeenCalled()
      expect(expiredEvents).not.toHaveBeenCalled()
      expect(isRelogin.show).toBe(false)
      expect(mockState.refreshToken).toBe('old-refresh')
    }
  })

  it('does not replay account A request with account B token when session changes across tabs', async () => {
    const { service, isRelogin, isAuthSessionChangedError } = await import('./service')
    isRelogin.show = false

    let releaseA!: () => void
    const seenAuths: string[] = []
    service.defaults.adapter = async (config) => {
      seenAuths.push(String(config.headers?.Authorization ?? ''))
      await new Promise<void>(resolve => (releaseA = resolve))
      return okResponse(config, { code: 401, msg: '账号未登录', data: null })
    }

    const postSpy = vi.spyOn(axios, 'post')
    const reqA = service.post('/create-order', { amount: 100 })
    await vi.waitFor(() => expect(seenAuths).toHaveLength(1))

    // 另一标签页切换到账号 B
    mockState.sessionId = 'session-b'
    mockState.accessToken = 'account-b-access'
    mockState.refreshToken = 'account-b-refresh'
    releaseA()

    await expect(reqA).rejects.toSatisfy(isAuthSessionChangedError)
    expect(seenAuths).toEqual(['Bearer old-access'])
    expect(postSpy).not.toHaveBeenCalled()
    expect(confirmMock).not.toHaveBeenCalled()
  })

  it('does not replay request when visitTenantId changes before retry', async () => {
    const { service, isRelogin, isAuthSessionChangedError } = await import('./service')
    isRelogin.show = false
    mockState.visitTenantId = 100

    let releaseRefresh!: (val: any) => void
    vi.spyOn(axios, 'post').mockImplementation(() => new Promise(resolve => (releaseRefresh = resolve)))

    const seenVisitTenants: string[] = []
    service.defaults.adapter = async (config) => {
      seenVisitTenants.push(String(config.headers?.['visit-tenant-id'] ?? ''))
      return okResponse(config, { code: 401, msg: '账号未登录', data: null })
    }

    const req = service.post('/tenant-op')
    await vi.waitFor(() => expect(seenVisitTenants).toHaveLength(1))

    // 刷新进行中，同账号切换访问租户为 200
    mockState.visitTenantId = 200
    releaseRefresh({
      data: { code: 0, msg: 'success', data: { accessToken: 'new-access', refreshToken: 'new-refresh' } },
    })

    await expect(req).rejects.toSatisfy(isAuthSessionChangedError)
    expect(seenVisitTenants).toEqual(['100'])
    expect(mockState.accessToken).toBe('new-access')
    expect(confirmMock).not.toHaveBeenCalled()
  })

  it('discards late refresh token if user logged out while refresh was in flight', async () => {
    const { service, isRelogin } = await import('./service')
    isRelogin.show = false

    let releaseRefresh!: (val: any) => void
    vi.spyOn(axios, 'post').mockImplementation(() => new Promise(resolve => (releaseRefresh = resolve)))
    service.defaults.adapter = async config => okResponse(config, { code: 401, msg: '账号未登录', data: null })

    const req = service.get('/before-logout')
    await vi.waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1))

    // 刷新期间用户退出登录
    mockState.sessionId = ''
    mockState.accessToken = ''
    mockState.refreshToken = ''
    releaseRefresh({
      data: { code: 0, msg: 'success', data: { accessToken: 'zombie-access', refreshToken: 'zombie-refresh' } },
    })

    await expect(req).rejects.toThrow()
    expect(mockState.accessToken).toBe('')
    expect(mockState.refreshToken).toBe('')
  })

  it('blocks further refresh calls while relogin modal is open for the same expired session', async () => {
    const { service, isRelogin, isAuthExpiredError } = await import('./service')
    isRelogin.show = false

    const postSpy = vi.spyOn(axios, 'post').mockResolvedValue({
      data: { code: 400, msg: '无效的刷新令牌', data: null },
    })
    service.defaults.adapter = async config => okResponse(config, { code: 401, msg: '账号未登录', data: null })

    await expect(service.get('/fail-1')).rejects.toSatisfy(isAuthExpiredError)
    await expect(service.get('/fail-2')).rejects.toSatisfy(isAuthExpiredError)
    await expect(service.get('/fail-3')).rejects.toSatisfy(isAuthExpiredError)

    expect(postSpy).toHaveBeenCalledTimes(1)
    expect(confirmMock).toHaveBeenCalledTimes(1)
  })

  it('preserves business error code on HTTP 200 non-success responses', async () => {
    const { service } = await import('./service')
    service.defaults.adapter = async config => okResponse(config, { code: 404, msg: '接口不存在', data: null })

    await expect(service.get('/poll-digest')).rejects.toMatchObject({ code: 404, message: '接口不存在' })
  })
})
