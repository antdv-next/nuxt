import { beforeEach, describe, expect, it, vi } from 'vitest'
import components, { componentParentDependencies, resolveComponentRegistrationName } from '../src/runtime/components'

function asSetupModule(module: unknown) {
  return module as {
    setup: (options: unknown, nuxt: { options: { build: { transpile: string[] }, builder: string } }) => void
  }
}

type TranspileEnv = { isClient?: boolean, isServer?: boolean, isDev: boolean }

function resolveTranspile(transpile: unknown[], env: TranspileEnv) {
  return transpile
    .map(entry => (typeof entry === 'function' ? entry(env) : entry))
    .filter(Boolean)
}

describe('module setup', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
  })

  it('transpiles component dependencies, and icon dependencies only when icons are enabled', async () => {
    vi.doMock('@nuxt/kit', () => ({
      defineNuxtModule: (module: unknown) => module,
      addComponent: vi.fn(),
      addPlugin: vi.fn(),
      addRendererPlugin: vi.fn(),
      addVitePlugin: vi.fn(),
      createResolver: () => ({
        resolve: (id: string) => `/virtual/${id}`,
      }),
    }))

    const module = asSetupModule((await import('../src/module')).default)

    const setupTranspile = (options: Record<string, unknown>) => {
      const nuxt = {
        options: {
          build: {
            transpile: [] as unknown[],
          },
          builder: '@nuxt/vite-builder',
        },
      }
      module.setup({ prefix: 'A', ...options }, nuxt as never)
      return resolveTranspile(nuxt.options.build.transpile, { isServer: true, isDev: false })
    }

    const componentDeps = ['antdv-next', '@v-c/picker', 'dayjs']
    const iconDeps = ['@antdv-next/icons', '@ant-design/icons-svg']

    const withoutIcons = setupTranspile({ icon: false })
    expect(withoutIcons).toEqual(expect.arrayContaining(componentDeps))
    iconDeps.forEach(dep => expect(withoutIcons).not.toContain(dep))

    expect(setupTranspile({ icon: true })).toEqual(expect.arrayContaining([...componentDeps, ...iconDeps]))
  })

  it('registers the portable renderer plugin and inlines non-Node-ESM color deps on the server', async () => {
    const addRendererPlugin = vi.fn()

    vi.doMock('@nuxt/kit', () => ({
      defineNuxtModule: (module: unknown) => module,
      addComponent: vi.fn(),
      addPlugin: vi.fn(),
      addRendererPlugin,
      addVitePlugin: vi.fn(),
      createResolver: () => ({
        resolve: (id: string) => `/virtual/${id}`,
      }),
    }))

    const module = asSetupModule((await import('../src/module')).default)

    const nuxt = {
      options: {
        build: {
          transpile: [] as unknown[],
        },
        builder: '@nuxt/vite-builder',
      },
    }

    module.setup({ icon: false, prefix: 'A' }, nuxt as never)

    expect(addRendererPlugin).toHaveBeenCalledWith('/virtual/./runtime/server')

    const transpile = nuxt.options.build.transpile

    expect(resolveTranspile(transpile, { isServer: true, isDev: true })).toEqual(
      expect.arrayContaining(['@ant-design/colors', '@ant-design/fast-color']),
    )
    expect(resolveTranspile(transpile, { isClient: true, isDev: true })).not.toContain('@ant-design/colors')
  })

  it('keeps the component list in sync with auto-import resolver coverage', () => {
    expect(components).toEqual(expect.arrayContaining([
      'CheckableTagGroup',
      'DescriptionsItem',
      'TimelineItem',
      'CollapsePanel',
      'SubMenu',
      'MenuItem',
      'MenuItemGroup',
      'MenuDivider',
      'BreadcrumbItem',
      'BreadcrumbSeparator',
    ]))

    expect(resolveComponentRegistrationName('BackTop')).toBe('FloatBackTop')
    expect(resolveComponentRegistrationName('DateRangePicker')).toBe('RangePicker')
    expect(resolveComponentRegistrationName('InputOTP')).toBe('InputOtp')
    expect(resolveComponentRegistrationName('QRCode')).toBe('Qrcode')
    expect(resolveComponentRegistrationName('TextArea')).toBe('Textarea')
    expect(componentParentDependencies.SubMenu).toBe('Menu')
    expect(componentParentDependencies.MenuItem).toBe('Menu')
    expect(componentParentDependencies.MenuItemGroup).toBe('Menu')
    expect(componentParentDependencies.MenuDivider).toBe('Menu')
  })

  it('registers resolver-compatible component aliases from the package root export', async () => {
    const addComponent = vi.fn()

    vi.doMock('@nuxt/kit', () => ({
      defineNuxtModule: (module: unknown) => module,
      addComponent,
      addPlugin: vi.fn(),
      addRendererPlugin: vi.fn(),
      addVitePlugin: vi.fn(),
      createResolver: () => ({
        resolve: (id: string) => `/virtual/${id}`,
      }),
    }))

    const module = asSetupModule((await import('../src/module')).default)

    const nuxt = {
      options: {
        build: {
          transpile: [] as string[],
        },
        builder: '@nuxt/vite-builder',
      },
    }

    module.setup({
      component: true,
      icon: false,
      include: ['BackTop', 'DateRangePicker', 'InputOTP', 'QRCode', 'TextArea', 'Menu', 'SubMenu'],
      prefix: 'A',
    }, nuxt)

    expect(addComponent).toHaveBeenCalledTimes(7)
    expect(addComponent.mock.calls.map(([arg]) => arg)).toEqual(expect.arrayContaining([
      {
        filePath: 'antdv-next',
        export: 'BackTop',
        name: 'AFloatBackTop',
      },
      {
        filePath: 'antdv-next',
        export: 'DateRangePicker',
        name: 'ARangePicker',
      },
      {
        filePath: 'antdv-next',
        export: 'InputOTP',
        name: 'AInputOtp',
      },
      {
        filePath: 'antdv-next',
        export: 'QRCode',
        name: 'AQrcode',
      },
      {
        filePath: 'antdv-next',
        export: 'TextArea',
        name: 'ATextarea',
      },
      {
        filePath: 'antdv-next',
        export: 'Menu',
        name: 'AMenu',
      },
      {
        filePath: 'antdv-next',
        export: 'SubMenu',
        name: 'ASubMenu',
      },
    ]))
  })

  it('does not register menu child components when Menu is filtered out', async () => {
    const addComponent = vi.fn()

    vi.doMock('@nuxt/kit', () => ({
      defineNuxtModule: (module: unknown) => module,
      addComponent,
      addPlugin: vi.fn(),
      addRendererPlugin: vi.fn(),
      addVitePlugin: vi.fn(),
      createResolver: () => ({
        resolve: (id: string) => `/virtual/${id}`,
      }),
    }))

    const module = asSetupModule((await import('../src/module')).default)

    const nuxt = {
      options: {
        build: {
          transpile: [] as string[],
        },
        builder: '@nuxt/vite-builder',
      },
    }

    module.setup({
      component: true,
      icon: false,
      include: ['SubMenu', 'MenuItem', 'MenuItemGroup', 'MenuDivider'],
      prefix: 'A',
    }, nuxt)

    expect(addComponent).not.toHaveBeenCalled()
  })
})
