import { useMemo } from 'react'
import type { IMenuItem, ITableListProps } from '@zstack/zsphere-components'
// TODO: migrate types to local compat layer after zsphere-components deprecation
import type { Item } from '@zstack/zsphere-types'

import { handleActionList } from '../../utils'

type IKey = never

export type IOption<T extends Item, K extends Item = Item> = Array<
  Omit<IMenuItem<T, K>, 'key'> & { key: IKey }
>

function useActionConfig<T extends Item, K extends Item = Item>(
  options: IOption<T, K> = []
): Required<ITableListProps<T, K>>['actionConfig'] {
  const actionConfig: Required<ITableListProps<T, K>>['actionConfig'] = useMemo(() => ({
    list: [],

    viewMap: {
      'sub.host/row': {
        extraKeys: [],
        activeKeys: [],
      },
      'sub.host/toolbar': {
        extraKeys: [],
        activeKeys: [],
      },
      'sub.multipath/toolbar': {
        extraKeys: [],
        activeKeys: [],
      },
      'sub.storage.adapter/row': {
        extraKeys: [],
        activeKeys: [],
      },
      'sub.storage.adapter/toolbar': {
        extraKeys: [],
        activeKeys: [],
      },
    }
  }), [])

  return useMemo(
    () => ({ ...actionConfig, list: handleActionList(options, actionConfig.list) }),
    [actionConfig, options]
  )
}

export default useActionConfig
