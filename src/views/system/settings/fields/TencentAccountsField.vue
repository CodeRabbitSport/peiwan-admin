<script setup lang="ts">
import type { Field } from '../catalog'
import type { TencentAccount } from '../tencent'
import type { SettingsStore } from '../useSettings'

import { ElMessage } from 'element-plus'
import { computed, ref } from 'vue'

import { getTenantId, getVisitTenantId } from '@/utils/auth'

import { ACCOUNTS_KEY, generateKey, isSaved, MONITOR_TYPES, monitorUrl, newAccount, parseAccounts, validateAccounts } from '../tencent'

import '../components/field.css'

const props = defineProps<{ field: Field, store: SettingsStore }>()

const parsed = computed(() => parseAccounts(props.store.existing.value))
const saved = computed<TencentAccount[]>(() => (parsed.value.ok ? parsed.value.accounts : []))
const open = ref(false)
const accounts = ref<TencentAccount[]>([])
const active = ref<string[]>([])
const busy = computed(() => props.store.saving.has(ACCOUNTS_KEY))
const tenantId = computed(() => getVisitTenantId() || getTenantId())

function openDialog() {
  accounts.value = saved.value.map(a => ({ ...a }))
  active.value = accounts.value.slice(0, 1).map(a => a.id)
  open.value = true
}
function add() {
  const a = newAccount(accounts.value[0]?.wechatAppId || '')
  accounts.value.push(a)
  active.value.push(a.id)
}
function remove(id: string) {
  accounts.value = accounts.value.filter(a => a.id !== id)
}
async function save() {
  const r = validateAccounts(accounts.value)
  if (!r.ok) {
    ElMessage.warning(r.message)
    active.value = [accounts.value[r.index].id]
    return
  }
  try {
    await props.store.save(ACCOUNTS_KEY, r.accounts)
    accounts.value = r.accounts.map(a => ({ ...a }))
    ElMessage.success('账号配置已保存')
  }
  catch {
    ElMessage.error('保存腾讯广告回传账号失败，请重试')
  }
}
async function copy(url: string) {
  try {
    await navigator.clipboard.writeText(url)
    ElMessage.success('监控连接已复制')
  }
  catch { ElMessage.warning('复制失败，请手动复制连接') }
}
</script>

<template>
  <div class="setting-field">
    <div class="setting-field__label">
      <strong>{{ field.label }}</strong>
      <small>{{ field.desc }}</small>
    </div>
    <div class="setting-field__control">
      <el-tag v-if="!parsed.ok" type="danger">
        回传账号配置格式有误，请检查配置
      </el-tag>
      <el-tag v-else :type="saved.length ? 'primary' : 'info'">
        已保存 {{ saved.length }} 个账号
      </el-tag>
      <el-button data-test="manage" :disabled="!parsed.ok" @click="openDialog">
        管理账号
      </el-button>
    </div>
    <el-dialog v-model="open" title="腾讯广告回传账号" width="860px" append-to-body>
      <p class="tip">
        添加、修改、删除账号或重新生成连接后，点「保存账号配置」生效。每笔符合条件的订单向全部已保存账号回传。
      </p>
      <el-empty v-if="!accounts.length" description="暂无回传账号" :image-size="72" />
      <el-collapse v-else v-model="active">
        <el-collapse-item v-for="(a, i) in accounts" :key="a.id" :name="a.id">
          <template #title>
            <span class="acc-title"><strong>{{ a.name || `未命名账号 ${i + 1}` }}</strong>
              <span>{{ a.accountId || '待填写账号 ID' }}</span>
              <el-tag size="small" :type="isSaved(a, saved) ? 'success' : 'warning'">{{ isSaved(a, saved) ? '已保存' : '未保存' }}</el-tag></span>
          </template>
          <el-form label-width="140px">
            <el-form-item label="账号名称">
              <el-input v-model="a.name" maxlength="60" placeholder="例如：投放账号一，可不填" />
            </el-form-item>
            <el-form-item label="DataNexus 密钥">
              <el-input v-model="a.accessToken" type="password" show-password placeholder="数据源列表中「查看密钥」获取的 access_token" />
            </el-form-item>
            <el-form-item label="腾讯广告账号 ID">
              <el-input v-model="a.accountId" maxlength="32" placeholder="account_id" />
            </el-form-item>
            <el-form-item label="DataNexus 数据源 ID">
              <el-input v-model="a.actionSetId" maxlength="32" placeholder="user_action_set_id" />
            </el-form-item>
            <el-form-item label="微信小程序 AppID">
              <el-input v-model="a.wechatAppId" maxlength="64" placeholder="已在此账号数据源授权的小程序 AppID" />
            </el-form-item>
            <el-form-item label="监控连接密钥">
              <el-button plain type="primary" @click="a.monitorKey = generateKey()">
                {{ a.monitorKey ? '重新生成连接' : '生成监控连接' }}
              </el-button>
              <span class="tip">重新生成并保存后，此账号旧连接失效</span>
            </el-form-item>
          </el-form>
          <template v-if="monitorUrl(a, 'click', tenantId, saved)">
            <p class="tip">
              把下面的连接粘贴到此账号 DataNexus「数据监测 → 广告效果监测」。
            </p>
            <div v-for="m in MONITOR_TYPES" :key="m.type" class="monitor">
              <span>{{ m.title }}</span>
              <el-input :model-value="monitorUrl(a, m.type, tenantId, saved)" readonly />
              <el-button type="primary" @click="copy(monitorUrl(a, m.type, tenantId, saved))">
                复制
              </el-button>
            </div>
          </template>
          <el-alert v-else title="保存账号配置后显示此账号的监控连接。" type="info" :closable="false" />
          <el-button class="mt-12px" type="danger" plain @click="remove(a.id)">
            删除此账号
          </el-button>
        </el-collapse-item>
      </el-collapse>
      <template #footer>
        <el-button data-test="add-account" @click="add">
          添加账号
        </el-button>
        <el-button @click="open = false">
          关闭
        </el-button>
        <el-button data-test="save-accounts" type="primary" :loading="busy" @click="save">
          保存账号配置
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.tip {
  margin: 0 0 12px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
.acc-title {
  display: flex;
  gap: 12px;
  align-items: center;
}
.acc-title span {
  color: var(--el-text-color-secondary);
}
.monitor {
  display: grid;
  grid-template-columns: 72px 1fr auto;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
}
.mt-12px {
  margin-top: 12px;
}
</style>
