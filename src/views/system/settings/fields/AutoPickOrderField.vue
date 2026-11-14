<script setup lang="ts">
import type { Field } from '../catalog'
import type { SettingsStore } from '../useSettings'

import { ElMessage } from 'element-plus'
import { computed } from 'vue'

import { LevelApply_batchUpdateAllUsersServiceStatus } from '@/api/gamer/levelapply'

import '../components/field.css'

const props = defineProps<{ field: Field, store: SettingsStore }>()
const KEY = 'appConfigEnableAutoPickOrder'
const busy = computed(() => props.store.saving.has(KEY))
async function change(value: boolean) {
  try {
    await props.store.save(KEY, value)
  }
  catch {
    ElMessage.error('保存失败，请重试')
    return
  }
  ElMessage.success('已保存')
  try {
    await LevelApply_batchUpdateAllUsersServiceStatus()
    ElMessage.success('已批量更新所有用户服务状态')
  }
  catch (error) { console.error('批量更新用户服务状态失败:', error) }
}
</script>

<template>
  <div class="setting-field">
    <div class="setting-field__label">
      <strong>{{ field.label }}</strong><small>{{ field.desc }}</small>
    </div>
    <div class="setting-field__control">
      <el-switch :model-value="store.values[KEY]" :loading="busy" @change="(v: any) => change(v)" />
    </div>
  </div>
</template>
