import { useMemo } from 'react'
import { useIntl } from 'react-intl'
import type { IMenuItem, ITableListProps } from '@zstack/zsphere-components'
// TODO: migrate types to local compat layer after zsphere-components deprecation
import type { Item } from '@zstack/zsphere-types'

import { handleActionList } from '../../utils'

type IKey = 'virtualization.add.storagePool' | 'set.displayName' | 'virtualization.delete.pool' | 'attach.in.alarm' | 'detach.in.alarm'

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
        key: 'virtualization.add.storagePool',
        name: intl.formatMessage({ id: 'virtualization.add.storagePool', defaultMessage: 'Add Storage Pool' }),
        auth: {
          authKey: 'virtualization.add.storagePool',
          resource: 'ceph.primary.storage.pool',
          type: 'action'
        },
      },
      {
        key: 'set.displayName',
        name: intl.formatMessage({ id: 'set.displayName', defaultMessage: 'Set Display Name' }),
        auth: {
          authKey: 'set.displayName',
          resource: 'ceph.primary.storage.pool',
          type: 'action'
        },
      },
      {
        key: 'virtualization.delete.pool',
        name: intl.formatMessage({ id: 'delete', defaultMessage: 'Delete' }),
        auth: {
          authKey: 'virtualization.delete.pool',
          resource: 'ceph.primary.storage.pool',
          type: 'action'
        },
      },
      {
        key: 'attach.in.alarm',
        name: intl.formatMessage({ id: 'attach', defaultMessage: 'Attach' }),
        auth: {
          authKey: 'attach.in.alarm',
          resource: 'ceph.primary.storage.pool',
          type: 'action'
        },
      },
      {
        key: 'detach.in.alarm',
        name: intl.formatMessage({ id: 'detach', defaultMessage: 'Detach' }),
        auth: {
          authKey: 'detach.in.alarm',
          resource: 'ceph.primary.storage.pool',
          type: 'action'
        },
      },
    ],

    viewMap: {
      'sub.alarm/row': {
        extraKeys: [],
        activeKeys: ['detach.in.alarm'],
      },
      'sub.alarm/toolbar': {
        extraKeys: ['attach.in.alarm', 'detach.in.alarm'],
        activeKeys: [],
      },
      'sub.virtualization.primary.storage/row': {
        extraKeys: [],
        activeKeys: ['set.displayName', 'virtualization.delete.pool'],
      },
      'sub.virtualization.primary.storage/toolbar': {
        extraKeys: ['virtualization.add.storagePool', 'virtualization.delete.pool'],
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
