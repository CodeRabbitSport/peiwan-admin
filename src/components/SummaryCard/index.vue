<script lang="ts" setup>
defineOptions({ name: 'SummaryCard' })

const props = defineProps<{
  title: string
  icon: string
  iconColor?: string
  iconBgColor?: string
  prefix?: string
  suffix?: string
  value: number
  decimals?: number
}>()

const formattedValue = computed(() => props.value.toLocaleString('zh-CN', {
  minimumFractionDigits: props.decimals ?? 0,
  maximumFractionDigits: props.decimals ?? 0,
}))
</script>

<template>
  <el-card class="summary-card" shadow="never">
    <div class="summary-title">
      {{ title }}
      <span class="summary-icon" :class="[iconColor || 'text-[var(--el-color-primary)]', iconBgColor || 'bg-[var(--el-color-primary-light-9)]']">
        <Icon :icon="icon" :size="17" />
      </span>
    </div>
    <div class="summary-value" :title="`${prefix ?? ''}${formattedValue}${suffix ?? ''}`">
      <span v-if="prefix" class="unit">{{ prefix }}</span>{{ formattedValue }}<span v-if="suffix" class="unit">{{ suffix }}</span>
    </div>
    <div v-if="$slots.default" class="summary-detail">
      <slot />
    </div>
  </el-card>
</template>

<style scoped>
.summary-card {
  min-width: 0;
  height: 100%;
  border-radius: var(--el-border-radius-base);
  font-variant-numeric: tabular-nums;
  container-type: inline-size;
  --el-card-padding: 16px;
}
.summary-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  color: var(--el-text-color-regular);
  font-size: 14px;
  line-height: 20px;
}
.summary-icon {
  display: grid;
  width: 28px;
  height: 28px;
  border-radius: 7px;
  flex-shrink: 0;
  place-items: center;
}
.summary-value {
  margin: 6px 0;
  overflow: hidden;
  color: var(--el-text-color-primary);
  font-size: clamp(17px, 9cqi, 26px);
  font-weight: 600;
  line-height: 32px;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.unit {
  font-size: 0.75em;
}
.summary-detail {
  color: var(--el-text-color-secondary);
  font-size: 13px;
  line-height: 20px;
}
</style>
