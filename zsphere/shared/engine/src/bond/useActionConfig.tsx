import { useMemo } from 'react'
import { useIntl } from 'react-intl'
import type { IMenuItem, ITableListProps } from '@zstack/zsphere-components'
// TODO: migrate types to local compat layer after zsphere-components deprecation
import type { Item } from '@zstack/zsphere-types'

import { handleActionList } from '../../utils'

type IKey = 'edit' | 'edit.description' | 'modify' | 'create' | 'addNic' | 'removeNic' | 'set.physicalNetwork.type' | 'delete'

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
        key: 'edit',
        name: intl.formatMessage({ id: 'edit', defaultMessage: 'Edit' }),
        auth: {
          authKey: 'edit',
          resource: 'bond',
          type: 'action'
        },
      },
      {
        key: 'edit.description',
        name: intl.formatMessage({ id: 'edit.description', defaultMessage: 'Edit Description' }),
        auth: {
          authKey: 'edit.description',
          resource: 'bond',
          type: 'action'
        },
        icon: 'edit',
      },
      {
        key: 'modify',
        name: intl.formatMessage({ id: 'update.bond', defaultMessage: 'Modify Bond' }),
        auth: {
          authKey: 'modify',
          resource: 'bond',
          type: 'action'
        },
      },
      {
        key: 'create',
        name: intl.formatMessage({ id: 'add.bond', defaultMessage: 'Add Bond' }),
        auth: {
          authKey: 'create',
          resource: 'bond',
          type: 'action'
        },
      },
      {
        key: 'addNic',
        name: intl.formatMessage({ id: 'add.networkInterface', defaultMessage: 'Add Physical Port' }),
        auth: {
          authKey: 'addNic',
          resource: 'bond',
          type: 'action'
        },
      },
      {
        key: 'removeNic',
        name: intl.formatMessage({ id: 'remove.networkInterface', defaultMessage: 'Remove Physical Port' }),
        auth: {
          authKey: 'removeNic',
          resource: 'bond',
          type: 'action'
        },
      },
      {
        key: 'removeNic-divider',
        divider: true,
      },
      {
        key: 'set.physicalNetwork.type',
        name: intl.formatMessage({ id: 'set.physicalNetwork.type', defaultMessage: 'Modify Network Type' }),
        auth: {
          authKey: 'set.physicalNetwork.type',
          resource: 'bond',
          type: 'action'
        },
      },
      {
        key: 'delete',
        name: intl.formatMessage({ id: 'delete.bond', defaultMessage: 'Delete' }),
        auth: {
          authKey: 'delete',
          resource: 'bond',
          type: 'action'
        },
      },
    ],

    viewMap: {
      'sub.host.virtualization.bond/header': {
        extraKeys: ['edit.description'],
        activeKeys: ['addNic', 'removeNic'],
      },
      'sub.host.virtualization/header': {
        extraKeys: ['edit.description'],
        activeKeys: ['addNic', 'removeNic', 'delete'],
      },
      'sub.host.virtualization/row': {
        extraKeys: [],
        activeKeys: ['edit.description', 'addNic', 'removeNic', 'delete'],
      },
      'sub.host.virtualization/toolbar': {
        extraKeys: ['delete'],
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
