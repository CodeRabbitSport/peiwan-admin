<script lang="ts" setup>
// import { CACHE_KEY, useCache } from '@/hooks/web/useCache'
import { AccOrderApi } from '@/api/gamer/accorder'
import { LevelApplyApi } from '@/api/gamer/levelapply'
import { ServiceOrderApi } from '@/api/gamer/serviceorder'
import routerSearch from '@/components/RouterSearch/index.vue'
import { AUTH_EXPIRED_EVENT } from '@/config/axios/service'
import { useDesign } from '@/hooks/web/useDesign'
// import { isDark } from '@/utils/is'
import { useEmitt } from '@/hooks/web/useEmitt'
import { useSmartPolling } from '@/hooks/web/useSmartPolling'
import { useAppStore } from '@/store/modules/app'
import { getAccessToken } from '@/utils/auth'

defineOptions({ name: 'APP' })

const { getPrefixCls } = useDesign()
const prefixCls = getPrefixCls('app')
const appStore = useAppStore()
const currentSize = computed(() => appStore.getCurrentSize)
const greyMode = computed(() => appStore.getGreyMode)
// const { wsCache } = useCache()

// 根据浏览器当前主题设置系统主题色
// const setDefaultTheme = () => {
//   let isDarkTheme = wsCache.get(CACHE_KEY.IS_DARK)
//   if (isDarkTheme === null) {
//     isDarkTheme = isDark()
//   }
//   appStore.setIsDark(isDarkTheme)
// }
// setDefaultTheme()

// 轮询订单和申请，有新数据时播放提醒
const highestOrderId = ref<number | null>(null) // 记录已处理的最大订单 ID
const highestAccOrderId = ref<number | null>(null) // 记录已处理的陪玩订单 ID
const firstLevelApplyId = ref<number | null>(null) // 存储第一条打手申请的 id
const firstCompanionApplyId = ref<number | null>(null) // 存储第一条陪玩申请的 id
const audio = ref<HTMLAudioElement | null>(null) // 音频对象
const orderSoundEnabled = ref(false) // 铃声开关状态

// 初始化音频
onMounted(() => {
  audio.value = new Audio('/order.MP3')
  audio.value.preload = 'auto'
})

// 接收头部的开关事件
useEmitt({
  name: 'order-sound-toggle',
  callback: (enabled: boolean) => {
    orderSoundEnabled.value = enabled
  },
})

// 鉴权失效时立即停止后台轮询，避免弹窗等待期间继续发送 401 请求
useEmitt({
  name: AUTH_EXPIRED_EVENT,
  callback: () => {
    orderSoundEnabled.value = false
    stopPollOrder()
  },
})

const orderReminderPoller = useSmartPolling({
  intervalMs: 10000,
  maxBackoffMs: 60000,
  // 客服常切到微信或其他标签页接单，语音提醒保持后台运行，仍保留单飞防重与错误退避
  pauseOnHidden: false,
  shouldRun: () => orderSoundEnabled.value && Boolean(getAccessToken()),
  task: async () => {
    const results = await Promise.allSettled([pollOrder(), pollApply()])
    const rejected = results.find(item => item.status === 'rejected')
    if (rejected && rejected.status === 'rejected') {
      throw rejected.reason
    }
  },
})

watch(orderSoundEnabled, (enabled) => {
  if (enabled) {
    enableOrderSound()
  }
  else {
    stopPollOrder()
  }
})

async function enableOrderSound() {
  if (!getAccessToken()) return
  await Promise.all([initLatestOrderIds(), initFirstApplyIds()])
  if (!orderSoundEnabled.value || !getAccessToken()) return
  // 初始化已拉取最新游标，避免紧接着重复再发一轮 4 个分页请求
  orderReminderPoller.start(false)
}

// 初始化最新订单 ID 游标（只统计已支付订单）
async function initLatestOrderIds() {
  try {
    const [serviceOrderData, accOrderData] = await Promise.all([
      ServiceOrderApi.getServiceOrderPage({ pageNo: 1, pageSize: 1, payStatus: 1 }),
      AccOrderApi.getAccOrderPage({ pageNo: 1, pageSize: 1, payStatus: 1 }),
    ])
    highestOrderId.value = serviceOrderData.list?.[0]?.id ?? 0
    highestAccOrderId.value = accOrderData.list?.[0]?.id ?? 0
  }
  catch {
    // 初始化失败，忽略
  }
}

// 初始化第一条打手、陪玩申请 id
async function initFirstApplyIds() {
  try {
    const [levelApplyData, companionApplyData] = await Promise.all([
      LevelApplyApi.getLevelApplyPage({ pageNo: 1, pageSize: 1, levelType: 2 }),
      LevelApplyApi.getLevelApplyPage({ pageNo: 1, pageSize: 1, levelType: 1 }),
    ])
    if (levelApplyData.list && levelApplyData.list.length > 0) {
      firstLevelApplyId.value = levelApplyData.list[0].id
    }
    if (companionApplyData.list && companionApplyData.list.length > 0) {
      firstCompanionApplyId.value = companionApplyData.list[0].id
    }
  }
  catch {
    // 初始化失败，忽略
  }
}

function speakNotification(text: string) {
  if (!('speechSynthesis' in window)) return

  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'zh-CN'
  window.speechSynthesis.speak(utterance)
}

// 轮询订单（只统计已支付订单，未支付、已退款都不提醒）
async function pollOrder() {
  const [serviceOrderData, accOrderData] = await Promise.all([
    ServiceOrderApi.getServiceOrderPage({ pageNo: 1, pageSize: 1, payStatus: 1 }),
    AccOrderApi.getAccOrderPage({ pageNo: 1, pageSize: 1, payStatus: 1 }),
  ])
  const currentLatestOrderId = serviceOrderData.list?.[0]?.id
  const currentLatestAccOrderId = accOrderData.list?.[0]?.id
  let hasNewOrder = false

  // 新支付会产生更大的订单 ID；退款、未支付不参与比较，不会再次触发提醒。
  if (typeof currentLatestOrderId === 'number') {
    if (highestOrderId.value !== null && currentLatestOrderId > highestOrderId.value)
      hasNewOrder = true
    highestOrderId.value = Math.max(highestOrderId.value ?? 0, currentLatestOrderId)
  }
  if (typeof currentLatestAccOrderId === 'number') {
    if (highestAccOrderId.value !== null && currentLatestAccOrderId > highestAccOrderId.value)
      hasNewOrder = true
    highestAccOrderId.value = Math.max(highestAccOrderId.value ?? 0, currentLatestAccOrderId)
  }

  if (hasNewOrder && audio.value) {
    audio.value.play().catch(() => {
      // 播放失败，忽略（可能是用户未交互）
    })
  }
}

// 轮询打手、陪玩申请
async function pollApply() {
  const [levelApplyData, companionApplyData] = await Promise.all([
    LevelApplyApi.getLevelApplyPage({ pageNo: 1, pageSize: 1, levelType: 2 }),
    LevelApplyApi.getLevelApplyPage({ pageNo: 1, pageSize: 1, levelType: 1 }),
  ])

  if (levelApplyData.list && levelApplyData.list.length > 0) {
    const currentFirstLevelApplyId = levelApplyData.list[0].id
    if (currentFirstLevelApplyId > (firstLevelApplyId.value ?? 0)) {
      speakNotification('您有新的打手申请，请及时处理')
    }
    firstLevelApplyId.value = currentFirstLevelApplyId
  }

  if (companionApplyData.list && companionApplyData.list.length > 0) {
    const currentFirstCompanionApplyId = companionApplyData.list[0].id
    if (currentFirstCompanionApplyId > (firstCompanionApplyId.value ?? 0)) {
      speakNotification('您有新的陪玩申请，请及时处理')
    }
    firstCompanionApplyId.value = currentFirstCompanionApplyId
  }
}

function stopPollOrder() {
  orderReminderPoller.stop()
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel()
  }
}

// 清理
onUnmounted(() => {
  stopPollOrder()
  if (audio.value) {
    audio.value.pause()
    audio.value = null
  }
})
</script>

<template>
  <ConfigGlobal :size="currentSize">
    <RouterView :class="greyMode ? `${prefixCls}-grey-mode` : ''" />
    <routerSearch />
  </ConfigGlobal>
</template>

<style lang="scss">
$prefix-cls: #{$namespace}-app;

.size {
  width: 100%;
  height: 100%;
}

html,
body {
  @extend .size;

  padding: 0 !important;
  margin: 0;
  overflow: hidden;

  #app {
    @extend .size;
  }
}

.#{$prefix-cls}-grey-mode {
  filter: grayscale(100%);
}
</style>
align items-center
