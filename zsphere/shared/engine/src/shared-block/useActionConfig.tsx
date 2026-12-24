import { useMemo } from 'react'
import { useIntl } from 'react-intl'
import type { IMenuItem, ITableListProps } from '@zstack/zsphere-components'
// TODO: migrate types to local compat layer after zsphere-components deprecation
import type { Item } from '@zstack/zsphere-types'

import { handleActionList } from '../../utils'

type IKey = 'add.virtualization.sharedBlock.lun' | 'add' | 'refresh'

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
        key: 'add.virtualization.sharedBlock.lun',
        name: intl.formatMessage({ id: 'add', defaultMessage: 'Add' }),
        auth: {
          authKey: 'add.virtualization.sharedBlock.lun',
          resource: 'shared.block',
          type: 'action'
        },
        icon: 'plus',
      },
      {
        key: 'add',
        name: intl.formatMessage({ id: 'add', defaultMessage: 'Add' }),
        auth: {
          authKey: 'add',
          resource: 'shared.block',
          type: 'action'
        },
        icon: 'plus',
      },
      {
        key: 'refresh',
        name: intl.formatMessage({ id: 'refresh.capacity', defaultMessage: 'Refresh Capacity' }),
        auth: {
          authKey: 'refresh',
          resource: 'shared.block',
          type: 'action'
        },
        icon: 'refresh',
      },
    ],

    viewMap: {
      'sub/row': {
        extraKeys: [],
        activeKeys: ['refresh'],
      },
      'sub/toolbar': {
        extraKeys: ['add.virtualization.sharedBlock.lun', 'refresh'],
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
