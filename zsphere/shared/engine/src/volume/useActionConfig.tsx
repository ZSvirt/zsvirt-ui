import { useMemo } from 'react'
import { useIntl } from 'react-intl'
import type { IMenuItem, ITableListProps } from '@zstack/zsphere-components'
// TODO: migrate types to local compat layer after zsphere-components deprecation
import type { Item } from '@zstack/zsphere-types'

import { handleActionList } from '../../utils'

type IKey = 'move.to.recycle.bin' | 'recover' | 'expunge' | 'detach.resource.tag'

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
        key: 'move.to.recycle.bin',
        name: intl.formatMessage({ id: 'move.to.recycle.bin', defaultMessage: 'Move to Recycle Bin' }),
        auth: {
          authKey: 'move.to.recycle.bin',
          resource: 'volume',
          type: 'action'
        },
      },
      {
        key: 'recover',
        name: intl.formatMessage({ id: 'recover', defaultMessage: 'Recover' }),
        auth: {
          authKey: 'recover',
          resource: 'volume',
          type: 'action'
        },
        icon: 'undo',
      },
      {
        key: 'expunge',
        name: intl.formatMessage({ id: 'expunge', defaultMessage: 'Expunge' }),
        auth: {
          authKey: 'expunge',
          resource: 'volume',
          type: 'action'
        },
        icon: 'trash',
      },
      {
        key: 'detach.resource.tag',
        name: intl.formatMessage({ id: 'unbind', defaultMessage: 'Disassociate' }),
        auth: {
          authKey: 'detach.resource.tag',
          resource: 'volume',
          type: 'action'
        },
      },
    ],

    viewMap: {
      'sub.virtualization.account/row': {
        extraKeys: [],
        activeKeys: ['move.to.recycle.bin'],
      },
      'sub.virtualization.account/toolbar': {
        extraKeys: ['move.to.recycle.bin'],
        activeKeys: [],
      },
      'sub.virtualization.primary-storage/row': {
        extraKeys: [],
        activeKeys: ['move.to.recycle.bin'],
      },
      'sub.virtualization.primary-storage/toolbar': {
        extraKeys: ['move.to.recycle.bin'],
        activeKeys: [],
      },
      'sub.virtualization.zone.recyle/row': {
        extraKeys: [],
        activeKeys: ['recover', 'expunge'],
      },
      'sub.virtualization.zone.recyle/toolbar': {
        extraKeys: ['recover', 'expunge'],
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
