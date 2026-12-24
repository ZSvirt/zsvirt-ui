import { useMemo } from 'react'
import { useIntl } from 'react-intl'
import type { IMenuItem, ITableListProps } from '@zstack/zsphere-components'
// TODO: migrate types to local compat layer after zsphere-components deprecation
import type { Item } from '@zstack/zsphere-types'

import { handleActionList } from '../../utils'

type IKey = 'backup.job.history.detail' | 'database.backup.history.detail' | 'history.detail'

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
        key: 'backup.job.history.detail',
        name: intl.formatMessage({ id: 'view.backup.detail', defaultMessage: 'View Details' }),
        auth: {
          authKey: 'backup.job.history.detail',
          resource: 'scheduler.job.history',
          type: 'action'
        },
      },
      {
        key: 'database.backup.history.detail',
        name: intl.formatMessage({ id: 'detail', defaultMessage: 'Details' }),
        auth: {
          authKey: 'database.backup.history.detail',
          resource: 'database.backup',
          type: 'action'
        },
      },
      {
        key: 'history.detail',
        name: intl.formatMessage({ id: 'view.detail', defaultMessage: 'View Details' }),
        auth: {
          authKey: 'history.detail',
          resource: 'scheduler.job.history',
          type: 'action'
        },
        icon: 'file-text',
      },
    ],

    viewMap: {
      'main/header': {
        extraKeys: [],
        activeKeys: [],
      },
      'main/row': {
        extraKeys: ['history.detail'],
        activeKeys: [],
      },
      'main/toolbar': {
        extraKeys: [],
        activeKeys: [],
      },
      'sub.scheduler.job.group/row': {
        extraKeys: ['backup.job.history.detail'],
        activeKeys: [],
      },
      'sub.scheduler.job.group/toolbar': {
        extraKeys: [],
        activeKeys: [],
      },
      'sub.virtualization.snapshot-strategy/row': {
        extraKeys: [],
        activeKeys: [],
      },
      'sub.virtualization.snapshot-strategy/toolbar': {
        extraKeys: [],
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