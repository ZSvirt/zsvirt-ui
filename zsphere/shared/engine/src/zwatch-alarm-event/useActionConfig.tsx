import { useMemo } from 'react'
import { useIntl } from 'react-intl'
import type { IMenuItem, ITableListProps } from '@zstack/zsphere-components'
// TODO: migrate types to local compat layer after zsphere-components deprecation
import type { Item } from '@zstack/zsphere-types'

import { handleActionList } from '../../utils'

type IKey = 'create.zsv' | 'enable.zsv' | 'disable.zsv' | 'modifyconfig.zsv' | 'add.endpoint.zsv' | 'remove.endpoint.zsv' | 'delete.zsv'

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
        key: 'create.zsv',
        name: intl.formatMessage({ id: 'create.zsv', defaultMessage: 'New Event Alarm' }),
        auth: {
          authKey: 'create.zsv',
          resource: 'zwatch.alarm.event',
          type: 'action'
        },
        icon: 'plus',
      },
      {
        key: 'enable.zsv',
        name: intl.formatMessage({ id: 'enable.zsv', defaultMessage: 'Enable' }),
        auth: {
          authKey: 'enable.zsv',
          resource: 'zwatch.alarm.event',
          type: 'action'
        },
      },
      {
        key: 'disable.zsv',
        name: intl.formatMessage({ id: 'disable.zsv', defaultMessage: 'Disable' }),
        auth: {
          authKey: 'disable.zsv',
          resource: 'zwatch.alarm.event',
          type: 'action'
        },
      },
      {
        key: 'disable.zsv-divider',
        divider: true,
      },
      {
        key: 'modifyconfig.zsv',
        name: intl.formatMessage({ id: 'modifyconfig.zsv', defaultMessage: 'Modify Configuration' }),
        auth: {
          authKey: 'modifyconfig.zsv',
          resource: 'zwatch.alarm.event',
          type: 'action'
        },
      },
      {
        key: 'add.endpoint.zsv',
        name: intl.formatMessage({ id: 'add.endpoint.zsv', defaultMessage: 'Add Endpoint' }),
        auth: {
          authKey: 'add.endpoint.zsv',
          resource: 'zwatch.alarm.event',
          type: 'action'
        },
      },
      {
        key: 'remove.endpoint.zsv',
        name: intl.formatMessage({ id: 'remove.endpoint.zsv', defaultMessage: 'Remove Endpoint' }),
        auth: {
          authKey: 'remove.endpoint.zsv',
          resource: 'zwatch.alarm.event',
          type: 'action'
        },
      },
      {
        key: 'remove.endpoint.zsv-divider',
        divider: true,
      },
      {
        key: 'delete.zsv',
        name: intl.formatMessage({ id: 'delete.zsv', defaultMessage: 'Delete' }),
        auth: {
          authKey: 'delete.zsv',
          resource: 'zwatch.alarm.event',
          type: 'action'
        },
        icon: 'trash',
      },
    ],

    viewMap: {
      'main.virtualization/header': {
        extraKeys: [],
        activeKeys: ['enable.zsv', 'disable.zsv', 'modifyconfig.zsv', 'add.endpoint.zsv', 'remove.endpoint.zsv', 'delete.zsv'],
      },
      'main.virtualization/row': {
        extraKeys: [],
        activeKeys: ['enable.zsv', 'disable.zsv', 'modifyconfig.zsv', 'add.endpoint.zsv', 'remove.endpoint.zsv', 'delete.zsv'],
      },
      'main.virtualization/toolbar': {
        extraKeys: ['create.zsv', 'enable.zsv', 'disable.zsv', 'delete.zsv'],
        activeKeys: [],
      },
      'sub.virtualization/row': {
        extraKeys: [],
        activeKeys: ['enable.zsv', 'disable.zsv', 'modifyconfig.zsv', 'add.endpoint.zsv', 'remove.endpoint.zsv', 'delete.zsv'],
      },
      'sub.virtualization/toolbar': {
        extraKeys: ['create.zsv', 'enable.zsv', 'disable.zsv', 'delete.zsv'],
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
