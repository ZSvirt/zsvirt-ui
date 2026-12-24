import { useMemo } from 'react'
import { useIntl } from 'react-intl'
import type { IMenuItem, ITableListProps } from '@zstack/zsphere-components'
// TODO: migrate types to local compat layer after zsphere-components deprecation
import type { Item } from '@zstack/zsphere-types'

import { handleActionList } from '../../utils'

type IKey = 'virtualization.add.iscsi.server' | 'edit' | 'enable' | 'disable' | 'refresh.iscsi.server' | 'add.data.storage' | 'delete'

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
        key: 'virtualization.add.iscsi.server',
        name: intl.formatMessage({ id: 'add.iscsi', defaultMessage: 'Add iSCSI Storage' }),
        auth: {
          authKey: 'virtualization.add.iscsi.server',
          resource: 'iscsi.server',
          type: 'action'
        },
        icon: 'plus',
      },
      {
        key: 'edit',
        name: intl.formatMessage({ id: 'edit', defaultMessage: 'Edit' }),
        auth: {
          authKey: 'edit',
          resource: 'iscsi.server',
          type: 'action'
        },
        icon: 'edit',
      },
      {
        key: 'enable',
        name: intl.formatMessage({ id: 'enable', defaultMessage: 'Enable ' }),
        auth: {
          authKey: 'enable',
          resource: 'iscsi.server',
          type: 'action'
        },
        icon: 'play-circle',
      },
      {
        key: 'disable',
        name: intl.formatMessage({ id: 'disable', defaultMessage: 'Disable' }),
        auth: {
          authKey: 'disable',
          resource: 'iscsi.server',
          type: 'action'
        },
        icon: 'stop-circle',
      },
      {
        key: 'refresh.iscsi.server',
        name: intl.formatMessage({ id: 'refresh.iscsi', defaultMessage: 'Sync Data' }),
        auth: {
          authKey: 'refresh.iscsi.server',
          resource: 'iscsi.server',
          type: 'action'
        },
      },
      {
        key: 'refresh.iscsi.server-divider',
        divider: true,
      },
      {
        key: 'add.data.storage',
        name: intl.formatMessage({ id: 'add.data.storage', defaultMessage: 'Add Data Storage' }),
        auth: {
          authKey: 'add.data.storage',
          resource: 'iscsi.server',
          type: 'action'
        },
      },
      {
        key: 'delete',
        name: intl.formatMessage({ id: 'delete', defaultMessage: 'Delete' }),
        auth: {
          authKey: 'delete',
          resource: 'iscsi.server',
          type: 'action'
        },
      },
    ],

    viewMap: {
      'sub.virtualization.data.storage/header': {
        extraKeys: ['edit'],
        activeKeys: ['refresh.iscsi.server', 'add.data.storage', 'delete'],
      },
      'sub.virtualization.zone/toolbar': {
        extraKeys: ['virtualization.add.iscsi.server'],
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