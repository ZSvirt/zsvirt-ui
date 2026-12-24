import { useMemo } from 'react'
import { useIntl } from 'react-intl'
import type { IMenuItem, ITableListProps } from '@zstack/zsphere-components'
// TODO: migrate types to local compat layer after zsphere-components deprecation
import type { Item } from '@zstack/zsphere-types'

import { handleActionList } from '../../utils'

type IKey = 'vpcrouter.enable.nic' | 'vpcrouter.disable.nic' | 'attach.to.vpcrouter' | 'detach.from.vpcrouter' | 'set.qos.in.router' | 'bind.nic' | 'unbind.nic'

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
        key: 'vpcrouter.enable.nic',
        name: intl.formatMessage({ id: 'enable', defaultMessage: 'Enable ' }),
        auth: {
          authKey: 'vpcrouter.enable.nic',
          resource: 'vpc.vrouter',
          type: 'action'
        },
      },
      {
        key: 'vpcrouter.disable.nic',
        name: intl.formatMessage({ id: 'disable', defaultMessage: 'Disable' }),
        auth: {
          authKey: 'vpcrouter.disable.nic',
          resource: 'vpc.vrouter',
          type: 'action'
        },
      },
      {
        key: 'attach.to.vpcrouter',
        name: intl.formatMessage({ id: 'attach', defaultMessage: 'Attach' }),
        auth: {
          authKey: 'attach.to.vpcrouter',
          resource: 'vpc.vrouter',
          type: 'action'
        },
      },
      {
        key: 'detach.from.vpcrouter',
        name: intl.formatMessage({ id: 'detach', defaultMessage: 'Detach' }),
        auth: {
          authKey: 'detach.from.vpcrouter',
          resource: 'vpc.vrouter',
          type: 'action'
        },
      },
      {
        key: 'set.qos.in.router',
        name: intl.formatMessage({ id: 'set.nicQos', defaultMessage: '设置QoS' }),
        auth: {
          authKey: 'set.qos.in.router',
          resource: 'vpc.vrouter',
          type: 'action'
        },
      },
      {
        key: 'bind.nic',
        name: intl.formatMessage({ id: 'bind', defaultMessage: 'Associate' }),
        auth: {
          authKey: 'bind.nic',
          resource: 'security.group',
          type: 'action'
        },
      },
      {
        key: 'unbind.nic',
        name: intl.formatMessage({ id: 'unbind', defaultMessage: 'Disassociate' }),
        auth: {
          authKey: 'unbind.nic',
          resource: 'security.group',
          type: 'action'
        },
      },
    ],

    viewMap: {
      'sub.sg/row': {
        extraKeys: [],
        activeKeys: ['unbind.nic'],
      },
      'sub.sg/toolbar': {
        extraKeys: ['bind.nic', 'unbind.nic'],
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
