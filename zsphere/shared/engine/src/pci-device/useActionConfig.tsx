import { useMemo } from 'react'
import { useIntl } from 'react-intl'
import type { IMenuItem, ITableListProps } from '@zstack/zsphere-components'
// TODO: migrate types to local compat layer after zsphere-components deprecation
import type { Item } from '@zstack/zsphere-types'

import { handleActionList } from '../../utils'

type IKey = 'virtualization.toggle.passthrough'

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
        key: 'virtualization.toggle.passthrough',
        name: intl.formatMessage({ id: 'toggle.passthrough', defaultMessage: 'Toggle Passthrough' }),
        auth: {
          authKey: 'virtualization.toggle.passthrough',
          resource: 'host',
          type: 'action'
        },
      },
    ],

    viewMap: {
      'main.passthrough/row': {
        extraKeys: [],
        activeKeys: ['virtualization.toggle.passthrough'],
      },
      'main.passthrough/toolbar': {
        extraKeys: ['virtualization.toggle.passthrough'],
        activeKeys: [],
      },
      'main/header': {
        extraKeys: [],
        activeKeys: [],
      },
      'main/row': {
        extraKeys: [],
        activeKeys: ['virtualization.toggle.passthrough'],
      },
      'main/toolbar': {
        extraKeys: ['virtualization.toggle.passthrough'],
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
