<script setup lang="ts">
import type { Category } from '../catalog'
import type { SettingsStore } from '../useSettings'

import { ElMessage } from 'element-plus'

import { CATEGORIES } from '../catalog'
import SettingsSearch from './SettingsSearch.vue'
import { cardValue, switchKey } from './summary'

const props = defineProps<{ store: SettingsStore }>()
const emit = defineEmits<{ go: [cat: string, tab?: string] }>()
const business = CATEGORIES.filter(c => !c.low)
const low = CATEGORIES.filter(c => c.low)
const count = (c: Category) => c.tabs.reduce((n, t) => n + t.fields.length, 0)
const rows = (c: Category) => c.tabs.flatMap(t => t.fields).slice(0, 6)

async function toggle(key: string, value: boolean) {
  try {
    const ok = await props.store.save(key, value)
    if (ok) ElMessage.success('已保存')
    else ElMessage.warning(props.store.error.value)
  }
  catch { ElMessage.error('保存失败，请重试') }
}
</script>

<template>
  <div class="ov">
    <header class="ov__head">
      <h2>设置中心</h2>
      <span class="ov__hint">卡片上的开关可直接改；点卡片或标签进入设置页</span>
      <SettingsSearch class="ov__search" @go="(c, t) => emit('go', c, t)" />
    </header>
    <div class="ov__grid">
      <section v-for="c in business" :key="c.id" data-test="card" :data-cat="c.id" class="ov__card" @click="emit('go', c.id)">
        <div class="ov__title">
          <span class="ov__icon"><Icon :icon="c.icon" :size="17" /></span><b>{{ c.name }}</b><span class="ov__count">{{ count(c) }} 项</span>
        </div>
        <div class="ov__tabs">
          <span v-for="t in c.tabs" :key="t.id" :data-tab="t.id" role="link" class="ov__tab" @click.stop="emit('go', c.id, t.id)">{{ t.name }}</span>
        </div>
        <div class="ov__rows">
          <div v-for="f in rows(c)" :key="f.label" class="ov__row">
            <span>{{ f.label }}</span>
            <el-switch
              v-if="switchKey(f)" size="small" :model-value="store.values[switchKey(f)!]" :loading="store.saving.has(switchKey(f)!)"
              @click.stop @change="(v: any) => toggle(switchKey(f)!, v)"
            />
            <em v-else>{{ cardValue(f, store) }}</em>
          </div>
        </div>
        <div class="ov__foot">
          <span>{{ count(c) > 6 ? `还有 ${count(c) - 6} 项` : '已显示全部' }}</span><el-button link type="primary">
            进入设置 ›
          </el-button>
        </div>
      </section>
      <section v-for="c in low" :key="c.id" data-test="low" class="ov__low" @click="emit('go', c.id)">
        <span class="ov__icon ov__icon--low"><Icon :icon="c.icon" :size="17" /></span><b>{{ c.name }}</b>
        <span class="ov__count">低频 · {{ count(c) }} 项</span>
        <span v-for="t in c.tabs" :key="t.id" :data-tab="t.id" role="link" class="ov__tab" @click.stop="emit('go', c.id, t.id)">{{ t.name }}</span>
        <el-button class="ov__low-btn">
          进入装修
        </el-button>
      </section>
    </div>
  </div>
</template>

<style scoped>
.ov__head {
  display: flex;
  gap: 12px;
  align-items: center;
  margin-bottom: 14px;
}
.ov__head h2 {
  margin: 0;
  font-size: 18px;
}
.ov__hint {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
.ov__search {
  width: 300px;
  margin-left: auto;
}
.ov__grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}
@media (max-width: 1440px) {
  .ov__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.ov__card,
.ov__low {
  cursor: pointer;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
  transition: border-color 0.15s;
}
.ov__card:hover,
.ov__low:hover {
  border-color: var(--el-color-primary-light-5);
}
.ov__card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
}
.ov__title {
  display: flex;
  gap: 10px;
  align-items: center;
}
.ov__title b {
  font-size: 15px;
}
.ov__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
  border-radius: 8px;
}
.ov__icon--low {
  color: var(--el-text-color-regular);
  background: var(--el-fill-color);
}
.ov__count {
  margin-left: auto;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
.ov__tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.ov__tab {
  padding: 1px 8px;
  font-size: 12px;
  line-height: 20px;
  color: var(--el-text-color-regular);
  cursor: pointer;
  background: var(--el-fill-color);
  border-radius: 4px;
}
.ov__tab:hover {
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}
.ov__rows {
  flex: 1;
}
.ov__row {
  display: flex;
  gap: 8px;
  align-items: center;
  height: 30px;
  font-size: 13px;
  color: var(--el-text-color-regular);
  border-bottom: 1px dashed var(--el-border-color-lighter);
}
.ov__row:last-child {
  border-bottom: 0;
}
.ov__row span {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ov__row em {
  max-width: 50%;
  overflow: hidden;
  font-size: 12px;
  font-style: normal;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ov__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
.ov__low {
  display: flex;
  grid-column: 1 / -1;
  gap: 12px;
  align-items: center;
  padding: 12px 16px;
  background: var(--el-fill-color-lighter);
}
.ov__low-btn {
  margin-left: auto;
}
@media (max-width: 768px) {
  .ov__head {
    flex-direction: column;
    align-items: stretch;
  }
  .ov__search {
    width: 100%;
    margin-left: 0;
  }
  .ov__grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .ov__low {
    flex-wrap: wrap;
  }
}
</style>
