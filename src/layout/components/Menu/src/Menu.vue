<script lang="tsx">
import type { PropType } from 'vue'

import { ElMenu, ElScrollbar } from 'element-plus'

import { useDesign } from '@/hooks/web/useDesign'
import { useAppStore } from '@/store/modules/app'
import { usePermissionStore } from '@/store/modules/permission'
import type { LayoutType } from '@/types/layout'
import { isUrl } from '@/utils/is'

import { useRenderMenuItem } from './components/useRenderMenuItem'

const { getPrefixCls } = useDesign()

const prefixCls = getPrefixCls('menu')

export default defineComponent({
  // eslint-disable-next-line vue/no-reserved-component-names
  name: 'Menu',
  props: {
    menuSelect: {
      type: Function as PropType<(index: string) => void>,
      default: undefined,
    },
  },
  setup(props) {
    const appStore = useAppStore()

    const layout = computed(() => appStore.getLayout)

    const { push, currentRoute } = useRouter()

    const permissionStore = usePermissionStore()

    const isHqPerspective = computed(() => permissionStore.getPerspective === 'hq')

    const menuMode = computed((): 'vertical' | 'horizontal' => {
      const vertical: LayoutType[] = ['classic', 'topLeft', 'cutMenu']
      return vertical.includes(unref(layout)) ? 'vertical' : 'horizontal'
    })

    const routers = computed(() =>
      unref(layout) === 'cutMenu' ? permissionStore.getMenuTabRouters : permissionStore.getRouters,
    )

    const collapse = computed(() => appStore.getCollapse)

    const uniqueOpened = computed(() => appStore.getUniqueOpened)

    const defaultOpeneds = computed(() => {
      if (unref(collapse) || unref(menuMode) !== 'vertical') return []
      return unref(routers)
        .filter(route => !route.meta?.hidden && route.children?.length)
        .map(route => (route.path.startsWith('/') ? route.path : `/${route.path}`))
    })

    const menuVNode = computed(() => {
      const { renderMenuItem } = useRenderMenuItem()
      return renderMenuItem(unref(routers))
    })

    const activeMenu = computed(() => {
      const { meta, path } = unref(currentRoute)
      if (meta.activeMenu) {
        return meta.activeMenu as string
      }
      return path
    })

    const menuSelect = (index: string) => {
      if (props.menuSelect) {
        props.menuSelect(index)
      }
      if (isUrl(index)) {
        window.open(index)
      }
      else {
        push(index)
        if (appStore.getMobile) appStore.setCollapse(true)
      }
    }

    const renderMenu = () => {
      return (
        <ElMenu
          defaultActive={unref(activeMenu)}
          defaultOpeneds={unref(defaultOpeneds)}
          mode={unref(menuMode)}
          collapse={
            unref(layout) === 'top' || unref(layout) === 'cutMenu' ? false : unref(collapse)
          }
          collapseTransition={false}
          uniqueOpened={unref(layout) === 'top' ? false : unref(uniqueOpened)}
          textColor="var(--left-menu-text-color)"
          activeTextColor="var(--left-menu-text-active-color)"
          popperClass={[
            unref(menuMode) === 'vertical'
              ? `${prefixCls}-popper--vertical`
              : `${prefixCls}-popper--horizontal`,
            unref(menuMode) === 'vertical'
            && unref(layout) !== 'top'
            && unref(layout) !== 'cutMenu'
            && unref(collapse)
              ? 'is-collapse'
              : 'not-collapse',
          ].join(' ')}
          onSelect={menuSelect}
        >
          {{
            default: () => unref(menuVNode),
          }}
        </ElMenu>
      )
    }

    const renderMenuWrap = () => {
      if (unref(layout) === 'top') {
        return renderMenu()
      }
      else {
        return <ElScrollbar>{renderMenu()}</ElScrollbar>
      }
    }

    return () => (
      <div
        id={prefixCls}
        class={[
          `${prefixCls} ${prefixCls}__${unref(menuMode)}`,
          isHqPerspective.value ? `${prefixCls}--hq` : '',
          'h-[100%] overflow-hidden flex-col bg-[var(--left-menu-bg-color)]',
          {
            'w-[var(--left-menu-min-width)]': unref(collapse) && unref(layout) !== 'cutMenu',
            'w-[var(--left-menu-max-width)]': !unref(collapse) && unref(layout) !== 'cutMenu',
          },
        ]}
      >
        {renderMenuWrap()}
      </div>
    )
  },
})
</script>

<style lang="scss" scoped>
$prefix-cls: #{$namespace}-menu;

.#{$prefix-cls} {
  --menu-accent-color: var(--el-color-primary);
  --menu-active-bg: var(--left-menu-bg-active-color);
  --el-menu-bg-color: var(--left-menu-bg-color);
  --el-menu-hover-bg-color: var(--left-menu-hover-bg-color);

  position: relative;
  transition: width var(--transition-time-02);

  &--hq {
    --menu-accent-color: #4f46e5;
    --menu-active-bg: #eef2ff;
  }

  :deep(.#{$elNamespace}-menu) {
    width: 100% !important;
    border-right: none;

    // 垂直展开态：清晰区分一级大类（带图标+粗体深色标题+分组分割线）与二级小类（缩进+左侧竖向导引线）
    &:not(.#{$elNamespace}-menu--collapse) {
      padding: 8px 10px 20px;

      & > .#{$elNamespace}-sub-menu + .#{$elNamespace}-sub-menu {
        padding-top: 6px;
        margin-top: 6px;
        border-top: 1px solid var(--el-border-color-lighter);
      }

      // 一级大类标题
      & > .#{$elNamespace}-sub-menu > .#{$elNamespace}-sub-menu__title {
        height: 40px;
        padding: 0 10px !important;
        font-size: 13.5px;
        font-weight: 600;
        line-height: 40px;
        color: var(--el-text-color-primary) !important;
        border-radius: 8px;

        .v-icon {
          margin-right: 8px;
          color: #64748b;
        }

        &:hover {
          background-color: var(--left-menu-hover-bg-color) !important;
        }
      }

      & > .#{$elNamespace}-sub-menu.is-active > .#{$elNamespace}-sub-menu__title {
        color: var(--el-text-color-primary) !important;

        .v-icon {
          color: var(--menu-accent-color);
        }
      }

      // 二级小类容器：左侧树形竖向导引线
      .#{$elNamespace}-sub-menu .#{$elNamespace}-menu {
        padding: 0 0 0 10px;
        margin: 2px 0 4px 19px;
        background-color: transparent !important;
        border-left: 1.5px solid #e5e7eb;

        .#{$elNamespace}-menu-item {
          position: relative;
          height: 35px;
          min-width: 0;
          padding: 0 12px !important;
          margin: 2px 0;
          font-size: 13px;
          font-weight: 400;
          line-height: 35px;
          color: var(--left-menu-text-color) !important;
          background-color: transparent;
          border-radius: 7px;

          &:hover {
            color: var(--el-text-color-primary) !important;
            background-color: var(--left-menu-hover-bg-color) !important;
          }

          &.is-active {
            font-weight: 600;
            color: var(--menu-accent-color) !important;
            background-color: var(--menu-active-bg) !important;

            &::before {
              position: absolute;
              top: 7px;
              bottom: 7px;
              left: -11.5px;
              width: 2.5px;
              background-color: var(--menu-accent-color);
              border-radius: 2px;
              content: '';
            }
          }
        }
      }

      // 顶级直出单页菜单项兼容
      & > .#{$elNamespace}-menu-item {
        height: 38px;
        padding: 0 10px !important;
        margin: 2px 0;
        font-size: 13.5px;
        line-height: 38px;
        border-radius: 8px;

        &:hover {
          color: var(--el-text-color-primary) !important;
          background-color: var(--left-menu-hover-bg-color) !important;
        }

        &.is-active {
          font-weight: 600;
          color: var(--menu-accent-color) !important;
          background-color: var(--menu-active-bg) !important;
        }
      }
    }
  }

  // 折叠时的最小宽度
  :deep(.#{$elNamespace}-menu--collapse) {
    width: var(--left-menu-min-width);

    .#{$elNamespace}-sub-menu__title,
    .#{$elNamespace}-menu-item {
      &:hover {
        color: var(--el-text-color-primary) !important;
        background-color: var(--left-menu-hover-bg-color) !important;
      }
    }

    & > .is-active,
    & > .is-active:hover,
    & > .is-active > .#{$elNamespace}-sub-menu__title,
    & > .is-active > .#{$elNamespace}-sub-menu__title:hover {
      position: relative;
      color: var(--menu-accent-color) !important;
      background-color: var(--menu-active-bg) !important;
    }
  }

  :deep(.horizontal-collapse-transition) {
    .#{$prefix-cls}__title {
      display: none;
    }
  }

  // 水平菜单
  &__horizontal {
    height: calc(var(--top-tool-height)) !important;

    :deep(.#{$elNamespace}-menu--horizontal) {
      height: calc(var(--top-tool-height));
      border-bottom: none;

      & > .#{$elNamespace}-sub-menu.is-active {
        .#{$elNamespace}-sub-menu__title {
          border-bottom-color: var(--el-color-primary) !important;
        }
      }

      .#{$elNamespace}-menu-item.is-active {
        position: relative;

        &::after {
          display: none !important;
        }
      }

      .#{$prefix-cls}__title {
        /* stylelint-disable-next-line */
        max-height: calc(var(--top-tool-height) - 2px) !important;
        /* stylelint-disable-next-line */
        line-height: calc(var(--top-tool-height) - 2px);
      }
    }
  }
}
</style>

<style lang="scss">
$prefix-cls: #{$namespace}-menu-popper;

.#{$prefix-cls}--vertical,
.#{$prefix-cls}--horizontal {
  --el-menu-bg-color: var(--left-menu-bg-color);
  --el-menu-hover-bg-color: var(--left-menu-hover-bg-color);

  .el-sub-menu__title,
  .el-menu-item {
    &:not(.is-disabled):hover {
      color: var(--el-text-color-primary) !important;
      background-color: var(--left-menu-hover-bg-color) !important;
    }
  }

  .el-menu-item.is-active {
    position: relative;
    font-weight: 600;
    color: var(--left-menu-text-active-color) !important;
    background-color: var(--left-menu-bg-active-color) !important;
  }
}
</style>
