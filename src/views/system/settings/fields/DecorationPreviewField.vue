<script setup lang="ts">
import type { Field } from '../catalog'
import type { SettingsStore } from '../useSettings'

import { ElMessage } from 'element-plus'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import { SystemConfigApi } from '@/api/gamer/systemconfig'
import type { PageDecorationPreview } from '@/api/gamer/systemconfig'
import { getTenant } from '@/api/system/tenant'
import { getTenantId } from '@/utils/auth'

import { normalizeTheme, normalizeThemeColor, THEME_KEYS } from '../format'

import '../components/field.css'

const props = defineProps<{ field: Field, store: SettingsStore }>()
const PAGES = [
  { value: 'home', label: '首页', path: '/pages/index/index' },
  { value: 'mine', label: '我的', path: '/pages/me/me' },
  { value: 'order', label: '陪玩下单', path: '/pages/game/orderGrabbing' },
  { value: 'rank', label: '排行榜', path: '/pages/rank/acceptor' },
  { value: 'apply', label: '申请接单', path: '/pages/game/apply' },
]
const page = ref('home')
const info = ref<PageDecorationPreview | null>(null)
const domain = ref('')
const open = ref(false)
const frame = ref<HTMLIFrameElement | null>(null)

const url = computed(() => {
  let raw = info.value?.previewUrl || ''
  const key = String(info.value?.h5Key || props.store.values.siteConfigHtmlH5Key || '').trim()
  if (!raw && key) {
    const d = domain.value || window.location.origin
    try {
      raw = new URL(`/html/${key}`, /^https?:\/\//i.test(d) ? d : `https://${d}`).toString()
    }
    catch { return '' }
  }
  if (!raw) return ''
  try {
    const u = new URL(raw, window.location.origin)
    u.searchParams.set('decorationPreview', '1')
    u.hash = `#${PAGES.find(p => p.value === page.value)!.path}?decorationPreview=1`
    return u.toString()
  }
  catch { return '' }
})

/** 与原页面设置一致的预览消息，内容用已保存的装修配置。 */
function payload() {
  const v = props.store.values
  const color = normalizeThemeColor(v[THEME_KEYS[0]])
  const theme = { ...normalizeTheme(props.store.raw[THEME_KEYS[1]] || props.store.raw[THEME_KEYS[2]] || '', color), primaryColor: color }
  const bg = { home: v.decorationConfigHomeBackground, mine: v.decorationConfigMineBackground, order: v.decorationConfigOrderBackground, rank: v.decorationConfigRankBackground, apply: v.decorationConfigApplyBackground, applyButton: v.decorationConfigApplyButton }
  return { type: 'peiwan-decoration-preview', payload: { themeColor: color, theme, colors: theme, ...theme, backgrounds: bg, homeBackground: bg.home, homeCustomerService: v.decorationConfigHomeCustomerService, mineBackground: bg.mine, orderBackground: bg.order, rankBackground: bg.rank, applyBackground: bg.apply, applyButton: bg.applyButton, navigationTexts: { escort: v.copywritingConfigEscortText, companion: v.copywritingConfigCompanionText, rank: v.copywritingConfigRankText } } }
}
function post() {
  frame.value?.contentWindow?.postMessage(JSON.parse(JSON.stringify(payload())), '*')
}
function onReady(e: MessageEvent) {
  if (!['peiwan-decoration-preview-ready', 'ziniu-decoration-preview-ready'].includes(e.data?.type)) return
  if (frame.value?.contentWindow && e.source === frame.value.contentWindow) post()
}
onMounted(async () => {
  window.addEventListener('message', onReady)
  try {
    info.value = await SystemConfigApi.getPageDecorationPreview()
  }
  catch (error) { console.warn('获取页面装修预览信息失败，将使用本地配置回退:', error) }
  try {
    const id = Number(getTenantId())
    const t = id ? await getTenant(id) : null
    domain.value = String(t?.websites?.[0] || info.value?.websites?.[0] || '').trim()
  }
  catch (error) { console.error('获取租户预览域名失败:', error) }
})
onBeforeUnmount(() => window.removeEventListener('message', onReady))
async function copy() {
  try {
    await navigator.clipboard.writeText(url.value)
    ElMessage.success('预览地址已复制')
  }
  catch { ElMessage.warning('复制失败，请手动复制') }
}
</script>

<template>
  <div class="setting-field">
    <div class="setting-field__label">
      <strong>{{ field.label }}</strong><small>{{ url ? field.desc : '需要先在「站点与渠道 › H5 访问」生成微信防红链接' }}</small>
    </div>
    <div class="setting-field__control">
      <el-select v-model="page" class="w-[120px]!">
        <el-option v-for="p in PAGES" :key="p.value" :label="p.label" :value="p.value" />
      </el-select>
      <el-button :disabled="!url" @click="open = true">
        打开预览
      </el-button>
      <el-button :disabled="!url" @click="copy">
        复制地址
      </el-button>
    </div>
    <el-dialog v-model="open" title="手机端预览" width="440px" append-to-body destroy-on-close>
      <p class="tip">
        显示已保存的装修效果。
      </p>
      <iframe ref="frame" :src="url" class="phone" @load="post" />
      <template #footer>
        <el-button @click="open = false">
          关闭
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.phone {
  display: block;
  width: 375px;
  height: 667px;
  margin: 0 auto;
  border: 1px solid var(--el-border-color);
  border-radius: 16px;
}
.tip {
  margin: 0 0 8px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>
