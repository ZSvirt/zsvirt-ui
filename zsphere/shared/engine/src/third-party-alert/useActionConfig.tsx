import { useMemo } from 'react'
import { useIntl } from 'react-intl'
import type { IMenuItem, ITableListProps } from '@zstack/zsphere-components'
// TODO: migrate types to local compat layer after zsphere-components deprecation
import type { Item } from '@zstack/zsphere-types'

import { handleActionList } from '../../utils'

type IKey = 'virtualization.mark.as.readed.single' | 'mark.all.as.read'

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
        key: 'virtualization.mark.as.readed.single',
        name: intl.formatMessage({ id: 'alarm.message.mark.as.confirmed', defaultMessage: 'Acknowledge' }),
        auth: {
          authKey: 'virtualization.mark.as.readed.single',
          resource: 'third.party.alert',
          type: 'action'
        },
      },
      {
        key: 'mark.all.as.read',
        name: intl.formatMessage({ id: 'mark.all.as.read', defaultMessage: 'Mark All as Read' }),
        auth: {
          authKey: 'mark.all.as.read',
          resource: 'third.party.alert',
          type: 'action'
        },
      },
    ],

    viewMap: {
      'footer/row': {
        extraKeys: [],
        activeKeys: ['virtualization.mark.as.readed.single'],
      },
      'main.unread/row': {
        extraKeys: [],
        activeKeys: ['virtualization.mark.as.readed.single'],
      },
      'main.unread/toolbar': {
        extraKeys: ['virtualization.mark.as.readed.single', 'mark.all.as.read'],
        activeKeys: [],
      },
      'main/header': {
        extraKeys: ['virtualization.mark.as.readed.single'],
        activeKeys: [],
      },
      'main/row': {
        extraKeys: [],
        activeKeys: ['virtualization.mark.as.readed.single'],
      },
      'main/toolbar': {
        extraKeys: ['virtualization.mark.as.readed.single', 'mark.all.as.read'],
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
