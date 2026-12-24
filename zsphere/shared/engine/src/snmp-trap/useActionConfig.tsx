import { useMemo } from 'react'
import { useIntl } from 'react-intl'
import type { IMenuItem, ITableListProps } from '@zstack/zsphere-components'
// TODO: migrate types to local compat layer after zsphere-components deprecation
import type { Item } from '@zstack/zsphere-types'

import { handleActionList } from '../../utils'

type IKey = 'virtualization.add' | 'modify.config' | 'delete'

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
        key: 'virtualization.add',
        name: intl.formatMessage({ id: 'virtualization.add.trap', defaultMessage: 'Add SNMP Trap Receiver' }),
        auth: {
          authKey: 'virtualization.add',
          resource: 'snmp.trap',
          type: 'action'
        },
        icon: 'plus',
      },
      {
        key: 'modify.config',
        name: intl.formatMessage({ id: 'modify.config', defaultMessage: 'Modify Configuration' }),
        auth: {
          authKey: 'modify.config',
          resource: 'snmp.trap',
          type: 'action'
        },
      },
      {
        key: 'modify.config-divider',
        divider: true,
      },
      {
        key: 'delete',
        name: intl.formatMessage({ id: 'delete', defaultMessage: 'Delete' }),
        auth: {
          authKey: 'delete',
          resource: 'snmp.trap',
          type: 'action'
        },
        icon: 'trash',
      },
    ],

    viewMap: {
      'virtualization.main/header': {
        extraKeys: ['modify.config', 'delete'],
        activeKeys: [],
      },
      'virtualization.main/row': {
        extraKeys: [],
        activeKeys: ['modify.config', 'delete'],
      },
      'virtualization.main/toolbar': {
        extraKeys: ['virtualization.add', 'delete'],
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
