import { Button } from "@zstack/design";
import { DialogBase } from "@zstack/zsphere-design-biz";
import type { IActionWrapperProps, Item } from "@zstack/zsphere-types";
import type { L2Network } from "@zstack/zsphere-types/graphql";
import { useEffect, useMemo, useState } from "react";
import { useIntl } from "react-intl";

import CreateL3Network from "../create";
import { L2NetworkSelectTab } from "../create/select-l2";

const CreatePortGroupModal = <T extends Item>(
  props: IActionWrapperProps<T>,
) => {
  const intl = useIntl();
  const [candidates, setCandidates] = useState<L2Network[]>([]);
  const [chosen, setChosen] = useState<L2Network>();
  const selected = props.selectedList?.[0];
  const context =
    selected?.__typename === "L2Network"
      ? selected
      : props.source?.__typename === "L2Network"
        ? props.source
        : undefined;
  const current = (context ?? chosen) as L2Network | undefined;

  useEffect(() => {
    if (!props.visible) {
      setCandidates([]);
      setChosen(undefined);
    }
  }, [props.visible]);

  const defaultQuery = useMemo(
    () => ({
      conditions:
        props.source?.__typename === "Zone"
          ? [{ key: "zone.uuid", value: props.source.uuid }]
          : props.source?.__typename === "Cluster"
            ? [{ key: "cluster.uuid", value: props.source.uuid }]
            : [],
    }),
    [props.source?.__typename, props.source?.uuid],
  );

  if (!current) {
    return (
      <DialogBase
        visible={props.visible}
        setVisible={props.setVisible}
        title={intl.formatMessage({
          id: "virtualization.select.l2.network",
          defaultMessage: "Select Distributed Switch",
        })}
        widthClassName="w-200"
        footer={
          <>
            <Button variant="subtle" onClick={() => props.setVisible(false)}>
              {intl.formatMessage({ id: "cancel", defaultMessage: "Cancel" })}
            </Button>
            <Button
              variant="primary"
              disabled={!candidates.length}
              onClick={() => setChosen(candidates[0])}
            >
              {intl.formatMessage({ id: "ok", defaultMessage: "OK" })}
            </Button>
          </>
        }
      >
        <div className="h-100">
          <L2NetworkSelectTab
            defaultQuery={defaultQuery}
            selectType="radio"
            value={candidates}
            onChange={setCandidates}
          />
        </div>
      </DialogBase>
    );
  }

  const formProps: IActionWrapperProps<L2Network> = {
    view: props.view,
    position: props.position,
    visible: props.visible,
    setVisible: props.setVisible,
    refetch: props.refetch,
    reVerify: props.reVerify,
    selectedList: [current],
    source: current,
    // The selected parent is internal form context, not the caller's selection.
    setSelectedList: context ? () => props.setSelectedList?.([]) : undefined,
  };

  return <CreateL3Network {...formProps} lockL2Network />;
};

export default CreatePortGroupModal;
