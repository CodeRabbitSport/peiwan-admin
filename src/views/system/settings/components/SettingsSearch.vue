<script setup lang="ts">
import { ref } from 'vue'

import { CATEGORIES } from '../catalog'

const emit = defineEmits<{ go: [cat: string, tab: string] }>()
const ALL = CATEGORIES.flatMap(c => c.tabs.flatMap(t => t.fields.map(f => ({
  value: f.label,
  desc: f.desc,
  cat: c.id,
  tab: t.id,
  path: `${c.name} › ${t.name}`,
}))))
const total = ALL.length
const text = ref('')
function query(q: string, cb: (r: typeof ALL) => void) {
  const s = q.trim().toLowerCase()
  cb(s ? ALL.filter(i => `${i.value}${i.desc}${i.path}`.toLowerCase().includes(s)).slice(0, 20) : [])
}
function pick(item: Record<string, any>) {
  text.value = ''
  emit('go', item.cat, item.tab)
}
</script>

<template>
  <el-autocomplete v-model="text" :fetch-suggestions="query" :placeholder="`搜索全部 ${total} 项设置`" clearable :trigger-on-focus="false" @select="pick">
    <template #prefix>
      <Icon icon="ep:search" />
    </template>
    <template #default="{ item }">
      <div class="hit">
        <b>{{ item.value }}</b><span>{{ item.path }}</span>
      </div>
    </template>
  </el-autocomplete>
</template>

<style scoped>
.hit {
  display: flex;
  gap: 12px;
  justify-content: space-between;
}
.hit span {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>
