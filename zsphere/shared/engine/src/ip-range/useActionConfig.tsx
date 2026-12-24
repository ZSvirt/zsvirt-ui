import { useMemo } from 'react'
import { useIntl } from 'react-intl'
import type { IMenuItem, ITableListProps } from '@zstack/zsphere-components'
// TODO: migrate types to local compat layer after zsphere-components deprecation
import type { Item } from '@zstack/zsphere-types'

import { handleActionList } from '../../utils'

type IKey = 'virtualization.add.ipRange' | 'virtualization.delete'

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
        key: 'virtualization.add.ipRange',
        name: intl.formatMessage({ id: 'add.ipRange', defaultMessage: 'Add Network Range' }),
        auth: {
          authKey: 'virtualization.add.ipRange',
          resource: 'ip.range',
          type: 'action'
        },
        icon: 'plus',
      },
      {
        key: 'virtualization.delete',
        name: intl.formatMessage({ id: 'delete', defaultMessage: 'Delete' }),
        auth: {
          authKey: 'virtualization.delete',
          resource: 'ip.range',
          type: 'action'
        },
        icon: 'trash',
      },
    ],

    viewMap: {
      'virtualization.sub.l3network.ipv6/row': {
        extraKeys: [],
        activeKeys: ['virtualization.delete'],
      },
      'virtualization.sub.l3network.ipv6/toolbar': {
        extraKeys: ['virtualization.add.ipRange', 'virtualization.delete'],
        activeKeys: [],
      },
      'virtualization.sub.l3network/row': {
        extraKeys: [],
        activeKeys: ['virtualization.delete'],
      },
      'virtualization.sub.l3network/toolbar': {
        extraKeys: ['virtualization.add.ipRange', 'virtualization.delete'],
        activeKeys: [],
      },
    }
  }), [intl])

  return useMemo(
    () => ({ ...actionConfig, list: handleActionList(options, actionConfig.list) }),
    [actionConfig, options]
  )
}

export default useActionConfig
