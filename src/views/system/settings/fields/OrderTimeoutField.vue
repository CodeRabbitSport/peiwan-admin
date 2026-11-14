<script setup lang="ts">
import type { Field } from '../catalog'
import type { TimeUnit } from '../format'
import type { SettingsStore } from '../useSettings'

import { ElMessage } from 'element-plus'
import { computed, ref, watch } from 'vue'

import { fromMinutes, toMinutes } from '../format'

import '../components/field.css'

const props = defineProps<{ field: Field, store: SettingsStore }>()
const KEY = 'siteConfigOrderTimeoutTime'
const minutes = computed(() => Number(props.store.values[KEY] ?? 15))
const value = ref(0)
const unit = ref<TimeUnit>('minute')
function reset() {
  const v = fromMinutes(minutes.value)
  value.value = v.value
  unit.value = v.unit
}
watch(minutes, reset, { immediate: true })
const dirty = computed(() => toMinutes(value.value, unit.value) !== minutes.value)
const busy = computed(() => props.store.saving.has(KEY))
async function save() {
  try {
    await props.store.save(KEY, toMinutes(value.value, unit.value))
    ElMessage.success('已保存')
  }
  catch { ElMessage.error('保存失败，请重试') }
}
defineExpose({ unit })
</script>

<template>
  <div class="setting-field">
    <div class="setting-field__label">
      <strong>{{ field.label }}</strong><small>{{ field.desc }}</small>
    </div>
    <div class="setting-field__control">
      <el-input-number v-model="value" :min="0" :step="1" controls-position="right" class="w-[140px]!" />
      <el-select v-model="unit" class="w-[90px]!">
        <el-option label="分钟" value="minute" /><el-option label="小时" value="hour" /><el-option label="天" value="day" />
      </el-select>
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
