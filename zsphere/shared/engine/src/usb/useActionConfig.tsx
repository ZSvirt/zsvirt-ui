import { useMemo } from 'react'
import { useIntl } from 'react-intl'
import type { IMenuItem, ITableListProps } from '@zstack/zsphere-components'
// TODO: migrate types to local compat layer after zsphere-components deprecation
import type { Item } from '@zstack/zsphere-types'

import { handleActionList } from '../../utils'

type IKey = 'host.usb.rename' | 'host.usb.start' | 'host.usb.stop' | 'set.shareType' | 'host.usb.attach.vm' | 'host.usb.detach.vm'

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
        key: 'host.usb.rename',
        name: intl.formatMessage({ id: 'update.usb', defaultMessage: 'Edit Device Name' }),
        auth: {
          authKey: 'host.usb.rename',
          resource: 'host',
          type: 'action'
        },
      },
      {
        key: 'host.usb.rename-divider',
        divider: true,
      },
      {
        key: 'host.usb.start',
        name: intl.formatMessage({ id: 'enable', defaultMessage: 'Enable ' }),
        auth: {
          authKey: 'host.usb.start',
          resource: 'host',
          type: 'action'
        },
      },
      {
        key: 'host.usb.stop',
        name: intl.formatMessage({ id: 'disbale', defaultMessage: 'Disbale' }),
        auth: {
          authKey: 'host.usb.stop',
          resource: 'host',
          type: 'action'
        },
      },
      {
        key: 'set.shareType',
        name: intl.formatMessage({ id: 'set.share.type', defaultMessage: 'Set Sharing Mode' }),
        auth: {
          authKey: 'set.shareType',
          resource: 'host',
          type: 'action'
        },
      },
      {
        key: 'host.usb.attach.vm',
        name: intl.formatMessage({ id: 'attach.vm', defaultMessage: 'Attach Virtual Machine' }),
        auth: {
          authKey: 'host.usb.attach.vm',
          resource: 'host',
          type: 'action'
        },
      },
      {
        key: 'host.usb.detach.vm',
        name: intl.formatMessage({ id: 'detach.vm', defaultMessage: 'Detach Virtual Machine' }),
        auth: {
          authKey: 'host.usb.detach.vm',
          resource: 'host',
          type: 'action'
        },
      },
    ],

    viewMap: {
      'sub.host/row': {
        extraKeys: [],
        activeKeys: ['host.usb.rename', 'host.usb.start', 'host.usb.stop', 'set.shareType', 'host.usb.attach.vm', 'host.usb.detach.vm'],
      },
      'sub.host/toolbar': {
        extraKeys: ['host.usb.start', 'host.usb.stop'],
        activeKeys: ['set.shareType'],
      },
    }
  }), [intl])

  return useMemo(
    () => ({ ...actionConfig, list: handleActionList(options, actionConfig.list) }),
    [actionConfig, options]
  )
}

export default useActionConfig