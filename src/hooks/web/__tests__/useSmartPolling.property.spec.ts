import { describe, expect, it } from 'vitest'
import { createSmartPoller } from '../useSmartPolling'

/** 确定性 PRNG（Mulberry32），保证属性测试 100% 可复现 */
function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

class FakeScheduler {
  private nextId = 1
  public active = new Map<number, { fn: () => void; delay: number }>()
  public delaysRecorded: number[] = []

  setTimeout = (fn: () => void, ms: number) => {
    const id = this.nextId++
    this.active.set(id, { fn, delay: ms })
    this.delaysRecorded.push(ms)
    return id as unknown as ReturnType<typeof setTimeout>
  }

  clearTimeout = (id: ReturnType<typeof setTimeout>) => {
    this.active.delete(id as unknown as number)
  }

  fireNext() {
    const first = this.active.entries().next()
    if (first.done) return false
    const [id, entry] = first.value
    this.active.delete(id)
    entry.fn()
    return true
  }
}

describe('useSmartPolling property-based invariants (peiwan-admin)', () => {
  it('Property 1: arbitrary start/stop/visibility sequences never leak timers and never run while hidden', () => {
    const rng = mulberry32(2026121401)
    for (let trial = 0; trial < 200; trial++) {
      const sched = new FakeScheduler()
      let hidden = false
      let ranWhileHidden = false
      const poller = createSmartPoller({
        intervalMs: 10000,
        pauseOnHidden: true,
        isHidden: () => hidden,
        scheduler: sched,
        task: () => {
          if (hidden) ranWhileHidden = true
        }
      })

      const steps = 5 + Math.floor(rng() * 20)
      for (let s = 0; s < steps; s++) {
        const op = Math.floor(rng() * 5)
        if (op === 0) poller.start(false)
        else if (op === 1) poller.stop()
        else if (op === 2) {
          hidden = true
        } else if (op === 3) {
          hidden = false
        } else {
          sched.fireNext()
        }
        // 任意时刻活动定时器最多 1 个（杜绝重复 setInterval 叠加）
        expect(sched.active.size).toBeLessThanOrEqual(1)
      }

      poller.stop()
      expect(sched.active.size).toBe(0)
      expect(ranWhileHidden).toBe(false)
    }
  })

  it('Property 2: digest hits skip full fetch within fullFallbackMs; digest change or fallback expiry triggers full fetch', async () => {
    const rng = mulberry32(2026121402)
    for (let trial = 0; trial < 100; trial++) {
      const sched = new FakeScheduler()
      let clock = 1_000_000
      let currentDigest = 'v1:svc:166=1'
      let fullFetchCount = 0
      let digestShouldFail = false

      const poller = createSmartPoller({
        intervalMs: 10_000,
        fullFallbackMs: 60_000,
        pauseOnHidden: false,
        now: () => clock,
        scheduler: sched,
        fetchDigest: async () => {
          if (digestShouldFail) {
            throw Object.assign(new Error('Not Found'), { response: { status: 404 } })
          }
          return currentDigest
        },
        task: async () => {
          fullFetchCount++
        }
      })

      poller.start(false)
      // 首次 tick：lastDigest 为 null，必须拉取一次全量并记录摘要
      await poller.triggerNow(false)
      expect(fullFetchCount).toBe(1)

      let lastSyncedDigest = currentDigest
      let lastFullAt = clock
      for (let tick = 0; tick < 15; tick++) {
        clock += 10_000
        digestShouldFail = rng() < 0.15
        if (rng() < 0.25) {
          currentDigest = `v1:svc:166=${tick + 2}`
        }
        const before = fullFetchCount
        const expectFull =
          digestShouldFail || currentDigest !== lastSyncedDigest || clock - lastFullAt >= 60_000
        await poller.triggerNow(false)
        if (expectFull) {
          expect(fullFetchCount).toBe(before + 1)
          lastSyncedDigest = digestShouldFail ? '' : currentDigest
          lastFullAt = clock
        } else {
          expect(fullFetchCount).toBe(before)
        }
      }
      poller.stop()
    }
  })

  it('Property 3: out-of-order async responses never overwrite newer state (monotonic seq guard)', async () => {
    const rng = mulberry32(2026121403)
    for (let trial = 0; trial < 60; trial++) {
      const sched = new FakeScheduler()
      const resolvers: Array<{ seq: number; resolve: () => void }> = []
      let committedSeq = 0

      const poller = createSmartPoller({
        intervalMs: 1000,
        pauseOnHidden: false,
        scheduler: sched,
        task: ({ seq, isStale }) =>
          new Promise<void>((resolve) => {
            resolvers.push({
              seq,
              resolve: () => {
                if (!isStale()) {
                  expect(seq).toBeGreaterThanOrEqual(committedSeq)
                  committedSeq = seq
                }
                resolve()
              }
            })
          })
      })

      poller.start(false)
      // 模拟发起请求并在未返回前切换筛选条件（invalidate）或停止
      const p1 = poller.triggerNow(true)
      poller.invalidate()
      // 随机乱序完成挂起请求
      while (resolvers.length > 0) {
        const idx = Math.floor(rng() * resolvers.length)
        const item = resolvers.splice(idx, 1)[0]
        item.resolve()
      }
      await p1
      // 被 invalidate 的旧请求绝不能写入 committedSeq
      expect(committedSeq).toBe(0)
      poller.stop()
    }
  })

  it('Property 4: error backoff stays bounded in [intervalMs, maxBackoffMs] and resets on success', async () => {
    const rng = mulberry32(2026121404)
    for (let trial = 0; trial < 80; trial++) {
      const intervalMs = 1000 + Math.floor(rng() * 9000)
      const maxBackoffMs = intervalMs * (2 + Math.floor(rng() * 5))
      const sched = new FakeScheduler()
      let shouldFail = false

      const poller = createSmartPoller({
        intervalMs,
        maxBackoffMs,
        pauseOnHidden: false,
        scheduler: sched,
        task: async () => {
          if (shouldFail) throw new Error('network error')
        }
      })

      poller.start(false)
      for (let step = 0; step < 12; step++) {
        shouldFail = rng() < 0.6
        await poller.triggerNow(true)
        const lastDelay = sched.delaysRecorded[sched.delaysRecorded.length - 1]
        expect(lastDelay).toBeGreaterThanOrEqual(intervalMs)
        expect(lastDelay).toBeLessThanOrEqual(maxBackoffMs)
        if (!shouldFail) {
          expect(lastDelay).toBe(intervalMs)
        }
      }
      poller.stop()
    }
  })

  it('Property 5: concurrent triggers while in-flight are deduplicated (max concurrency = 1)', async () => {
    const sched = new FakeScheduler()
    let active = 0
    let maxActive = 0
    let release!: () => void

    const poller = createSmartPoller({
      intervalMs: 1000,
      pauseOnHidden: false,
      scheduler: sched,
      task: () =>
        new Promise<void>((resolve) => {
          active++
          maxActive = Math.max(maxActive, active)
          release = () => {
            active--
            resolve()
          }
        })
    })

    poller.start(false)
    const p1 = poller.triggerNow(true)
    const p2 = poller.triggerNow(true)
    const p3 = poller.triggerNow(false)
    expect(maxActive).toBe(1)
    expect(poller.getStats().inFlight).toBe(true)
    release()
    await Promise.all([p1, p2, p3])
    expect(poller.getStats().inFlight).toBe(false)
    expect(poller.getStats().fullFetches).toBe(1)
    poller.stop()
  })

  it('Property 6: transient/auth digest errors trigger backoff instead of falling back to full fetch', async () => {
    const sched = new FakeScheduler()
    let fullFetchCount = 0
    const poller = createSmartPoller({
      intervalMs: 10_000,
      maxBackoffMs: 60_000,
      pauseOnHidden: false,
      scheduler: sched,
      fetchDigest: async () => {
        throw Object.assign(new Error('Network Error'), { response: { status: 503 } })
      },
      task: async () => {
        fullFetchCount++
      },
    })

    poller.start(false)
    await poller.triggerNow(false)
    expect(fullFetchCount).toBe(0)
    expect(poller.getStats().consecutiveErrors).toBe(1)
    expect(sched.delaysRecorded[sched.delaysRecorded.length - 1]).toBe(20_000)

    await poller.triggerNow(false)
    expect(fullFetchCount).toBe(0)
    expect(poller.getStats().consecutiveErrors).toBe(2)
    expect(sched.delaysRecorded[sched.delaysRecorded.length - 1]).toBe(40_000)
    poller.stop()
  })

  it('Property 7: business code 404/405/501 (HTTP 200 wrapped) falls back to full fetch', async () => {
    const sched = new FakeScheduler()
    let fullFetchCount = 0
    const poller = createSmartPoller({
      intervalMs: 10_000,
      pauseOnHidden: false,
      scheduler: sched,
      fetchDigest: async () => {
        throw Object.assign(new Error('接口不存在'), { code: 404 })
      },
      task: async () => {
        fullFetchCount++
      },
    })

    poller.start(false)
    await poller.triggerNow(false)
    expect(fullFetchCount).toBe(1)
    expect(poller.getStats().consecutiveErrors).toBe(0)
    poller.stop()
  })
})
