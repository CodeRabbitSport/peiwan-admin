<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

import { SystemConfigApi } from '@/api/gamer/systemconfig'
import { getTenantId, getVisitTenantId } from '@/utils/auth'

const message = useMessage()
const loading = ref(false)
const saving = ref(false)
const loadError = ref(false)
const accessKeyId = ref('')
const accessKeySecret = ref('')
const savedAccessKeyId = ref('')
const secretConfigured = ref(false)
let loadedTenantId = ''
let active = true

function currentTenantId() {
  return String(getVisitTenantId() || getTenantId() || '')
}

async function loadConfig() {
  const tenantId = currentTenantId()
  loading.value = true
  loadError.value = false
  accessKeyId.value = ''
  accessKeySecret.value = ''
  savedAccessKeyId.value = ''
  secretConfigured.value = false
  loadedTenantId = tenantId
  try {
    const result = await SystemConfigApi.getAliyunRealNameConfig()
    if (!active || currentTenantId() !== tenantId)
      return
    if (String(result.tenantId) !== tenantId)
      throw new Error('租户不一致')
    loadedTenantId = tenantId
    accessKeyId.value = result.accessKeyId || ''
    savedAccessKeyId.value = accessKeyId.value
    secretConfigured.value = result.secretConfigured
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
  if (!id)
    return message.warning('请输入AccessKey ID')
  if (!secret && (!secretConfigured.value || id !== savedAccessKeyId.value))
    return message.warning('首次配置或更换AccessKey ID时，请同时填写Secret')
  saving.value = true
  try {
    await SystemConfigApi.saveAliyunRealNameConfig({ accessKeyId: id, accessKeySecret: secret || undefined })
    if (!active || currentTenantId() !== tenantId)
      return
    loadedTenantId = tenantId
    accessKeyId.value = id
    savedAccessKeyId.value = id
    accessKeySecret.value = ''
    secretConfigured.value = true
    loadError.value = false
    message.success('阿里云实名配置已保存')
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
})
</script>

<template>
  <div class="config-field aliyun-real-name-config">
    <div class="aliyun-real-name-config__heading">
      <strong>阿里云实名认证</strong>
      <small>仅对当前租户生效，保存后立即使用</small>
    </div>
    <el-alert v-if="loadError" title="配置读取失败，可重新加载或填写完整凭据后保存" type="error" :closable="false" show-icon />
    <div class="aliyun-real-name-config__fields">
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
    <div class="aliyun-real-name-config__actions">
      <el-tag :type="secretConfigured ? 'success' : 'info'">
        {{ secretConfigured ? 'Secret 已配置' : '尚未配置' }}
      </el-tag>
      <el-button :loading="loading" :disabled="saving" @click="loadConfig">
        重新加载
      </el-button>
      <el-button v-hasPermi="['gamer:system-config:update']" type="primary" :loading="saving" :disabled="loading" @click="saveConfig">
        保存实名配置
      </el-button>
    </div>
    <small class="aliyun-real-name-config__hint">Secret 不回显明文；更换 AccessKey ID 时，请一并填写新的 Secret。</small>
  </div>
</template>

<style scoped>
.aliyun-real-name-config {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.aliyun-real-name-config__heading,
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
