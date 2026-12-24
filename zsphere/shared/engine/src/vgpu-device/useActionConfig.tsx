import { useMemo } from 'react'
import { useIntl } from 'react-intl'
import type { IMenuItem, ITableListProps } from '@zstack/zsphere-components'
// TODO: migrate types to local compat layer after zsphere-components deprecation
import type { Item } from '@zstack/zsphere-types'

import { handleActionList } from '../../utils'

type IKey = 'host.vgpu.enable' | 'host.vgpu.disable' | 'host.vgpu.set.share.type'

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
        key: 'host.vgpu.enable',
        name: intl.formatMessage({ id: 'enable', defaultMessage: 'Enable ' }),
        auth: {
          authKey: 'host.vgpu.enable',
          resource: 'host',
          type: 'action'
        },
      },
      {
        key: 'host.vgpu.disable',
        name: intl.formatMessage({ id: 'disable', defaultMessage: 'Disable' }),
        auth: {
          authKey: 'host.vgpu.disable',
          resource: 'host',
          type: 'action'
        },
      },
      {
        key: 'host.vgpu.set.share.type',
        name: intl.formatMessage({ id: 'set.shareMode', defaultMessage: 'Set Sharing Mode' }),
        auth: {
          authKey: 'host.vgpu.set.share.type',
          resource: 'host',
          type: 'action'
        },
      },
    ],

    viewMap: {
      'sub.host/row': {
        extraKeys: [],
        activeKeys: ['host.vgpu.enable', 'host.vgpu.disable', 'host.vgpu.set.share.type'],
      },
      'sub.host/toolbar': {
        extraKeys: ['host.vgpu.enable', 'host.vgpu.disable'],
        activeKeys: ['host.vgpu.set.share.type'],
      },
    }
  }), [intl])

  return useMemo(
    () => ({ ...actionConfig, list: handleActionList(options, actionConfig.list) }),
    [actionConfig, options]
  )
}

export default useActionConfig