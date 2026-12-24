import { gql } from "@apollo/client";
import { DialogP0 } from "@zstack/zsphere-design-biz";
import { useAction } from "@zstack/zsphere-hooks";
import React, { useCallback } from "react";
import { useIntl } from "react-intl";

const UNINSTALL_MIGRATION_SERVICE = gql`
  mutation uninstallMigrationService($input: UninstallMigrationServiceInput!) {
    uninstallMigrationService(input: $input) {
      actionId
    }
  }
`;

interface UninstallModalProps {
  visible: boolean;
  setVisible: (visible: boolean) => void;
  softwarePackageUuid: string;
  onActionStart: () => void;
  onMutationRejected: () => void;
  onFinish: () => void;
}

const UninstallModal: React.FC<UninstallModalProps> = ({
  visible,
  setVisible,
  softwarePackageUuid,
  onActionStart,
  onMutationRejected,
  onFinish,
}) => {
  const intl = useIntl();
  const doAction = useAction();

  const handleConfirm = useCallback(() => {
    onActionStart();
    try {
      void doAction({
        mutation: UNINSTALL_MIGRATION_SERVICE,
        payload: { uuid: softwarePackageUuid },
        name: intl.formatMessage({
          id: "migration.uninstall.service",
          defaultMessage: "Uninstall Migration Service",
        }),
        total: 1,
        type: "MigrationService",
        forceRunCallback: true,
        onFinish,
      }).catch(onMutationRejected);
      setVisible(false);
    } catch {
      setVisible(false);
      onMutationRejected();
    }
  }, [
    doAction,
    intl,
    onActionStart,
    onFinish,
    onMutationRejected,
    setVisible,
    softwarePackageUuid,
  ]);

  return (
    <DialogP0
      visible={visible}
      setVisible={setVisible}
      title={intl.formatMessage({
        id: "migration.uninstall.confirm.title",
        defaultMessage: "Uninstall Migration Service?",
      })}
      bannerMessage={intl.formatMessage({
        id: "migration.uninstall.confirm.description",
        defaultMessage:
          "Uninstalling removes the migration service package and proxy configuration. Proceed with caution.",
      })}
      resourceNames={[]}
      guide={{
        confirmWord: "uninstall",
        errorMessage: intl.formatMessage({
          id: "migration.uninstall.confirm.word.invalid",
          defaultMessage: 'Enter "uninstall" to confirm.',
        }),
      }}
      onConfirm={handleConfirm}
    />
  );
};

export default UninstallModal;
