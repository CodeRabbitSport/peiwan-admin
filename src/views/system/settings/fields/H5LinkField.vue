<script setup lang="ts">
import type { Field } from '../catalog'
import type { SettingsStore } from '../useSettings'

import { ElMessage, ElMessageBox } from 'element-plus'
import { computed, onMounted, ref } from 'vue'

import { getTenant } from '@/api/system/tenant'
import { getTenantId } from '@/utils/auth'

import { h5Url } from '../format'

import '../components/field.css'

const props = defineProps<{ field: Field, store: SettingsStore }>()
const KEY = 'siteConfigHtmlH5Key'
const domain = ref('')
const key = computed(() => String(props.store.values[KEY] || ''))
const url = computed(() => h5Url(key.value, domain.value || window.location.origin))
onMounted(async () => {
  try {
    const id = getTenantId()
    const tenant = id ? await getTenant(id) : null
    if (tenant?.websites?.length) domain.value = tenant.websites[0]
  }
  catch (error) { console.error('获取租户域名失败:', error) }
})
function randomKey() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  return Array.from({ length: 6 }, () => chars.charAt(Math.floor(Math.random() * chars.length))).join('')
}
async function generate() {
  try {
    await ElMessageBox.confirm(key.value ? '已存在微信防红链接，生成新的将覆盖旧的链接。是否继续？' : '确认生成微信防红链接？', '提示', { confirmButtonText: '确认', cancelButtonText: '取消', type: 'warning' })
  }
  catch { return }
  try {
    await props.store.save(KEY, randomKey())
    ElMessage.success('已生成')
  }
  catch { ElMessage.error('生成失败，请重试') }
}
async function copy() {
  try {
    await navigator.clipboard.writeText(url.value)
    ElMessage.success('已复制')
  }
  catch { ElMessage.warning('复制失败，请手动复制') }
}
</script>

<template>
  <div class="setting-field">
    <div class="setting-field__label">
      <strong>{{ field.label }}</strong><small>{{ field.desc }}</small>
    </div>
    <div class="setting-field__control">
      <el-input :model-value="url" readonly class="w-[360px]!" placeholder="尚未生成" />
      <el-button v-if="url" @click="copy">
        复制
      </el-button>
      <el-button type="primary" :loading="store.saving.has(KEY)" @click="generate">
        {{ key ? '重新生成' : '生成链接' }}
      </el-button>
    </div>
  </div>
</template>
