import { onDeactivated, onUnmounted } from 'vue'

export interface SmartPollingOptions {
  /** 基础轮询间隔（毫秒） */
  intervalMs: number
  /** 即使版本摘要未变，也强制全量校对的最大兜底间隔（毫秒，默认 60s，防旁路直接改库） */
  fullFallbackMs?: number
  /** 连续失败后的最大退避间隔（毫秒，默认 intervalMs * 4） */
  maxBackoffMs?: number
  /** 可选：轻量版本摘要探测（返回字符串；若端点不存在则降级直接执行 task） */
  fetchDigest?: () => Promise<string | null | undefined>
  /** 可选：自定义摘要探测报错时是否降级执行 task（默认仅 404/405/501 降级） */
  shouldFallbackOnDigestError?: (error: unknown) => boolean
  /** 实际拉取任务；传入本次单调递增序号与过期检查函数 */
  task: (ctx: { seq: number; isStale: () => boolean }) => Promise<void> | void
  /** 可选：动态判断是否允许本轮执行（返回 false 则跳过但保持调度） */
  shouldRun?: () => boolean
  /** 是否在浏览器标签页隐藏时暂停轮询（默认 true） */
  pauseOnHidden?: boolean
  /** 是否自动在 onDeactivated / onUnmounted 时停止（默认 true） */
  autoCleanup?: boolean
  /** 测试注入时钟 */
  now?: () => number
  /** 测试注入定时器 */
  scheduler?: {
    setTimeout: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>
    clearTimeout: (id: ReturnType<typeof setTimeout>) => void
  }
  /** 测试注入可见性检查 */
  isHidden?: () => boolean
}

export interface SmartPollingController {
  start: (immediate?: boolean) => void
  stop: () => void
  triggerNow: (forceFull?: boolean) => Promise<void>
  resetDigest: () => void
  invalidate: () => number
  getStats: () => {
    running: boolean
    inFlight: boolean
    seq: number
    consecutiveErrors: number
    digestHits: number
    fullFetches: number
  }
}

/**
 * 纯状态机核心（可脱离 Vue 生命周期直接进行 Vitest + fast-check 属性测试）。
 *
 * 保证以下不变量：
 * 1. 单飞防重（inFlight=true 时绝不并发重入）。
 * 2. 单调序号（seq 严格递增，任何过期异步响应均被 isStale() 识别并拦截）。
 * 3. 切屏暂停、恢复即刷；stop() 后定时器归零，不产生泄漏。
 * 4. 摘要一致且未超 fullFallbackMs 时跳过重查询；摘要探测失败时自动降级全量刷新。
 * 5. 错误指数退避严格受 [intervalMs, maxBackoffMs] 约束，成功后立即复位。
 */
function isDigestEndpointUnavailable(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const maybe = error as { response?: { status?: number }, status?: number, code?: number | string }
  const httpStatus = maybe.response?.status ?? maybe.status
  if (httpStatus === 404 || httpStatus === 405 || httpStatus === 501) {
    return true
  }
  const bizCode = typeof maybe.code === 'number' ? maybe.code : Number(maybe.code)
  return (httpStatus === undefined || httpStatus === 200) && (bizCode === 404 || bizCode === 405 || bizCode === 501)
}

export function createSmartPoller(options: SmartPollingOptions): SmartPollingController {
  const intervalMs = Math.max(200, options.intervalMs)
  const fullFallbackMs = options.fullFallbackMs ?? 60_000
  const maxBackoffMs = Math.max(intervalMs, options.maxBackoffMs ?? intervalMs * 4)
  const pauseOnHidden = options.pauseOnHidden ?? true
  const now = options.now ?? (() => Date.now())
  const sched = options.scheduler ?? {
    setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
    clearTimeout: (id: ReturnType<typeof setTimeout>) => clearTimeout(id)
  }
  const checkHidden =
    options.isHidden ??
    (() => typeof document !== 'undefined' && document.visibilityState === 'hidden')

  let running = false
  let inFlight = false
  let seq = 0
  let consecutiveErrors = 0
  let lastDigest: string | null = null
  let lastFullFetchAt = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let digestHits = 0
  let fullFetches = 0

  function clearTimer() {
    if (timer !== undefined) {
      sched.clearTimeout(timer)
      timer = undefined
    }
  }

  function nextDelayMs(): number {
    if (consecutiveErrors <= 0) return intervalMs
    const factor = Math.pow(2, Math.min(consecutiveErrors, 4))
    return Math.min(maxBackoffMs, Math.round(intervalMs * factor))
  }

  function scheduleNext() {
    clearTimer()
    if (!running) return
    if (pauseOnHidden && checkHidden()) return
    timer = sched.setTimeout(() => {
      timer = undefined
      void runTick(false)
    }, nextDelayMs())
  }

  async function runTick(forceFull: boolean): Promise<void> {
    if (!running && !forceFull) return
    if (inFlight) return
    if (!forceFull && pauseOnHidden && checkHidden()) return
    if (options.shouldRun && !options.shouldRun()) {
      if (running) scheduleNext()
      return
    }

    inFlight = true
    const currentSeq = ++seq
    const isStale = () => currentSeq !== seq
    try {
      let needFull = forceFull || !options.fetchDigest
      if (!needFull && options.fetchDigest) {
        try {
          const digest = await options.fetchDigest()
          if (isStale()) return
          const elapsed = now() - lastFullFetchAt
          if (
            digest &&
            lastDigest !== null &&
            digest === lastDigest &&
            elapsed < fullFallbackMs
          ) {
            digestHits++
            consecutiveErrors = 0
            return
          }
          lastDigest = digest ?? null
          needFull = true
        } catch (error) {
          const shouldFallback = options.shouldFallbackOnDigestError
            ? options.shouldFallbackOnDigestError(error)
            : isDigestEndpointUnavailable(error)
          if (!shouldFallback) {
            throw error
          }
          // 探测端点不可用或旧后端未升级时，透明降级为常规刷新
          lastDigest = null
          needFull = true
        }
      }

      if (needFull && !isStale()) {
        await options.task({ seq: currentSeq, isStale })
        if (!isStale()) {
          fullFetches++
          lastFullFetchAt = now()
          consecutiveErrors = 0
        }
      }
    } catch {
      consecutiveErrors = Math.min(consecutiveErrors + 1, 10)
    } finally {
      inFlight = false
      if (running) {
        scheduleNext()
      }
    }
  }

  const handleVisibility = () => {
    if (!running || !pauseOnHidden) return
    if (checkHidden()) {
      clearTimer()
    } else {
      void runTick(false)
    }
  }

  function start(immediate = false) {
    if (running) {
      if (immediate) void runTick(true)
      return
    }
    running = true
    if (pauseOnHidden && typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility)
    }
    if (immediate) {
      void runTick(true)
    } else {
      scheduleNext()
    }
  }

  function stop() {
    running = false
    seq++
    clearTimer()
    if (pauseOnHidden && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }

  function resetDigest() {
    lastDigest = null
    lastFullFetchAt = 0
  }

  function invalidate() {
    seq++
    return seq
  }

  return {
    start,
    stop,
    triggerNow: (forceFull = true) => {
      if (forceFull) resetDigest()
      return runTick(forceFull)
    },
    resetDigest,
    invalidate,
    getStats: () => ({
      running,
      inFlight,
      seq,
      consecutiveErrors,
      digestHits,
      fullFetches
    })
  }
}

export function useSmartPolling(options: SmartPollingOptions): SmartPollingController {
  const controller = createSmartPoller(options)
  if (options.autoCleanup ?? true) {
    onDeactivated(() => controller.stop())
    onUnmounted(() => controller.stop())
  }
  return controller
}
