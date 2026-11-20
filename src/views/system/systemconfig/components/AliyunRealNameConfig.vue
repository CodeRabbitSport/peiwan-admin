<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef } from 'vue'

import type { RealNameProvider } from '@/api/gamer/systemconfig'
import { SystemConfigApi } from '@/api/gamer/systemconfig'
import { getTenantId, getVisitTenantId } from '@/utils/auth'

const message = useMessage()
const loading = shallowRef(false)
const saving = shallowRef(false)
const loadError = shallowRef(false)
const provider = shallowRef<RealNameProvider>('aliyun')
const accessKeyId = shallowRef('')
const accessKeySecret = shallowRef('')
const appCode = shallowRef('')
const savedAccessKeyId = shallowRef('')
const secretConfigured = shallowRef(false)
const appCodeConfigured = shallowRef(false)
const isMarket = computed(() => provider.value === 'aliyun-market')
const credentialsConfigured = computed(() => isMarket.value ? appCodeConfigured.value : secretConfigured.value)
let loadedTenantId = ''
let active = true

function currentTenantId() {
  return String(getVisitTenantId() || getTenantId() || '')
}

async function loadConfig() {
  const tenantId = currentTenantId()
  loading.value = true
  loadError.value = false
  provider.value = 'aliyun'
  accessKeyId.value = ''
  accessKeySecret.value = ''
  appCode.value = ''
  savedAccessKeyId.value = ''
  secretConfigured.value = false
  appCodeConfigured.value = false
  loadedTenantId = tenantId
  try {
    const result = await SystemConfigApi.getAliyunRealNameConfig()
    if (!active || currentTenantId() !== tenantId)
      return
    if (String(result.tenantId) !== tenantId)
      throw new Error('租户不一致')
    loadedTenantId = tenantId
    provider.value = result.provider || 'aliyun'
    accessKeyId.value = result.accessKeyId || ''
    savedAccessKeyId.value = accessKeyId.value
    secretConfigured.value = result.secretConfigured
    appCodeConfigured.value = Boolean(result.appCodeConfigured)
  }
  catch {
    if (active && currentTenantId() === tenantId)
      loadError.value = true
  }
  finally {
    if (active && currentTenantId() === tenantId)
      loading.value = false
  }
}

async function saveConfig() {
  if (loading.value || saving.value)
    return
  const tenantId = currentTenantId()
  if (!tenantId || tenantId !== loadedTenantId)
    return message.warning('租户已切换，请重新加载配置后保存')
  const id = accessKeyId.value.trim()
  const secret = accessKeySecret.value.trim()
  const code = appCode.value.trim()
  const selectedProvider = provider.value
  if (isMarket.value && !code && !appCodeConfigured.value)
    return message.warning('请输入便宜接口的AppCode')
  if (!isMarket.value && !id)
    return message.warning('请输入AccessKey ID')
  if (!isMarket.value && !secret && (!secretConfigured.value || id !== savedAccessKeyId.value))
    return message.warning('首次配置或更换AccessKey ID时，请同时填写Secret')
  saving.value = true
  try {
    await SystemConfigApi.saveAliyunRealNameConfig({
      provider: selectedProvider,
      ...(isMarket.value ? { appCode: code || undefined } : { accessKeyId: id, accessKeySecret: secret || undefined }),
    })
    if (!active || currentTenantId() !== tenantId)
      return
    loadedTenantId = tenantId
    if (selectedProvider === 'aliyun') {
      accessKeyId.value = id
      savedAccessKeyId.value = id
      secretConfigured.value = true
    }
    else {
      accessKeyId.value = savedAccessKeyId.value
      appCodeConfigured.value = true
    }
    accessKeySecret.value = ''
    appCode.value = ''
    loadError.value = false
    message.success('实名接口及凭据已保存')
  }
  finally {
    if (active)
      saving.value = false
  }
}

onMounted(loadConfig)
onBeforeUnmount(() => {
  active = false
  accessKeySecret.value = ''
  appCode.value = ''
})
</script>

<template>
  <div class="config-field aliyun-real-name-config">
    <div class="aliyun-real-name-config__heading">
      <strong>实名认证接口</strong>
      <small>仅对当前租户生效，保存后立即使用</small>
    </div>
    <el-alert v-if="loadError" title="配置读取失败，可重新加载或填写完整凭据后保存" type="error" :closable="false" show-icon />
    <div class="aliyun-real-name-config__provider">
      <span>接口选择</span>
      <el-radio-group v-model="provider" :disabled="loading || saving" aria-label="实名认证接口选择">
        <el-radio-button value="aliyun">
          阿里云官方接口
        </el-radio-button>
        <el-radio-button value="aliyun-market">
          便宜接口（云市场）
        </el-radio-button>
      </el-radio-group>
    </div>
    <div v-if="!isMarket" class="aliyun-real-name-config__fields">
      <label>
        <span>AccessKey ID</span>
        <el-input v-model="accessKeyId" :maxlength="128" :disabled="loading || saving" autocomplete="off" placeholder="请输入当前租户的AccessKey ID" />
      </label>
      <label>
        <span>AccessKey Secret</span>
        <el-input
          v-model="accessKeySecret"
          type="password"
          show-password
          :maxlength="256"
          :disabled="loading || saving"
          autocomplete="new-password"
          :placeholder="secretConfigured ? '已配置，留空保留原Secret' : '请输入AccessKey Secret'"
        />
      </label>
    </div>
    <div v-else class="aliyun-real-name-config__fields">
      <label>
        <span>AppCode</span>
        <el-input
          v-model="appCode"
          type="password"
          show-password
          :maxlength="256"
          :disabled="loading || saving"
          autocomplete="new-password"
          :placeholder="appCodeConfigured ? '已配置，留空保留原AppCode' : '请输入当前租户的AppCode'"
        />
      </label>
      <div class="aliyun-real-name-config__hint">
        使用所购商品的 AppCode，
        <el-link href="https://market.aliyun.com/detail/cmapi00070693" target="_blank" rel="noopener noreferrer" type="primary">
          查看接口商品
        </el-link>
      </div>
    </div>
    <div class="aliyun-real-name-config__actions">
      <el-tag :type="credentialsConfigured ? 'success' : 'info'">
        {{ credentialsConfigured ? (isMarket ? 'AppCode 已配置' : 'Secret 已配置') : '尚未配置' }}
      </el-tag>
      <el-button :loading="loading" :disabled="saving" @click="loadConfig">
        重新加载
      </el-button>
      <el-button v-hasPermi="['gamer:system-config:update']" type="primary" :loading="saving" :disabled="loading" @click="saveConfig">
        保存实名配置
      </el-button>
    </div>
    <small class="aliyun-real-name-config__hint">
      {{ isMarket ? 'AppCode 不回显明文，留空保留原值。' : 'Secret 不回显明文；更换 AccessKey ID 时，请一并填写新的 Secret。' }}
      切换接口后点击“保存实名配置”生效，已保存的另一套凭据会保留。
    </small>
  </div>
</template>

<style scoped>
.aliyun-real-name-config {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.aliyun-real-name-config__heading,
.aliyun-real-name-config__provider,
.aliyun-real-name-config__fields label {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.aliyun-real-name-config__heading strong {
  font-size: 14px;
}

.aliyun-real-name-config__heading small,
.aliyun-real-name-config__hint {
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 18px;
}

.aliyun-real-name-config__fields {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 14px;
  font-size: 13px;
}

.aliyun-real-name-config__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

@media (max-width: 768px) {
  .aliyun-real-name-config__fields {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
