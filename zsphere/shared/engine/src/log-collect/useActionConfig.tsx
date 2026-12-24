import { useMemo } from 'react'
import { useIntl } from 'react-intl'
import type { IMenuItem, ITableListProps } from '@zstack/zsphere-components'
// TODO: migrate types to local compat layer after zsphere-components deprecation
import type { Item } from '@zstack/zsphere-types'

import { handleActionList } from '../../utils'

type IKey = 'collect.log' | 'delete.all.log'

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
        key: 'collect.log',
        name: intl.formatMessage({ id: 'collect.log', defaultMessage: 'Collect Log' }),
        auth: {
          authKey: 'collect.log',
          resource: 'log.collect',
          type: 'action'
        },
        icon: 'plus',
      },
      {
        key: 'delete.all.log',
        name: intl.formatMessage({ id: 'delete.all.log', defaultMessage: 'Delete All Logs' }),
        auth: {
          authKey: 'delete.all.log',
          resource: 'log.collect',
          type: 'action'
        },
        icon: 'trash',
      },
    ],

    viewMap: {
      'virtualization.main/header': {
        extraKeys: ['collect.log'],
        activeKeys: [],
      },
      'virtualization.main/toolbar': {
        extraKeys: ['collect.log', 'delete.all.log'],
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
