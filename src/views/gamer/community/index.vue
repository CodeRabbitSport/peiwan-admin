<script setup lang="ts">
import { checkPermi } from '@/utils/permission'
import AccOrderConversationPage from '@/views/gamer/accorderconversation/index.vue'
import AccOrderConversationMessagePage from '@/views/gamer/accorderconversationmessage/index.vue'
import ArticlePage from '@/views/gamer/article/index.vue'
import ArticleCategoryPage from '@/views/gamer/articlecategory/index.vue'
import ConversationPage from '@/views/gamer/conversation/index.vue'
import ConversationMessagePage from '@/views/gamer/conversationmessage/index.vue'
import OrderConversationPage from '@/views/gamer/orderconversation/index.vue'
import OrderConversationMessagePage from '@/views/gamer/orderconversationmessage/index.vue'
import UserFollowPage from '@/views/gamer/userfollow/index.vue'
import UserMomentPage from '@/views/gamer/usermoment/index.vue'
import UserMomentCommentPage from '@/views/gamer/usermomentcomment/index.vue'
import UserMomentContentPage from '@/views/gamer/usermomentcontent/index.vue'
import UserMomentLikePage from '@/views/gamer/usermomentlike/index.vue'
import UserMomentRedPacketPage from '@/views/gamer/usermomentredpacket/index.vue'
import UserMomentRedPacketRecordPage from '@/views/gamer/usermomentredpacketrecord/index.vue'
import UserMomentVotePage from '@/views/gamer/usermomentvote/index.vue'
import UserMomentVoteOptionPage from '@/views/gamer/usermomentvoteoption/index.vue'
import UserMomentVoteRecordPage from '@/views/gamer/usermomentvoterecord/index.vue'

defineOptions({ name: 'GamerCommunityCenter' })

const route = useRoute()

const allGroups = [
  {
    key: 'conversations',
    label: '会话巡检',
    icon: 'ep:chat-line-round',
    tabs: [
      { key: 'conversation', label: '私信会话', component: ConversationPage, permission: 'gamer:conversation:query' },
      { key: 'conversationmessage', label: '私信消息', component: ConversationMessagePage, permission: 'gamer:conversation-message:query' },
      { key: 'orderconversation', label: '打手订单会话', component: OrderConversationPage, permission: 'gamer:order-conversation:query' },
      { key: 'orderconversationmessage', label: '打手会话消息', component: OrderConversationMessagePage, permission: 'gamer:order-conversation-message:query' },
      { key: 'accorderconversation', label: '陪玩订单会话', component: AccOrderConversationPage, permission: 'gamer:acc-order-conversation:query' },
      { key: 'accorderconversationmessage', label: '陪玩会话消息', component: AccOrderConversationMessagePage, permission: 'gamer:acc-order-conversation-message:query' },
    ],
  },
  {
    key: 'moments',
    label: '动态内容',
    icon: 'ep:chat-line-square',
    tabs: [
      { key: 'moment', label: '动态管理', component: UserMomentPage, permission: 'gamer:user-moment:query' },
      { key: 'momentcontent', label: '内容明细', component: UserMomentContentPage, permission: 'gamer:user-moment-content:query' },
      { key: 'momentcomment', label: '动态评论', component: UserMomentCommentPage, permission: 'gamer:user-moment-comment:query' },
      { key: 'momentlike', label: '动态点赞', component: UserMomentLikePage, permission: 'gamer:user-moment-like:query' },
      { key: 'userfollow', label: '用户关注', component: UserFollowPage, permission: 'gamer:user-follow:query' },
    ],
  },
  {
    key: 'activities',
    label: '投票与红包',
    icon: 'ep:present',
    tabs: [
      { key: 'momentvote', label: '动态投票', component: UserMomentVotePage, permission: 'gamer:user-moment-vote:query' },
      { key: 'momentvoteoption', label: '投票选项', component: UserMomentVoteOptionPage, permission: 'gamer:user-moment-vote-option:query' },
      { key: 'momentvoterecord', label: '投票记录', component: UserMomentVoteRecordPage, permission: 'gamer:user-moment-vote-record:query' },
      { key: 'momentredpacket', label: '动态红包', component: UserMomentRedPacketPage, permission: 'gamer:user-moment-red-packet:query' },
      { key: 'momentredpacketrecord', label: '红包领取记录', component: UserMomentRedPacketRecordPage, permission: 'gamer:user-moment-red-packet-record:query' },
    ],
  },
  {
    key: 'articles',
    label: '文章与公告',
    icon: 'ep:document',
    tabs: [
      { key: 'article', label: '文章与公告', component: ArticlePage, permission: 'gamer:article:query' },
      { key: 'articlecategory', label: '文章分类', component: ArticleCategoryPage, permission: 'gamer:article-category:query' },
    ],
  },
]

const availableGroups = computed(() => {
  const raw = String((route.meta.query as Record<string, unknown> | undefined)?.tabs || '')
  const allowed = new Set(raw.split(',').filter(Boolean))
  return allGroups.map(group => ({
    ...group,
    tabs: group.tabs.filter(item => allowed.has(item.key) || checkPermi([item.permission])),
  })).filter(group => group.tabs.length)
})

const availableTabs = computed(() => availableGroups.value.flatMap(group => group.tabs))
const activeTab = shallowRef<string>('conversation')
const selectedTabs = reactive<Record<string, string>>({})

const currentGroup = computed(
  () => availableGroups.value.find(group => group.tabs.some(tab => tab.key === activeTab.value)),
)

const activeGroup = computed({
  get: () => currentGroup.value?.key || '',
  set: (key: string) => {
    const group = availableGroups.value.find(item => item.key === key)
    if (group) {
      activeTab.value = group.tabs.find(tab => tab.key === selectedTabs[key])?.key || group.tabs[0].key
    }
  },
})

watch(activeTab, (key) => {
  if (currentGroup.value) selectedTabs[currentGroup.value.key] = key
}, { immediate: true })

watch(
  () => [route.query.tab, availableTabs.value],
  () => {
    const requested = String(route.query.tab || '')
    if (availableTabs.value.some(t => t.key === requested)) {
      activeTab.value = requested
    }
    else if (!availableTabs.value.some(t => t.key === activeTab.value)) {
      activeTab.value = availableTabs.value[0]?.key || ''
    }
  },
  { immediate: true },
)

const currentComponent = computed(
  () => availableTabs.value.find(item => item.key === activeTab.value)?.component,
)
</script>

<template>
  <section class="community-center">
    <div v-if="availableGroups.length" class="community-navigation">
      <el-tabs v-model="activeGroup" class="hub-tabs">
        <el-tab-pane v-for="group in availableGroups" :key="group.key" :name="group.key">
          <template #label>
            <span class="flex items-center gap-1.5">
              <Icon :icon="group.icon" />
              {{ group.label }}
            </span>
          </template>
        </el-tab-pane>
      </el-tabs>
      <nav :aria-label="currentGroup?.label" class="community-subtabs">
        <button
          v-for="tab in currentGroup?.tabs"
          :key="tab.key"
          type="button"
          class="community-subtab"
          :class="{ 'is-active': activeTab === tab.key }"
          :aria-pressed="activeTab === tab.key"
          @click="activeTab = tab.key"
        >
          {{ tab.label }}
        </button>
      </nav>
    </div>

    <KeepAlive>
      <component :is="currentComponent" v-if="currentComponent" :key="activeTab" />
    </KeepAlive>
    <el-empty v-if="!currentComponent" description="暂无可查看的社区内容" />
  </section>
</template>

<style scoped>
.community-navigation {
  margin-bottom: 14px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
}
.hub-tabs {
  padding: 0 18px;
  border-bottom: 1px solid var(--el-border-color-light);
}
.hub-tabs :deep(.el-tabs__header) {
  margin-bottom: 0;
}
.hub-tabs :deep(.el-tabs__nav-wrap::after) {
  display: none;
}
.hub-tabs :deep(.el-tabs__item) {
  height: 46px;
  font-size: 14px;
  font-weight: 500;
}
.community-subtabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 18px;
}
.community-subtab {
  padding: 6px 12px;
  color: var(--el-text-color-regular);
  font-size: 13px;
  line-height: 20px;
  white-space: nowrap;
  cursor: pointer;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 6px;
}
.community-subtab:hover,
.community-subtab.is-active {
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}
.community-subtab.is-active {
  font-weight: 500;
  border-color: var(--el-color-primary-light-7);
}
.community-subtab:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: 2px;
}
@media (max-width: 767px) {
  .hub-tabs {
    padding: 0 12px;
  }
  .community-subtabs {
    padding: 10px 12px;
  }
}
</style>
