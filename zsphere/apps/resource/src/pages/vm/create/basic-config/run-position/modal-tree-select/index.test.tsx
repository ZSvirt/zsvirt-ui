import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import ModalTreeSelect, { type ISelectTableRef } from ".";

vi.mock("@zstack/design", () => ({
  Button: ({
    children,
    onClick,
    disabled,
  }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button type="button" onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
  Text: ({ children }: React.PropsWithChildren) => <span>{children}</span>,
}));
vi.mock("@zstack/icon", () => ({ Icon: () => null }));
vi.mock("@zstack/zsphere-components", () => ({
  Spin: () => null,
  Alert: () => null,
}));
vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogBase: ({
    visible,
    children,
    footer,
  }: React.PropsWithChildren<{
    visible?: boolean;
    footer?: React.ReactNode;
  }>) =>
    visible ? (
      <section aria-label="placement">
        {children}
        {footer}
      </section>
    ) : null,
  DialogWeak: ({
    visible,
    footer,
  }: {
    visible?: boolean;
    footer?: React.ReactNode;
  }) =>
    visible ? <section aria-label="confirmation">{footer}</section> : null,
}));
vi.mock("react-intl", () => ({
  useIntl: () => ({ formatMessage: ({ id }: { id: string }) => id }),
}));
vi.mock("./tree", () => ({ default: () => null }));

afterEach(cleanup);

const cluster = {
  __typename: "Cluster",
  uuid: "cluster-1",
  title: "Cluster 1",
};
const host = { __typename: "HostVO", uuid: "host-1", title: "Host 1", cluster };
const treeData = [{ ...cluster, children: [host] }];

describe("VM placement confirmation", () => {
  it("blocks stale candidates and loading, then allows the current host", () => {
    const onChange = vi.fn();
    const value = [host];
    const view = (candidates: typeof treeData, loading = false) => (
      <ModalTreeSelect
        title="placement"
        visible
        showSelect={false}
        value={value}
        treeData={candidates}
        loading={loading}
        onChange={onChange}
      />
    );
    const { rerender } = render(view(treeData));
    const confirm = () =>
      within(screen.getByRole("region", { name: "placement" })).getByRole(
        "button",
        { name: "ok" },
      ) as HTMLButtonElement;
    expect(confirm().disabled).toBe(false);

    rerender(view([]));
    expect(confirm().disabled).toBe(true);
    fireEvent.click(confirm());
    expect(onChange).not.toHaveBeenCalled();

    rerender(view(treeData, true));
    expect(confirm().disabled).toBe(true);
    fireEvent.click(confirm());
    expect(onChange).not.toHaveBeenCalled();

    rerender(view(treeData));
    expect(confirm().disabled).toBe(false);
    fireEvent.click(confirm());
    expect(onChange).toHaveBeenCalledWith([host]);
  });

  it("rechecks candidate availability after opening the cluster-change confirmation", () => {
    const onChange = vi.fn();
    const ref = React.createRef<ISelectTableRef<typeof cluster>>();
    const value = [host];
    const otherCluster = {
      __typename: "Cluster",
      uuid: "cluster-2",
      title: "Cluster 2",
    };
    const view = (candidates: (typeof cluster)[]) => (
      <ModalTreeSelect
        ref={ref}
        title="placement"
        visible
        showSelect={false}
        value={value}
        treeData={candidates}
        onChange={onChange}
      />
    );
    const { rerender } = render(view([otherCluster]));
    act(() => ref.current?.setSelectedList([otherCluster]));
    fireEvent.click(
      within(screen.getByRole("region", { name: "placement" })).getByRole(
        "button",
        { name: "ok" },
      ),
    );
    expect(screen.getByRole("region", { name: "confirmation" })).toBeTruthy();

    rerender(view([]));
    fireEvent.click(
      within(screen.getByRole("region", { name: "confirmation" })).getByRole(
        "button",
        { name: "ok" },
      ),
    );
    expect(onChange).not.toHaveBeenCalled();

    rerender(view([otherCluster]));
    fireEvent.click(
      within(screen.getByRole("region", { name: "confirmation" })).getByRole(
        "button",
        { name: "ok" },
      ),
    );
    expect(onChange).toHaveBeenCalledWith([otherCluster]);
  });
});
