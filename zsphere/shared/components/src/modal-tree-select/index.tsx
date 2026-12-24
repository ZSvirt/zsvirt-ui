import { useOverlay } from "@zstack/design";
import { Icon } from "@zstack/icon";
import { useControllableValue } from "ahooks";
import { Button, Modal } from "antd";
import classNames from "classnames";
import { isBoolean } from "lodash-es";
import React, { useId, useImperativeHandle, useMemo } from "react";
import { useIntl } from "react-intl";

import { getBaseCls } from "../_utils/common";
import Alert from "../a-cloud-old-components/alert";
import Text from "../a-cloud-old-components/text";
import Spin from "../spin";
import { CreateProvider } from "./context";
import { useSelectedList } from "./hooks";

import "./style.less";
import RunPathTree from "./tree";
import type {
  ISelectTableProps,
  ISelectTableRef,
  Item,
  TreeItem,
} from "./type";

export const TableSelectProvider = CreateProvider;
export { useTableSelect } from "./context";
export type { ISelectTableProps, ISelectTableRef } from "./type";

// todo theme
const baseCls = getBaseCls("virtualization-modal-tree-select");

interface StandaloneModalTreeSelectProps<T extends Item> {
  forwardedRef: React.ForwardedRef<ISelectTableRef<T>>;
  props: ISelectTableProps<T>;
  treeData: TreeItem[];
}

function StandaloneModalTreeSelect<T extends Item>({
  forwardedRef,
  props,
  treeData,
}: StandaloneModalTreeSelectProps<T>) {
  const {
    alertMessage,
    alertClosable = false,
    alertType = "info",
    className,
    destroyOnClose = true,
    disabledItem = false,
    id,
    loading,
    maxSelectedCount,
    modalTitle,
    modalWidth = 800,
    modalZIndex,
    onChange,
    onCheck,
    onOk: onOkProp,
    renderFooter,
    selectType = "radio",
    showSelect = true,
    style,
    title,
    transformKey = "name",
    value,
  } = props;
  const intl = useIntl();
  const treeId = useId();
  const [visible, setVisible] = useControllableValue(props, {
    defaultValue: false,
    valuePropName: "visible",
    trigger: "setVisible",
  });
  const { zIndex: autoZIndex } = useOverlay({
    type: "dialog",
    open: visible,
    customZIndex: modalZIndex,
  });
  const {
    selectedList,
    setSelectedList,
    setSelectedListByCancel,
    setSelectedListByOk,
  } = useSelectedList({
    maxSelectedCount,
    onChange,
    selectType,
    value,
    visible,
  });
  const isDisabled =
    typeof disabledItem === "function"
      ? disabledItem(value?.[0])
      : disabledItem;

  useImperativeHandle(
    forwardedRef,
    () => ({
      selectedList,
      setSelectedList,
    }),
    [selectedList, setSelectedList],
  );

  const onCancel = () => {
    setVisible(false);
    setSelectedListByCancel();
  };

  const onSelectModalShow = () => {
    if (!isDisabled && !loading) {
      setVisible(true);
    }
  };

  const onOk = () => {
    setVisible(false);
    const newSelectedList = setSelectedListByOk();
    onOkProp?.(newSelectedList);
  };

  const onTreeChange = (nextValue: T[], event?: unknown) => {
    setSelectedList(
      onCheck
        ? onCheck(
            nextValue,
            event as Parameters<
              NonNullable<ISelectTableProps<T>["onCheck"]>
            >[1],
            selectedList,
          )
        : nextValue,
    );
  };

  const removeSelect = (event: React.MouseEvent) => {
    event.stopPropagation();
    setSelectedList([]);
    onChange?.([]);
  };
  const selectedTitle = value?.[0]?.[transformKey];

  const footerElement = (
    <div
      className={`${baseCls}-footer-actions`}
      style={{
        alignItems: "center",
        display: "flex",
        gap: 8,
        justifyContent: "flex-end",
        width: "100%",
      }}
    >
      <Button type="text" onClick={onCancel}>
        {intl.formatMessage({ id: "cancel", defaultMessage: "Cancel" })}
      </Button>
      <Button
        disabled={selectType !== "checkbox" && !selectedList.length}
        type="primary"
        onClick={onOk}
      >
        {intl.formatMessage({ id: "ok", defaultMessage: "OK" })}
      </Button>
    </div>
  );
  const footer = renderFooter
    ? renderFooter({
        node: footerElement,
        onCancel,
        onOk,
        selectedList,
      })
    : footerElement;

  return (
    <div className={classNames(baseCls, className)} id={id} style={style}>
      {showSelect && selectType === "radio" ? (
        <div
          aria-disabled={Boolean(isDisabled || loading)}
          aria-controls={treeId}
          aria-expanded={visible}
          aria-label={typeof title === "string" ? title : undefined}
          className={classNames(`${baseCls}-select-input`, {
            [`${baseCls}-select-disabled-input`]: isDisabled || loading,
          })}
          role="combobox"
          style={{ width: 320 }}
          tabIndex={isDisabled || loading ? -1 : 0}
          onClick={onSelectModalShow}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onSelectModalShow();
            }
          }}
        >
          {loading ? (
            <Spin className={`${baseCls}-select-input-spin`} />
          ) : (
            <>
              <div className={`${baseCls}-select-input-value`}>
                <div className={`${baseCls}-select-input-value-title`}>
                  <Text ellipsis value={selectedTitle ?? ""} />
                </div>
                {selectedTitle && !isDisabled ? (
                  <Icon
                    className={`${baseCls}-select-input-value-close-icon`}
                    color="neutral"
                    colorNumber={400}
                    type="close-circle-fill"
                    onClick={removeSelect}
                  />
                ) : null}
              </div>
              <Button
                aria-hidden
                style={{
                  alignItems: "center",
                  display: "flex",
                  height: 30,
                  justifyContent: "center",
                  padding: "4px 12px",
                  width: 40,
                }}
                tabIndex={-1}
              >
                <Icon color="neutral" colorNumber={700} type="select" />
              </Button>
            </>
          )}
        </div>
      ) : null}

      <Modal
        centered
        className={`${baseCls}-modal`}
        closeIcon={<Icon type="close" />}
        destroyOnClose={destroyOnClose}
        footer={footer}
        getContainer="body"
        open={visible}
        title={modalTitle ?? title}
        width={modalWidth}
        zIndex={modalZIndex ?? autoZIndex}
        onCancel={onCancel}
      >
        <CreateProvider value={{ linkJump: false }}>
          {alertMessage ? (
            <Alert
              className={`${baseCls}-alert`}
              closable={alertClosable}
              display="strong"
              message={alertMessage}
              type={alertType}
            />
          ) : null}
          <div className={`${baseCls}-virtualization-modal-body`} id={treeId}>
            <RunPathTree
              selectType={selectType}
              selectedKeys={selectedList.map((item) => item.uuid)}
              treeData={treeData}
              treeHeight={320}
              onSelectNode={onTreeChange}
            />
          </div>
        </CreateProvider>
      </Modal>
    </div>
  );
}

function ModalTreeSelect<T extends Item>(
  props: ISelectTableProps<T>,
  ref: any,
) {
  const {
    selectType = "radio",
    alertMessage,
    alertClosable = false,
    alertType = "info",
    className,
    style,
    onChange,
    onCheck,
    onOk: _onOk,
    value,
    treeData = [],
    checkItemDisabled,
    title,
  } = props;

  const selectTableContextValue = useMemo(
    () => ({
      // 设置列表 link 是否支持跳转
      linkJump: false,
    }),
    [],
  );

  const _onChange = (val: any[], e: any) => {
    if (onCheck) {
      onChange?.(onCheck?.(val, e, value));
    } else {
      onChange?.(val);
    }
  };

  const _treeData = useMemo(() => {
    if (!checkItemDisabled) {
      return treeData;
    }
    const transform: (val: TreeItem) => TreeItem = (item: TreeItem) => {
      const result = checkItemDisabled(item, value!);
      return {
        ...item,
        title: item.title,
        tooltip: isBoolean(result) ? undefined : result?.tooltip,
        disabled: isBoolean(result) ? result : result.disabled,
        children: item?.children?.map((child: TreeItem) => transform(child)),
      };
    };
    return treeData.map((item) => transform(item));
  }, [treeData, value, checkItemDisabled]);

  if (title) {
    return (
      <StandaloneModalTreeSelect
        forwardedRef={ref}
        props={props}
        treeData={checkItemDisabled ? _treeData : treeData}
      />
    );
  }

  return (
    <div className={classNames(baseCls, className)} style={style}>
      <CreateProvider value={selectTableContextValue}>
        {alertMessage && (
          <Alert
            closable={alertClosable}
            type={alertType}
            message={alertMessage}
            display="strong"
            className={`${baseCls}-alert`}
          />
        )}
        <div className={`${baseCls}-virtualization-modal-body`}>
          <RunPathTree
            selectType={selectType}
            treeHeight={320}
            treeData={checkItemDisabled ? _treeData : treeData}
            onSelectNode={_onChange}
            selectedKeys={value?.map((it) => it.uuid) ?? []}
          />
        </div>
      </CreateProvider>
    </div>
  );
}

export default React.forwardRef<ISelectTableRef<any>, ISelectTableProps<any>>(
  ModalTreeSelect,
);
