import { useMemo } from 'react'
import { useIntl } from 'react-intl'
import type { IMenuItem, ITableListProps } from '@zstack/zsphere-components'
// TODO: migrate types to local compat layer after zsphere-components deprecation
import type { Item } from '@zstack/zsphere-types'

import { handleActionList } from '../../utils'

type IKey = 'host.gpu.enable' | 'host.gpu.disable' | 'host.gpu.set.share.type' | 'host.gpu.generate' | 'host.gpu.ungenerate'

export type IOption<T extends Item, K extends Item = Item> = Array<
  Omit<IMenuItem<T, K>, 'key'> & { key: IKey }
>

function useActionConfig<T extends Item, K extends Item = Item>(
  options: IOption<T, K> = []
): Required<ITableListProps<T, K>>['actionConfig'] {
  const intl = useIntl()

  const actionConfig: Required<ITableListProps<T, K>>['actionConfig'] = useMemo(() => ({
    list: [
      {
        key: 'host.gpu.enable',
        name: intl.formatMessage({ id: 'enable', defaultMessage: 'Enable ' }),
        auth: {
          authKey: 'host.gpu.enable',
          resource: 'host',
          type: 'action'
        },
      },
      {
        key: 'host.gpu.disable',
        name: intl.formatMessage({ id: 'disable', defaultMessage: 'Disable' }),
        auth: {
          authKey: 'host.gpu.disable',
          resource: 'host',
          type: 'action'
        },
      },
      {
        key: 'host.gpu.set.share.type',
        name: intl.formatMessage({ id: 'set.shareMode', defaultMessage: 'Set Sharing Mode' }),
        auth: {
          authKey: 'host.gpu.set.share.type',
          resource: 'host',
          type: 'action'
        },
      },
      {
        key: 'host.gpu.set.share.type-divider',
        divider: true,
      },
      {
        key: 'host.gpu.generate',
        name: intl.formatMessage({ id: 'virtual.generate', defaultMessage: 'Virtualization' }),
        auth: {
          authKey: 'host.gpu.generate',
          resource: 'host',
          type: 'action'
        },
      },
      {
        key: 'host.gpu.ungenerate',
        name: intl.formatMessage({ id: 'virtual.ungenerate', defaultMessage: 'Virtualization Restoration' }),
        auth: {
          authKey: 'host.gpu.ungenerate',
          resource: 'host',
          type: 'action'
        },
      },
      {
        key: 'host.gpu.ungenerate-divider',
        divider: true,
      },
    ],

    viewMap: {
      'main/header': {
        extraKeys: [],
        activeKeys: [],
      },
      'main/row': {
        extraKeys: [],
        activeKeys: [],
      },
      'main/toolbar': {
        extraKeys: [],
        activeKeys: [],
      },
      'sub.host/row': {
        extraKeys: [],
        activeKeys: ['host.gpu.enable', 'host.gpu.disable', 'host.gpu.set.share.type', 'host.gpu.generate', 'host.gpu.ungenerate'],
      },
      'sub.host/toolbar': {
        extraKeys: ['host.gpu.enable', 'host.gpu.disable'],
        activeKeys: ['host.gpu.set.share.type'],
      },
    }
  }), [intl])

  return useMemo(
    () => ({ ...actionConfig, list: handleActionList(options, actionConfig.list) }),
    [actionConfig, options]
  )
}

export default useActionConfig
