<script setup lang="ts">
import type { Field } from '../catalog'
import type { SettingsStore } from '../useSettings'

import { ElMessage } from 'element-plus'
import { computed, reactive, watch } from 'vue'

import '../components/field.css'

const props = defineProps<{ field: Field, store: SettingsStore }>()
const ITEMS = [
  { key: 'copywritingConfigEscortText', label: '护航', fallback: '护航' },
  { key: 'copywritingConfigCompanionText', label: '陪玩', fallback: '陪玩' },
  { key: 'copywritingConfigRankText', label: '排行榜', fallback: '排行榜' },
]
const draft = reactive<Record<string, string>>({})
function reset() {
  ITEMS.forEach((i) => {
    draft[i.key] = String(props.store.values[i.key] ?? i.fallback)
  })
}
watch(() => ITEMS.map(i => props.store.values[i.key]), reset, { immediate: true })
const dirty = computed(() => ITEMS.some(i => draft[i.key] !== String(props.store.values[i.key] ?? i.fallback)))
const busy = computed(() => ITEMS.some(i => props.store.saving.has(i.key)))
async function save() {
  try {
    for (const i of ITEMS) await props.store.save(i.key, draft[i.key].trim() || i.fallback)
    ElMessage.success('已保存')
  }
  catch { ElMessage.error('保存失败，请重试') }
}
</script>

<template>
  <div class="setting-field">
    <div class="setting-field__label">
      <strong>{{ field.label }}</strong><small>{{ field.desc }}</small>
    </div>
    <div class="setting-field__control nav-text-control">
      <el-input v-for="i in ITEMS" :key="i.key" v-model="draft[i.key]" maxlength="8" class="w-[180px]!" :placeholder="i.fallback">
        <template #prepend>
          {{ i.label }}
        </template>
      </el-input>
      <template v-if="dirty">
        <el-button data-test="save" type="primary" :loading="busy" @click="save">
          保存
        </el-button>
        <el-button :disabled="busy" @click="reset">
          撤销
        </el-button>
      </template>
    </div>
  </div>
</template>

<style scoped>
@media (max-width: 768px) {
  .nav-text-control {
    width: 100%;
  }
  .nav-text-control :deep(.el-input) {
    width: 100% !important;
  }
  .nav-text-control :deep(.el-input-group__prepend) {
    box-sizing: border-box;
    width: 84px;
    padding: 0 12px;
  }
}
</style>
