<script setup lang="ts">
import type { Category, Tab } from '../catalog'
import type { SettingsStore } from '../useSettings'

import { computed } from 'vue'

import { originOf } from '../catalog'
import FieldRenderer from './FieldRenderer.vue'
import SettingsSearch from './SettingsSearch.vue'

const props = defineProps<{ store: SettingsStore, category: Category, tab: Tab }>()
const emit = defineEmits<{ go: [cat: string, tab?: string], home: [], saved: [key: string, value: unknown] }>()
const origins = computed(() => [...new Set(props.tab.fields.map(originOf))].join('、'))
const others = computed(() => props.category.tabs.filter(t => t.id !== props.tab.id))
</script>

<template>
  <div class="cp">
    <div class="cp__head">
      <div>
        <div class="cp__crumb">
          <a @click="emit('home')">设置中心</a> / {{ category.name }} / <b>{{ tab.name }}</b>
        </div>
        <h2>{{ category.name }}</h2>
      </div>
      <SettingsSearch class="cp__search" @go="(c, t) => emit('go', c, t)" />
    </div>
    <div class="cp__tabs" role="tablist">
      <a
        v-for="t in category.tabs" :key="t.id" data-test="tab" :data-tab="t.id" role="tab" :aria-selected="t.id === tab.id"
        :class="{ on: t.id === tab.id }" @click="emit('go', category.id, t.id)"
      >{{ t.name }}<span>{{ t.fields.length }}</span></a>
    </div>
    <div class="cp__body">
      <div class="cp__fields">
        <FieldRenderer v-for="f in tab.fields" :key="f.label" :field="f" :store="store" @saved="(k, v) => emit('saved', k, v)" />
        <p class="cp__note">
          <Icon icon="ep:circle-check" class="cp__ok" />开关改完立即生效；输入框、图片和内容改完点「保存」
        </p>
      </div>
      <aside class="cp__aside">
        <div class="cp__box" data-test="location">
          <h5>本页位置</h5><p>设置中心 › {{ category.name }} › {{ tab.name }}</p>
          <p class="cp__muted">
            合并前：{{ origins }}
          </p>
        </div>
        <div v-if="others.length" class="cp__box">
          <h5>同分类的其他 Tab</h5>
          <a v-for="t in others" :key="t.id" class="cp__other" @click="emit('go', category.id, t.id)">› {{ t.name }}：{{ t.fields.map(f => f.label).join('、') }}</a>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.cp {
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
}
.cp__head {
  display: flex;
  gap: 16px;
  align-items: flex-end;
  justify-content: space-between;
  padding: 16px 24px 0;
}
.cp__head h2 {
  margin: 6px 0 0;
  font-size: 18px;
}
.cp__crumb {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
.cp__crumb a {
  cursor: pointer;
}
.cp__crumb a:hover {
  color: var(--el-color-primary);
}
.cp__crumb b {
  font-weight: 500;
  color: var(--el-text-color-primary);
}
.cp__search {
  width: 280px;
}
.cp__tabs {
  display: flex;
  gap: 28px;
  padding: 0 24px;
  margin-top: 14px;
  border-bottom: 1px solid var(--el-border-color-light);
}
.cp__tabs a {
  position: relative;
  padding: 10px 0;
  font-size: 14px;
  color: var(--el-text-color-regular);
  cursor: pointer;
}
.cp__tabs a span {
  margin-left: 4px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
.cp__tabs a.on {
  font-weight: 500;
  color: var(--el-color-primary);
}
.cp__tabs a.on::after {
  position: absolute;
  right: 0;
  bottom: -1px;
  left: 0;
  height: 2px;
  content: '';
  background: var(--el-color-primary);
}
.cp__body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 280px;
  gap: 24px;
  padding: 8px 24px 24px;
}
.cp__note {
  display: flex;
  gap: 6px;
  align-items: center;
  margin: 14px 0 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
.cp__ok {
  color: var(--el-color-success);
}
.cp__aside {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 16px;
}
.cp__box {
  padding: 14px;
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
}
.cp__box h5 {
  margin: 0 0 8px;
  font-size: 13px;
}
.cp__box p {
  margin: 0;
  font-size: 12px;
  color: var(--el-text-color-regular);
}
.cp__muted {
  margin-top: 8px !important;
  color: var(--el-text-color-secondary) !important;
}
.cp__other {
  display: block;
  padding: 4px 0;
  font-size: 12px;
  color: var(--el-text-color-regular);
  cursor: pointer;
}
.cp__other:hover {
  color: var(--el-color-primary);
}
@media (max-width: 1200px) {
  .cp__body {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 768px) {
  .cp__head {
    flex-direction: column;
    align-items: stretch;
    padding: 16px 16px 0;
  }
  .cp__search {
    width: 100%;
  }
  .cp__tabs {
    gap: 20px;
    padding: 0 16px;
    overflow-x: auto;
  }
  .cp__tabs a {
    flex-shrink: 0;
    white-space: nowrap;
  }
  .cp__body {
    padding: 8px 16px 16px;
  }
  .cp__fields {
    min-width: 0;
  }
}
</style>
