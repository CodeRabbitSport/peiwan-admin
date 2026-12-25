<script setup lang="ts">
import FileConfigPage from '@/views/infra/fileConfig/index.vue'
import PayAppPage from '@/views/pay/app/index.vue'
import PayNotifyPage from '@/views/pay/notify/index.vue'
import PayOrderPage from '@/views/pay/order/index.vue'
import PayRefundPage from '@/views/pay/refund/index.vue'
import PayTransferPage from '@/views/pay/transfer/index.vue'
import PayWalletBalancePage from '@/views/pay/wallet/balance/index.vue'
import PayRechargePkgPage from '@/views/pay/wallet/rechargePackage/index.vue'
import PayWalletTxPage from '@/views/pay/wallet/transaction/WalletTransactionList.vue'
import MailAccountPage from '@/views/system/mail/account/index.vue'
import MailTemplatePage from '@/views/system/mail/template/index.vue'
import OAuth2ClientPage from '@/views/system/oauth2/client/index.vue'
import OAuth2TokenPage from '@/views/system/oauth2/token/index.vue'
import SmsChannelPage from '@/views/system/sms/channel/index.vue'
import SmsLogPage from '@/views/system/sms/log/index.vue'
import SmsTemplatePage from '@/views/system/sms/template/index.vue'
import SocialClientPage from '@/views/system/social/client/index.vue'

defineOptions({ name: 'HqPaymentChannels' })

const route = useRoute()

const allTabs = [
  { key: 'payApp', label: '支付应用与渠道', group: 'pay', component: PayAppPage },
  { key: 'payOrder', label: '支付单流水', group: 'pay', component: PayOrderPage },
  { key: 'payRefund', label: '退款单流水', group: 'pay', component: PayRefundPage },
  { key: 'payTransfer', label: '转账打款单', group: 'pay', component: PayTransferPage },
  { key: 'payNotify', label: '回调通知日志', group: 'pay', component: PayNotifyPage },
  { key: 'payWallet', label: '会员钱包账户', group: 'pay', component: PayWalletBalancePage },
  { key: 'payTransaction', label: '钱包交易明细', group: 'pay', component: PayWalletTxPage },
  { key: 'payRechargePkg', label: '充值套餐', group: 'pay', component: PayRechargePkgPage },
  { key: 'smsChannel', label: '短信通道', group: 'third', component: SmsChannelPage },
  { key: 'smsTemplate', label: '短信模板', group: 'third', component: SmsTemplatePage },
  { key: 'smsLog', label: '短信日志', group: 'third', component: SmsLogPage },
  { key: 'mailAccount', label: '邮箱账号', group: 'third', component: MailAccountPage },
  { key: 'mailTemplate', label: '邮件模板', group: 'third', component: MailTemplatePage },
  { key: 'oauth2Client', label: 'OAuth2 客户端', group: 'third', component: OAuth2ClientPage },
  { key: 'oauth2Token', label: 'OAuth2 令牌', group: 'third', component: OAuth2TokenPage },
  { key: 'socialClient', label: '三方社交应用', group: 'third', component: SocialClientPage },
  { key: 'fileConfig', label: 'OSS 对象存储配置', group: 'third', component: FileConfigPage },
] as const

const availableTabs = computed(() => {
  const raw = String((route.meta.query as Record<string, unknown> | undefined)?.tabs || '')
  if (!raw) return allTabs
  const allowed = new Set(raw.split(',').filter(Boolean))
  const filtered = allTabs.filter(item => allowed.has(item.key))
  return filtered.length ? filtered : allTabs
})

const activeTab = shallowRef<string>('payApp')

watch(
  () => [route.query.tab, availableTabs.value],
  () => {
    const requested = String(route.query.tab || '')
    if (availableTabs.value.some(t => t.key === requested)) {
      activeTab.value = requested
    }
    else if (!availableTabs.value.some(t => t.key === activeTab.value)) {
      activeTab.value = availableTabs.value[0]?.key || 'payApp'
    }
  },
  { immediate: true },
)

const currentComponent = computed(
  () => availableTabs.value.find(item => item.key === activeTab.value)?.component || PayAppPage,
)
</script>

<template>
  <section class="hq-payment-channels">
    <el-tabs v-model="activeTab" class="hub-tabs">
      <el-tab-pane
        v-for="tab in availableTabs"
        :key="tab.key"
        :label="tab.label"
        :name="tab.key"
      />
    </el-tabs>

    <KeepAlive>
      <component :is="currentComponent" :key="activeTab" />
    </KeepAlive>
  </section>
</template>

<style scoped>
.hub-tabs {
  margin-bottom: 14px;
  padding: 0 18px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
}
.hub-tabs :deep(.el-tabs__header) {
  margin-bottom: 0;
}
.hub-tabs :deep(.el-tabs__nav-wrap::after) {
  display: none;
}
.hub-tabs :deep(.el-tabs__item) {
  height: 46px;
  font-size: 13.5px;
  font-weight: 500;
}
</style>
