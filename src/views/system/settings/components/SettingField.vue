<script setup lang="ts">
import type { Field } from '../catalog'
import type { SettingsStore } from '../useSettings'

import { ElMessage } from 'element-plus'
import { computed, ref, watch } from 'vue'

import UploadImg from '@/components/UploadFile/src/UploadImg.vue'
import UploadImgs from '@/components/UploadFile/src/UploadImgs.vue'

import { summaryOf } from '../format'

import './field.css'

const props = defineProps<{ field: Field, store: SettingsStore }>()
const emit = defineEmits<{ saved: [key: string, value: unknown] }>()

const key = computed(() => props.field.key!)
const saved = computed(() => props.store.values[key.value])
const draft = ref<any>(clone(saved.value))
const richOpen = ref(false)
watch(saved, (v) => {
  draft.value = clone(v)
})

function clone(v: unknown) {
  return Array.isArray(v) ? [...v] : v
}
const dirty = computed(() => JSON.stringify(draft.value ?? '') !== JSON.stringify(saved.value ?? ''))
const busy = computed(() => props.store.saving.has(key.value))

async function commit(value = draft.value) {
  try {
    const ok = await props.store.save(key.value, value)
    if (!ok) {
      ElMessage.warning(props.store.error.value)
      draft.value = clone(saved.value)
      return
    }
    ElMessage.success('已保存')
    richOpen.value = false
    emit('saved', key.value, value)
  }
  catch {
    draft.value = clone(saved.value)
    ElMessage.error('保存失败，请重试')
  }
}
function reset() {
  draft.value = clone(saved.value)
}
</script>

<template>
  <div class="setting-field" :class="{ 'setting-field--block': field.type === 'images' }">
    <div class="setting-field__label">
      <strong>{{ field.label }}</strong>
      <small>{{ field.desc }}</small>
    </div>
    <div class="setting-field__control">
      <el-switch v-if="field.type === 'switch'" :model-value="saved" :loading="busy" @change="(v: any) => commit(v)" />
      <template v-else>
        <el-input-number
          v-if="field.type === 'number'" v-model="draft" :min="field.min" :max="field.max"
          :precision="field.precision" controls-position="right" class="w-[160px]!"
        />
        <span v-if="field.type === 'number' && field.unit" class="setting-field__unit">{{ field.unit }}</span>
        <el-input v-if="field.type === 'text'" v-model="draft" clearable class="w-[320px]!" placeholder="未填写" />
        <el-input v-if="field.type === 'textarea'" v-model="draft" type="textarea" :rows="3" class="w-[360px]!" placeholder="未填写" />
        <el-select v-if="field.type === 'select'" v-model="draft" class="w-[200px]!">
          <el-option v-for="o in field.options" :key="o.value" :label="o.label" :value="o.value" />
        </el-select>
        <UploadImg v-if="field.type === 'image'" v-model="draft" height="80px" width="80px" />
        <UploadImgs v-if="field.type === 'images'" v-model="draft" height="80px" width="120px" />
        <template v-if="field.type === 'richtext'">
          <el-tag :type="summaryOf(field, saved) === '已填写' ? 'success' : 'info'">
            {{ summaryOf(field, saved) }}
          </el-tag>
          <el-button data-test="edit-rich" @click="richOpen = true">
            编辑内容
          </el-button>
        </template>
        <template v-if="dirty && field.type !== 'richtext'">
          <el-button data-test="save" type="primary" :loading="busy" @click="commit()">
            保存
          </el-button>
          <el-button data-test="reset" :disabled="busy" @click="reset">
            撤销
          </el-button>
        </template>
      </template>
    </div>
    <el-dialog v-if="field.type === 'richtext'" v-model="richOpen" :title="field.label" width="880px" append-to-body destroy-on-close>
      <Editor v-model="draft" height="460px" />
      <template #footer>
        <el-button @click="reset(); richOpen = false">
          取消
        </el-button>
        <el-button type="primary" :loading="busy" @click="commit()">
          保存
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>
