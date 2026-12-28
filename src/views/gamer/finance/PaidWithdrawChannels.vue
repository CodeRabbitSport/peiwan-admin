<script setup lang="ts">
import type { StaticsWithdrawChannelRespVO } from '@/api/gamer/statics'
import { useAppStore } from '@/store/modules/app'
import { formatYuan } from '@/utils/formatter'

const props = defineProps<{ statistics?: StaticsWithdrawChannelRespVO[] }>()
const appStore = useAppStore()
const selectedDay = shallowRef<'today' | 'yesterday'>('today')

const channels = [
  { channel: 1, name: '微信收款', icon: 'ep:chat-dot-round' },
  { channel: 2, name: '支付宝收款', icon: 'ep:wallet' },
  { channel: 3, name: '银行卡收款', icon: 'ep:credit-card' },
  { channel: 4, name: '支付宝账号收款', icon: 'ep:user' },
]

const rows = computed(() => {
  const statistics = new Map(props.statistics?.map(item => [item.channel, item]))
  const known = channels.map(channel => ({
    todayAmount: 0,
    todayCount: 0,
    yesterdayAmount: 0,
    yesterdayCount: 0,
    ...statistics.get(channel.channel),
    ...channel,
  }))
  const other = (props.statistics || [])
    .filter(item => !channels.some(channel => channel.channel === item.channel))
    .map(item => ({ ...item, name: item.channel == null ? '其他渠道' : `其他渠道（${item.channel}）`, icon: 'ep:more' }))
  return [...known, ...other]
})
</script>

<template>
  <el-card shadow="never" class="withdraw-channels">
    <template #header>
      <div class="channel-heading">
        <span>打款渠道</span>
        <span class="channel-description">今日与昨日 · 实际到账金额</span>
        <el-radio-group v-if="appStore.getMobile" v-model="selectedDay" size="small" aria-label="打款渠道日期" class="channel-day">
          <el-radio-button value="today">
            今日
          </el-radio-button>
          <el-radio-button value="yesterday">
            昨日
          </el-radio-button>
        </el-radio-group>
      </div>
    </template>
    <el-table v-if="statistics !== undefined" :data="rows" class="channel-table">
      <el-table-column label="收款渠道" min-width="130">
        <template #default="{ row }">
          <div class="channel-name">
            <span class="channel-icon"><Icon :icon="row.icon" :size="16" /></span>
            {{ appStore.getMobile && row.channel === 4 ? '支付宝账号' : row.name }}
          </div>
        </template>
      </el-table-column>
      <el-table-column v-if="!appStore.getMobile || selectedDay === 'today'" label="今日打款" min-width="155" align="right">
        <template #default="{ row }">
          <div class="channel-amount" :title="`¥ ${formatYuan(row.todayAmount)}`">
            ¥ {{ formatYuan(row.todayAmount) }}
          </div>
          <div class="channel-count">
            {{ row.todayCount.toLocaleString() }} 笔
          </div>
        </template>
      </el-table-column>
      <el-table-column v-if="!appStore.getMobile || selectedDay === 'yesterday'" label="昨日打款" min-width="155" align="right">
        <template #default="{ row }">
          <div class="channel-amount" :title="`¥ ${formatYuan(row.yesterdayAmount)}`">
            ¥ {{ formatYuan(row.yesterdayAmount) }}
          </div>
          <div class="channel-count">
            {{ row.yesterdayCount.toLocaleString() }} 笔
          </div>
        </template>
      </el-table-column>
    </el-table>
    <el-empty v-else :image-size="72" description="暂无渠道明细" />
    <p class="channel-note">
      仅统计审核通过的提现，金额为实际到账金额，按打款时间归属。
    </p>
  </el-card>
</template>

<style scoped>
.withdraw-channels {
  margin-bottom: 16px;
  border-radius: var(--el-border-radius-base);
}
.withdraw-channels :deep(.el-card__header) {
  padding: 14px 16px;
}
.withdraw-channels :deep(.el-card__body) {
  padding: 0 16px 12px;
}
.channel-heading {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 15px;
  font-weight: 600;
}
.channel-description,
.channel-count,
.channel-note {
  color: var(--el-text-color-secondary);
  font-size: 12px;
  font-weight: 400;
}
.channel-day {
  margin-inline-start: auto;
}
.channel-name {
  display: flex;
  align-items: center;
  gap: 10px;
}
.channel-icon {
  display: grid;
  width: 28px;
  height: 28px;
  border-radius: 7px;
  flex-shrink: 0;
  place-items: center;
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}
.channel-amount {
  color: var(--el-text-color-primary);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.channel-count {
  line-height: 18px;
}
.channel-note {
  margin-top: 10px;
  line-height: 18px;
}
</style>
