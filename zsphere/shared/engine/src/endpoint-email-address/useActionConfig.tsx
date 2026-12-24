import { useMemo } from 'react'
import { useIntl } from 'react-intl'
import type { IMenuItem, ITableListProps } from '@zstack/zsphere-components'
// TODO: migrate types to local compat layer after zsphere-components deprecation
import type { Item } from '@zstack/zsphere-types'

import { handleActionList } from '../../utils'

type IKey = 'add.endpoint.address' | 'modify.endpoint.address' | 'delete'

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
        key: 'add.endpoint.address',
        name: intl.formatMessage({ id: 'endpoint-email-address.add.endpoint.address', defaultMessage: 'New' }),
        auth: {
          authKey: 'add.endpoint.address',
          resource: 'endpoint.email.address',
          type: 'action'
        },
        icon: 'plus',
      },
      {
        key: 'modify.endpoint.address',
        name: intl.formatMessage({ id: 'endpoint-email-address.modify.endpoint.address', defaultMessage: 'Modify' }),
        auth: {
          authKey: 'modify.endpoint.address',
          resource: 'endpoint.email.address',
          type: 'action'
        },
      },
      {
        key: 'delete',
        name: intl.formatMessage({ id: 'endpoint-email-address.delete', defaultMessage: 'Delete' }),
        auth: {
          authKey: 'delete',
          resource: 'endpoint.email.address',
          type: 'action'
        },
        icon: 'trash',
      },
    ],

    viewMap: {
      'main/row': {
        extraKeys: [],
        activeKeys: ['modify.endpoint.address', 'delete'],
      },
      'main/toolbar': {
        extraKeys: ['add.endpoint.address', 'delete'],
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
