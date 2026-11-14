<script setup lang="ts">
import type { OrderRecord, OrderType } from './orderTypes'

import { AccOrderConversationApi } from '@/api/gamer/accorderconversation'
import { OrderConversationApi } from '@/api/gamer/orderconversation'
import type { LinkedOrderChatMessage } from '@/api/gamer/tenantOrder'
import { getLinkedOrderChat } from '@/api/gamer/tenantOrder'
import { hasPermission } from '@/directives/permission/hasPermi'
import { getTenantId } from '@/utils/auth'

import AccOrderConversationMessage from '../accorderconversationmessage/index.vue'
import OrderConversationMessage from '../orderconversationmessage/index.vue'
import { orderTime } from './orderTypes'

const props = defineProps<{ order: OrderRecord, type: OrderType }>()
const conversationId = ref<number>()
const messages = ref<LinkedOrderChatMessage[]>([])
const loading = ref(false)
const failed = ref(false)
const page = ref(1)
const total = ref(0)
const canView = computed(
  () =>
    !props.order.relatedOrder
    || (hasPermission(['gamer:order-conversation:query'])
      && props.order.acceptorList?.some(item => item.acceptorTenantId === Number(getTenantId()))),
)
async function load() {
  if (!canView.value) return
  failed.value = false
  loading.value = true
  try {
    if (props.order.relatedOrder) {
      const data = await getLinkedOrderChat(props.order.id, page.value)
      messages.value = data.list || []
      total.value = data.total || 0
    }
    else {
      const api
        = props.type === 'companion'
          ? AccOrderConversationApi.getAccOrderConversationPage
          : OrderConversationApi.getOrderConversationPage
      const data = await api({ pageNo: 1, pageSize: 1, orderId: props.order.id })
      conversationId.value = data?.list?.[0]?.id
    }
  }
  catch {
    failed.value = true
  }
  finally {
    loading.value = false
  }
}
onMounted(load)
</script>

<template>
  <div v-loading="loading" class="order-chat">
    <el-empty
      v-if="!canView"
      description="仅支持查看本站接单人参与的关联订单会话"
      :image-size="60"
    />
    <el-result v-else-if="failed" icon="warning" title="聊天记录加载失败">
      <template #extra>
        <el-button @click="load">
          重试
        </el-button>
      </template>
    </el-result>
    <template v-else-if="order.relatedOrder">
      <el-empty v-if="!loading && !messages.length" description="暂无聊天记录" :image-size="60" />
      <article v-for="item in messages" :key="item.id" class="linked-message">
        <div class="message-meta">
          {{ item.senderName }} · {{ orderTime(item.createTime) }}
        </div><div class="message-content">
          {{ item.messageContent }}
        </div><el-link
          v-if="item.fileUrl"
          :href="item.fileUrl"
          target="_blank"
          rel="noopener noreferrer"
          type="primary"
        >
          查看附件
        </el-link>
      </article>
      <Pagination v-model:page="page" :limit="20" :total="total" @pagination="load" />
    </template>
    <template v-else-if="conversationId">
      <AccOrderConversationMessage
        v-if="type === 'companion'"
        :key="conversationId"
        embed
        :conversation-id="conversationId"
      /><OrderConversationMessage
        v-else
        :key="conversationId"
        embed
        :conversation-id="conversationId"
      />
    </template>
    <el-empty v-else-if="!loading" description="暂无订单会话记录" :image-size="60" />
  </div>
</template>

<style scoped>
.order-chat {
  min-height: 180px;
}
.linked-message {
  padding: 16px 0;
  border-bottom: 1px solid var(--el-border-color-lighter);
}
.message-meta {
  color: var(--el-text-color-secondary);
  font-size: 12px;
  margin-bottom: 8px;
}
.message-content {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-size: 13px;
  line-height: 24px;
}
</style>
