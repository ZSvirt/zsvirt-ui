import {
  ApolloClient,
  ApolloLink,
  ApolloProvider,
  InMemoryCache,
  Observable,
} from "@apollo/client";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { BackupStorageType } from "@zstack/zsphere-types";
import type { BackupStorage } from "@zstack/zsphere-types/graphql";
import React from "react";
import { useWatch } from "react-hook-form";
import { IntlProvider } from "react-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { BackupStorageModifyConfigValues } from "../../schema";
import type BasicCard from "../basic-config";
import ModifyConfig from "../index";

const boundary = vi.hoisted(() => ({
  action: vi.fn(),
  hostname: vi.fn().mockResolvedValue(null),
}));
vi.mock("@zstack/zsphere-hooks", () => ({ useAction: () => boundary.action }));
vi.mock("../../../utils", () => ({
  useValidator: () => ({ validatorBSHostname: boundary.hostname }),
}));
vi.mock("@zstack/zsphere-components", () => ({
  Auth: ({ children }: React.PropsWithChildren) => children,
}));
vi.mock("../basic-config", async (importOriginal) => {
  const actual = await importOriginal<{ default: typeof BasicCard }>();
  return {
    default: (props: React.ComponentProps<typeof actual.default>) => {
      const values = useWatch({ control: props.form.control });
      const { isDirty, dirtyFields, touchedFields, defaultValues } =
        props.form.formState;
      return (
        <>
          <actual.default {...props} />
          <output data-testid="form-state">
            {JSON.stringify({
              values,
              isDirty,
              dirtyFields,
              touchedFields,
              defaultValues,
            })}
          </output>
        </>
      );
    },
  };
});

interface Snapshot {
  values: BackupStorageModifyConfigValues;
  defaultValues: BackupStorageModifyConfigValues;
  isDirty: boolean;
  dirtyFields: Record<string, unknown>;
  touchedFields: Record<string, unknown>;
}
const state = (): Snapshot =>
  JSON.parse(screen.getByTestId("form-state").textContent!);
const edit = (id: string, value: string) => {
  const input = screen.getByTestId(id);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
};

function mount(
  type = BackupStorageType.ImageStoreBackupStorage,
  reservedCapacity = "1G",
) {
  const pending: Array<() => void> = [];
  const current = {
    uuid: "test-backup-storage",
    name: "origin",
    description: "original description",
    type,
    hostname: "192.0.2.10",
    url: "/backup-storage",
    sshPort: 22,
    username: "root",
    systemTag: [],
    mons: [],
    poolName: "test-pool",
    zone: { uuid: "test-zone", name: "test-zone" },
    reservedCapacity: 1073741824,
    totalCapacity: 107374182400,
    poolAvailableCapacity: 107374182400,
    poolUsedCapacity: 0,
  } as BackupStorage;
  const client = new ApolloClient({
    cache: new InMemoryCache({ addTypename: false }),
    link: new ApolloLink(
      (operation) =>
        new Observable((observer) => {
          expect(operation.operationName).toBe("resourceConfigList");
          expect(operation.variables.conditions).toContainEqual({
            key: "resourceUuid",
            value: current.uuid,
            op: "eq",
          });
          pending.push(() => {
            observer.next({
              data: {
                resourceConfigList: {
                  list: [
                    ["backupStorage", "reservedCapacity", reservedCapacity],
                    ["imagestore", "blob.upload.concurrency", "4"],
                    ["imagestore", "blob.download.concurrency", "8"],
                  ].map(([category, name, value]) => ({
                    category,
                    name,
                    value,
                    resourceType: "BackupStorage",
                    resourceUuid: current.uuid,
                    uuid: name,
                    globalConfigValue: value,
                    dependentResourceType: null,
                  })),
                },
              },
            });
            observer.complete();
          });
        }),
    ),
  });
  const close = vi.fn();
  render(
    <ApolloProvider client={client}>
      <IntlProvider
        locale="zh-CN"
        messages={{ ok: "Confirm", cancel: "Cancel" }}
      >
        <ModifyConfig visible setVisible={close} selectedList={[current]} />
      </IntlProvider>
    </ApolloProvider>,
  );
  return {
    close,
    async release() {
      await waitFor(() => expect(pending).toHaveLength(1));
      await act(async () => pending.shift()!());
      await waitFor(() =>
        expect(state().values.blobDownloadConcurrency).toBe("8"),
      );
    },
  };
}

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("resourceConfigList deferred refill", () => {
  it.each([
    ["1K", "KB"],
    ["1M", "MB"],
    ["1G", "GB"],
    ["1T", "TB"],
    ["1KB", "KB"],
    ["1MB", "MB"],
    ["1GB", "GB"],
    ["1tb", "TB"],
  ])("matches the capacity option for %s", async (capacity, unit) => {
    const query = mount(BackupStorageType.ImageStoreBackupStorage, capacity);
    await query.release();
    expect(state().values.reservedCapacity).toEqual({ number: 1, unit });
    expect(screen.getByRole("combobox").textContent).toBe(unit);
  });

  it.each([BackupStorageType.ImageStoreBackupStorage, BackupStorageType.Ceph])(
    "%s preserves basic edits, dirty/touched state and only updates advanced defaults",
    async (type) => {
      const query = mount(type);
      edit("field-input-name", "read-only-edit-before-response");
      edit("field-textarea-description", "edited description");
      if (type === BackupStorageType.ImageStoreBackupStorage) {
        edit("field-input-hostname", "192.0.2.11");
      }
      await query.release();
      const snapshot = state();
      expect(snapshot.values.name).toBe("read-only-edit-before-response");
      expect(snapshot.values.description).toBe("edited description");
      expect(snapshot.isDirty).toBe(true);
      expect(snapshot.dirtyFields).toMatchObject({
        name: true,
        description: true,
      });
      expect(snapshot.touchedFields).toMatchObject({
        name: true,
        description: true,
      });
      expect(snapshot.defaultValues.name).toBe("origin");
      expect(snapshot.values.reservedCapacity).toEqual({
        number: 1,
        unit: "GB",
      });
      expect(snapshot.defaultValues).toMatchObject({
        reservedCapacity: { number: 1, unit: "GB" },
        blobUploadConcurrency: "4",
        blobDownloadConcurrency: "8",
      });
      expect(snapshot.dirtyFields).not.toHaveProperty("reservedCapacity");
      expect(snapshot.dirtyFields).not.toHaveProperty("blobUploadConcurrency");
      expect(snapshot.values.hostname).toBe(
        type === BackupStorageType.ImageStoreBackupStorage
          ? "192.0.2.11"
          : "192.0.2.10",
      );
      expect(snapshot.dirtyFields.hostname).toBe(
        type === BackupStorageType.ImageStoreBackupStorage ? true : undefined,
      );
    },
  );

  it("submits early basic edits against original baseline without unchanged advanced values or byte changes", async () => {
    const query = mount();
    edit("field-input-name", "read-only-edit-before-response");
    edit("field-textarea-description", "edited description");
    await query.release();
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(boundary.action).toHaveBeenCalledTimes(1));
    expect(boundary.action.mock.calls[0][0].payload).toEqual({
      uuid: "test-backup-storage",
      preSystemTags: [],
      name: "read-only-edit-before-response",
      description: "edited description",
    });
  });

  it("does not submit an action when only server defaults were filled", async () => {
    const query = mount();
    await query.release();
    expect(state().isDirty).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(query.close).toHaveBeenCalledWith(false));
    expect(boundary.action).not.toHaveBeenCalled();
  });

  it("displays the refilled 1G using the matching GB option", async () => {
    const query = mount();
    await query.release();
    expect(
      (
        screen.getByTestId(
          "field-input-unit-reservedCapacity",
        ) as HTMLInputElement
      ).value,
    ).toBe("1");
    expect(screen.getByRole("combobox").textContent).toBe("GB");
    expect(state().values.reservedCapacity).toEqual({ number: 1, unit: "GB" });
    expect(boundary.action).not.toHaveBeenCalled();
  });

  it("uses refilled advanced values as defaults while retaining later advanced edits in the payload", async () => {
    const query = mount();
    await query.release();
    edit("field-input-number-blobUploadConcurrency", "6");
    expect(state().dirtyFields.blobUploadConcurrency).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(boundary.action).toHaveBeenCalledTimes(1));
    expect(boundary.action.mock.calls[0][0].payload).toEqual({
      uuid: "test-backup-storage",
      preSystemTags: [],
      blobUploadConcurrency: "6",
    });
  });
});
