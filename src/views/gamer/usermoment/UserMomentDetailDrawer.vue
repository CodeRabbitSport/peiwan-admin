<script setup lang="ts">
import dayjs from 'dayjs'

import type { UserMoment } from '@/api/gamer/usermoment'
import { checkPermi } from '@/utils/permission'

import { loadMomentDetail, momentImages, momentTitle, useCommunityReferences } from '../community/useCommunityReferences'
import UserInfoViewDialog from '../userinfo/UserInfoViewDialog.vue'
import UserMomentComment from '../usermomentcomment/index.vue'
import UserMomentContent from '../usermomentcontent/index.vue'
import UserMomentLike from '../usermomentlike/index.vue'
import UserMomentRedPacket from '../usermomentredpacket/index.vue'
import UserMomentVote from '../usermomentvote/index.vue'

const visible = shallowRef(false)
const loading = shallowRef(false)
const failed = shallowRef(false)
const moment = shallowRef<UserMoment>()
const currentId = shallowRef<number>()
const activeTab = shallowRef('comment')
const userDialogRef = ref<InstanceType<typeof UserInfoViewDialog>>()
const { users, loadReferences } = useCommunityReferences()
let requestVersion = 0

const tabs = computed(() => [
  { key: 'comment', label: '评论明细', permission: 'gamer:user-moment-comment:query', component: UserMomentComment },
  { key: 'like', label: '点赞记录', permission: 'gamer:user-moment-like:query', component: UserMomentLike },
  { key: 'content', label: '内容明细', permission: 'gamer:user-moment-content:query', component: UserMomentContent },
  { key: 'vote', label: '投票明细', permission: 'gamer:user-moment-vote:query', component: UserMomentVote },
  { key: 'redpacket', label: '红包明细', permission: 'gamer:user-moment-red-packet:query', component: UserMomentRedPacket },
].filter(tab => checkPermi([tab.permission])))
const currentComponent = computed(() => tabs.value.find(tab => tab.key === activeTab.value)?.component)
const images = computed(() => momentImages(moment.value?.images))
const author = computed(() => moment.value?.userId ? users.value[moment.value.userId] : undefined)
const statusLabel = computed(() => moment.value?.status === 1 ? '审核通过' : moment.value?.status === 2 ? '审核不通过' : '待审核')

async function open(id: number) {
  const version = ++requestVersion
  currentId.value = id
  visible.value = true
  loading.value = true
  failed.value = false
  moment.value = undefined
  activeTab.value = tabs.value[0]?.key || ''
  try {
    const data = await loadMomentDetail(id)
    if (version !== requestVersion) return
    moment.value = data
    failed.value = !data
    if (data?.userId) await loadReferences([data.userId])
  }
  catch {
    if (version === requestVersion) failed.value = true
  }
  finally {
    if (version === requestVersion) loading.value = false
  }
}

watch(visible, (value) => {
  if (!value) requestVersion++
})
onBeforeUnmount(() => {
  requestVersion++
})
defineExpose({ open })
</script>

<template>
  <el-drawer
    v-model="visible"
    title="动态详情与互动明细"
    size="min(1120px, 100vw)"
    class="moment-detail-drawer"
    append-to-body
    destroy-on-close
  >
    <el-skeleton v-if="loading" :rows="6" animated />
    <el-result v-else-if="failed" icon="warning" title="动态不存在或暂时无法读取">
      <template #extra>
        <el-button v-if="currentId" @click="open(currentId)">
          重新加载
        </el-button>
      </template>
    </el-result>
    <template v-else-if="moment">
      <section class="moment-summary">
        <div class="moment-summary-meta">
          <div class="moment-author">
            <el-avatar :size="34" :src="author?.avatar || moment.avatar">
              <Icon icon="ep:user" />
            </el-avatar>
            <el-button
              v-if="moment.userId"
              link
              type="primary"
              @click="userDialogRef?.open(moment.userId)"
            >
              {{ author?.nickname || moment.nickname || `用户 #${moment.userId}` }}
            </el-button>
            <span>动态 #{{ moment.id }}</span>
          </div>
          <el-tag :type="moment.status === 1 ? 'success' : moment.status === 2 ? 'danger' : 'info'">
            {{ statusLabel }}
          </el-tag>
        </div>
        <h3>{{ momentTitle(moment, moment.id) }}</h3>
        <p v-if="moment.content && moment.title" class="moment-text">
          {{ moment.content }}
        </p>
        <div v-if="images.length" class="moment-images">
          <el-image
            v-for="(src, index) in images"
            :key="src"
            :src="src"
            :preview-src-list="images"
            :initial-index="index"
            fit="cover"
            preview-teleported
          />
        </div>
        <video v-if="moment.videoUrl" :src="moment.videoUrl" class="moment-media" controls preload="metadata" />
        <audio v-if="moment.voiceUrl" :src="moment.voiceUrl" class="moment-media" controls preload="metadata" />
        <div class="moment-footnote">
          <span v-if="moment.createTime">发布于 {{ dayjs(moment.createTime).format('YYYY-MM-DD HH:mm:ss') }}</span>
          <span v-if="moment.location">{{ moment.location }}</span>
          <span>评论 {{ moment.commentCount ?? 0 }}</span>
          <span>点赞 {{ moment.likeCount ?? 0 }}</span>
        </div>
      </section>
      <el-tabs v-if="tabs.length" v-model="activeTab" class="moment-detail-tabs">
        <el-tab-pane v-for="tab in tabs" :key="tab.key" :name="tab.key" :label="tab.label" />
      </el-tabs>
      <component
        :is="currentComponent"
        v-if="currentComponent"
        :key="`${moment.id}-${activeTab}`"
        :moment-id="moment.id"
        embedded
      />
      <el-empty v-else description="暂无可查看的互动明细" />
    </template>
    <template #footer>
      <el-button @click="visible = false">
        关闭
      </el-button>
    </template>
  </el-drawer>
  <UserInfoViewDialog ref="userDialogRef" />
</template>

<style scoped>
.moment-detail-drawer :deep(.el-drawer__header) {
  margin-bottom: 0;
  padding: 20px;
  border-bottom: 1px solid var(--el-border-color-light);
}
.moment-detail-drawer :deep(.el-drawer__body) {
  background: var(--el-fill-color-lighter);
}
.moment-summary {
  padding: 20px;
  margin-bottom: 16px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
}
.moment-summary-meta,
.moment-author,
.moment-footnote {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.moment-summary-meta {
  justify-content: space-between;
}
.moment-author {
  min-width: 0;
}
.moment-author > span,
.moment-footnote {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
.moment-summary h3 {
  margin: 16px 0;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.6;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
.moment-text {
  line-height: 1.7;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
.moment-images {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(100px, 140px));
  gap: 10px;
  margin-bottom: 16px;
}
.moment-images :deep(.el-image) {
  height: 120px;
  border-radius: 6px;
}
.moment-media {
  display: block;
  max-width: 100%;
  max-height: 360px;
  margin-bottom: 16px;
}
.moment-detail-tabs :deep(.el-tabs__item) {
  font-size: 14px;
}
@media (max-width: 767px) {
  .moment-detail-drawer :deep(.el-drawer__body) {
    padding: 12px;
  }
  .moment-summary {
    padding: 14px;
  }
  .moment-summary h3 {
    font-size: 16px;
  }
}
</style>
