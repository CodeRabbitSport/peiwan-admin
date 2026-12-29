<script lang="tsx">
import { ElSwitch, ElTooltip } from 'element-plus'
import { computed, defineComponent, ref } from 'vue'

import { useDesign } from '@/hooks/web/useDesign'
import { useEmitt } from '@/hooks/web/useEmitt'
import { Breadcrumb } from '@/layout/components/Breadcrumb'
import { Collapse } from '@/layout/components/Collapse'
import { Message } from '@/layout/components/Message'
import TenantVisit from '@/layout/components/TenantVisit/index.vue'
import { UserInfo } from '@/layout/components/UserInfo'
import { useAppStore } from '@/store/modules/app'
import { usePermissionStore } from '@/store/modules/permission'
import { checkPermi } from '@/utils/permission'

const { getPrefixCls, variables } = useDesign()

const prefixCls = getPrefixCls('tool-header')

export default defineComponent({
  name: 'ToolHeader',
  setup() {
    const appStore = useAppStore()
    const breadcrumb = computed(() => appStore.getBreadcrumb)
    const hamburger = computed(() => appStore.getHamburger)
    const layout = computed(() => appStore.getLayout)
    const message = computed(() => appStore.getMessage)
    const permissionStore = usePermissionStore()
    const hasTenantVisitPermission = computed(
      () => permissionStore.getPerspective === 'hq'
        && import.meta.env.VITE_APP_TENANT_ENABLE === 'true'
        && checkPermi(['system:tenant:visit']),
    )

    const orderSoundEnabled = ref(true)
    const { emitter } = useEmitt()
    emitter.emit('order-sound-toggle', orderSoundEnabled.value)

    const handleOrderSoundToggle = (value: string | number | boolean) => {
      const next = Boolean(value)
      orderSoundEnabled.value = next
      emitter.emit('order-sound-toggle', next)
    }

    return () => (
      <div
        id={`${variables.namespace}-tool-header`}
        class={[
          prefixCls,
          'h-[var(--top-tool-height)] relative px-[var(--top-tool-p-x)] flex items-center justify-between',
          'bg-[var(--top-header-bg-color)] text-[var(--top-header-text-color)]',
        ]}
      >
        {layout.value !== 'top'
          ? (
              <div class="h-full flex items-center">
                {hamburger.value && layout.value !== 'cutMenu'
                  ? (
                      <Collapse class="custom-hover" color="var(--top-header-text-color)"></Collapse>
                    )
                  : undefined}
                {breadcrumb.value ? <Breadcrumb class="lt-md:hidden"></Breadcrumb> : undefined}
              </div>
            )
          : undefined}
        <div class="h-full flex items-center gap-3">
          <ElTooltip
            content={orderSoundEnabled.value ? '关闭订单和申请提醒' : '开启订单和申请提醒'}
            placement="bottom"
          >
            <ElSwitch
              modelValue={orderSoundEnabled.value}
              onUpdate:modelValue={handleOrderSoundToggle}
              inlinePrompt
              activeText="铃"
              inactiveText="静"
            />
          </ElTooltip>
          {hasTenantVisitPermission.value ? <TenantVisit /> : undefined}
          {message.value
            ? (
                <Message class="custom-hover" color="var(--top-header-text-color)"></Message>
              )
            : undefined}
          <UserInfo></UserInfo>
        </div>
      </div>
    )
  },
})
</script>

<style lang="scss" scoped>
$prefix-cls: #{$namespace}-tool-header;

.#{$prefix-cls} {
  transition: left var(--transition-time-02);
}
</style>
