<script setup lang="ts">
import type { Field } from '../catalog'
import type { ThemeConfig } from '../format'
import type { SettingsStore } from '../useSettings'

import { ElMessage, ElMessageBox } from 'element-plus'
import { computed, ref } from 'vue'

import UploadImg from '@/components/UploadFile/src/UploadImg.vue'

import { DEFAULT_THEME_COLOR, normalizeTheme, normalizeThemeColor, THEME_DEFAULTS, THEME_FIELDS, THEME_KEYS, themeSaveEntries } from '../format'

import '../components/field.css'

const props = defineProps<{ field: Field, store: SettingsStore }>()
const savedPrimary = computed(() => normalizeThemeColor(props.store.values[THEME_KEYS[0]]))
const savedTheme = computed(() => normalizeTheme(props.store.raw[THEME_KEYS[1]] || props.store.raw[THEME_KEYS[2]] || '', savedPrimary.value))
const open = ref(false)
const theme = ref<ThemeConfig>({ ...savedTheme.value })
const busy = computed(() => THEME_KEYS.some(k => props.store.saving.has(k)))

function edit() {
  theme.value = { ...savedTheme.value }
  open.value = true
}
function setColor(key: keyof ThemeConfig, value: unknown) {
  const v = String(value || '').trim()
  if (THEME_FIELDS.find(f => f.key === key)?.image) {
    theme.value[key] = v
    return
  }
  if (v) theme.value[key] = v.toUpperCase()
}
async function save(next: ThemeConfig = theme.value) {
  try {
    for (const [key, value] of themeSaveEntries(next, next.primaryColor)) await props.store.save(key, value)
    ElMessage.success('主题色系已保存')
    open.value = false
  }
  catch { ElMessage.error('保存失败，部分配置可能已更新，请重新加载确认') }
}
async function savePrimary(value: string | null) {
  if (value) await save({ ...savedTheme.value, primaryColor: normalizeThemeColor(value) })
}
async function restore() {
  try {
    await ElMessageBox.confirm('恢复后全部颜色和主题背景图回到内置默认值，确定吗？', '恢复默认', { type: 'warning' })
  }
  catch { return }
  theme.value = { ...THEME_DEFAULTS, primaryColor: DEFAULT_THEME_COLOR }
}
const swatches = computed(() => ['primaryColor', 'textColor', 'pageBackgroundColor', 'surfaceMutedColor', 'successColor', 'dangerColor']
  .map(k => savedTheme.value[k as keyof ThemeConfig]))
</script>

<template>
  <div class="setting-field">
    <div class="setting-field__label">
      <strong>{{ field.label }}</strong><small>{{ field.desc }}</small>
    </div>
    <div class="setting-field__control">
      <el-color-picker :model-value="savedPrimary" @change="savePrimary" />
      <span class="swatches"><i v-for="(c, i) in swatches" :key="i" :style="{ background: c }" /></span>
      <el-button data-test="edit-theme" @click="edit">
        编辑完整色系
      </el-button>
    </div>
    <el-drawer v-model="open" title="客户端主题色系" size="560px" append-to-body>
      <p class="tip">
        保存后生效到客户端。主题色、色系 JSON 和旧别名一起写入。
      </p>
      <div v-for="f in THEME_FIELDS" :key="f.key" class="setting-field">
        <div class="setting-field__label">
          <strong>{{ f.label }}</strong><small>{{ f.desc }}</small>
        </div>
        <div class="setting-field__control">
          <UploadImg v-if="f.image" :model-value="theme[f.key]" :show-btn-text="false" height="64px" width="120px" @update:model-value="setColor(f.key, $event)" />
          <template v-else>
            <el-color-picker :model-value="theme[f.key]" show-alpha @change="setColor(f.key, $event)" />
            <el-input :model-value="theme[f.key]" maxlength="40" class="w-[180px]!" @update:model-value="setColor(f.key, $event)" />
          </template>
        </div>
      </div>
      <template #footer>
        <el-button @click="restore">
          恢复默认
        </el-button>
        <el-button @click="open = false">
          取消
        </el-button>
        <el-button type="primary" :loading="busy" @click="save()">
          保存色系
        </el-button>
      </template>
    </el-drawer>
  </div>
</template>

<style scoped>
.swatches {
  display: inline-flex;
}
.swatches i {
  width: 18px;
  height: 18px;
  margin-left: -5px;
  border: 2px solid #fff;
  border-radius: 50%;
  box-shadow: 0 0 0 1px var(--el-border-color);
}
.swatches i:first-child {
  margin-left: 0;
}
.tip {
  margin: 0 0 8px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>
