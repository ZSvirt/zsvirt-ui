import { gql, useLazyQuery } from "@apollo/client";
import { DialogP3 } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import type { IActionWrapperProps } from "@zstack/zsphere-types";
import { Op } from "@zstack/zsphere-types";
import type {
  VmInstance,
  SchedulerJobGroup,
} from "@zstack/zsphere-types/graphql";
import { useCallback } from "react";
import { useIntl } from "react-intl";

const schedulerJobGroupList = gql`
  query schedulerJobGroupList(
    $type: SchedulerJobGroupQueryType
    $conditions: [Condition!]
    $start: Int
    $limit: Int
    $extraConditions: [Condition!]
    $sortBy: String
    $sortDirection: SortDirectionValidValues
  ) {
    schedulerJobGroupList(
      type: $type
      start: $start
      limit: $limit
      replyWithCount: true
      conditions: $conditions
      extraConditions: $extraConditions
      sortBy: $sortBy
      sortDirection: $sortDirection
    ) {
      total
      list {
        uuid
        name
        description
        state
        jobType
        jobData
        triggersUuid
        jobsUuid
        owner {
          name
          uuid
          type
        }
        localBackupStorage {
          name
          uuid
        }
        remoteBackupStorage {
          name
          uuid
        }
        schedulerTriggers {
          uuid
          name
          description
          jobsUuid
          schedulerType
          schedulerInterval
          repeatCount
          startTime
          stopTime
          state
          cron
        }
        createDate
        lastOpDate
        zoneUuid
        zone {
          uuid
          name
        }
        lastJobResult {
          id
          fireInstanceId
          successCount
          failCount
          runningCount
        }
        jobs {
          uuid
          jobData
          targetResourceUuid
          schedulerJobGroupJobRefs {
            schedulerJobGroupUuid
            priority
          }
        }
      }
    }
  }
`;

const removeResourceFromBackupJob = gql`
  mutation removeResourceFromBackupJob(
    $input: RemoveResourceFromBackupJobInput!
  ) {
    removeResourceFromBackupJob(input: $input) {
      actionId
    }
  }
`;

export default function DetachVm({
  visible,
  setVisible,
  selectedList,
  source,
}: IActionWrapperProps<VmInstance, SchedulerJobGroup>) {
  const intl = useIntl();
  const doAction = useAction();

  const [refreshVmCount] = useLazyQuery(schedulerJobGroupList, {
    variables: {
      conditions: [{ key: "uuid", value: source?.uuid ?? "", op: Op.eq }],
    },
  });

  const onOk = useCallback(() => {
    const resourceUuids = Array.from(
      new Set(
        selectedList
          .flatMap((item) => [item.rootVolumeUuid, item.uuid])
          .filter((uuid): uuid is string => Boolean(uuid)),
      ),
    );
    const payload = {
      resourceUuids,
      uuid: source?.uuid ?? "",
    };

    doAction({
      mutation: removeResourceFromBackupJob,
      payload,
      name: intl.formatMessage({
        id: "unbind.vm",
        defaultMessage: "Disassociate Virtual Machine",
      }),
      total: 1,
      type: "VmInstance",
      onFinish: (result) => {
        if (result.success > 0) {
          refreshVmCount();
        }
      },
    });
  }, [doAction, intl, selectedList, refreshVmCount, source]);

  return (
    <DialogP3
      title={intl.formatMessage({
        id: "backup.policy.unbind.vm.title",
        defaultMessage: "Disassociate Virtual Machine?",
      })}
      resourceNames={selectedList.map((r) => r.name)}
      visible={visible}
      setVisible={setVisible}
      onConfirm={onOk}
      bannerMessage={intl.formatMessage({
        id: "backup.policy.unbind.vm.alert.warning",
        defaultMessage: "Disassociating VMs from a backup plan will stop back up data for the selected VMs. Proceed with caution.",
      })}
    />
  );
}
