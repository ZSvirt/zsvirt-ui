import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import enUSMessages from "@zstack/i18n/zstack/zsv/locale/en-US.json";
import React from "react";
import { IntlProvider } from "react-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { VDDK_TAR_GZ_FILE_NAME } from "../constants";
import type * as VddkArchive from "./create-vddk-tar-gz";

const hookMocks = vi.hoisted(() => {
  const configs: Array<Record<string, unknown>> = [];
  const submitHandle = vi.fn(async () => null);
  return {
    configs,
    submitHandle,
    useUploadPackage: vi.fn((config: Record<string, unknown>) => {
      configs.push(config);
      return { submitHandle };
    }),
  };
});

const tarGzMocks = vi.hoisted(() => ({
  createVddkTarGz: vi.fn<() => Promise<File>>(),
}));

const messageMocks = vi.hoisted(() => ({
  error: vi.fn(),
}));

type ValidationRule = {
  validator?: (rule: unknown, value: File[] | undefined) => Promise<void>;
};

type UploadFileItem = {
  uid: string;
  name: string;
  originFileObj?: File;
};

type UploadChangeInfo = {
  file: UploadFileItem;
  fileList: UploadFileItem[];
};

const VDDK_FILES = [
  "vddk-8.0.3-linux.tar.gz",
  "vddk-6.7.3-linux.tar.gz",
] as const;

const formMocks = vi.hoisted(() => {
  const state: {
    files: File[] | undefined;
    rules: ValidationRule[];
  } = { files: undefined, rules: [] };
  const form = {
    resetFields: vi.fn(() => {
      state.files = undefined;
    }),
    setFieldsValue: vi.fn((values: { vddkFiles?: File[] }) => {
      state.files = values.vddkFiles;
    }),
    validateFields: vi.fn(async () => {
      for (const rule of state.rules) {
        await rule.validator?.({}, state.files);
      }
      return { uploadMethod: "local", vddkFiles: state.files };
    }),
  };
  return { form, state };
});

const fileSelectMocks = vi.hoisted(() => ({
  files: [] as File[],
  items: null as UploadFileItem[] | null,
  multiple: false,
  multipleSelect: false,
  beforeUploadResults: [] as unknown[],
  openFileDialogOnClick: true,
}));

vi.mock("@zstack/zsphere-hooks", () => ({
  useUploadPackage: hookMocks.useUploadPackage,
}));

vi.mock("./create-vddk-tar-gz", async (importOriginal) => {
  const actual = await importOriginal<typeof VddkArchive>();
  return { ...actual, createVddkTarGz: tarGzMocks.createVddkTarGz };
});

vi.mock("antd", () => ({ message: messageMocks }));

vi.mock("@zstack/zsphere-components", () => {
  const FormComponent = ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  );
  const FormItem = ({
    children,
    getValueFromEvent,
    name,
    rules = [],
    valuePropName,
  }: {
    children?: React.ReactNode;
    getValueFromEvent?: (info: UploadChangeInfo) => File[];
    name?: string;
    rules?: ValidationRule[];
    valuePropName?: string;
  }) => {
    const [errorMessage, setErrorMessage] = React.useState("");
    if (name === "vddkFiles") {
      formMocks.state.rules = rules;
    }
    if (name !== "vddkFiles" || !React.isValidElement(children)) {
      return <div>{children}</div>;
    }
    const element = children as React.ReactElement<{
      onChange?: (info: UploadChangeInfo) => void;
    }>;
    const originalOnChange = element.props.onChange;
    return (
      <div data-value-prop-name={valuePropName}>
        {React.cloneElement(element, {
          onChange: (info: UploadChangeInfo) => {
            const files = getValueFromEvent?.(info) ?? [];
            formMocks.state.files = files;
            originalOnChange?.(info);
            void (async () => {
              for (const rule of rules) {
                await rule.validator?.({}, files);
              }
            })().then(
              () => setErrorMessage(""),
              (error: unknown) =>
                setErrorMessage(
                  error instanceof Error ? error.message : String(error),
                ),
            );
          },
        } as never)}
        {errorMessage && <span role="alert">{errorMessage}</span>}
      </div>
    );
  };
  const Form = Object.assign(FormComponent, {
    Item: FormItem,
    useForm: () => [formMocks.form],
  });
  return {
    Form,
    Upload: ({
      accept,
      beforeUpload,
      fileList = [],
      multiple,
      multipleSelect,
      onChange,
      onRemove,
      openFileDialogOnClick,
    }: {
      accept?: string;
      beforeUpload?: (file: File, fileList: File[]) => unknown;
      fileList?: UploadFileItem[];
      multiple?: boolean;
      multipleSelect?: boolean;
      onChange?: (info: UploadChangeInfo) => void;
      onRemove?: (file: UploadFileItem) => boolean;
      openFileDialogOnClick?: boolean;
    }) => {
      fileSelectMocks.multiple = Boolean(multiple);
      fileSelectMocks.multipleSelect = Boolean(multipleSelect);
      fileSelectMocks.openFileDialogOnClick = openFileDialogOnClick !== false;
      return (
        <div>
          <button
            type="button"
            data-accept={accept}
            onClick={() => {
              if (openFileDialogOnClick === false) {
                return;
              }
              const selectedFileList =
                fileSelectMocks.items ??
                fileSelectMocks.files.map((file, index) => ({
                  uid: `selected-${index}`,
                  name: file.name,
                  originFileObj: file,
                }));
              fileSelectMocks.beforeUploadResults = fileSelectMocks.files.map(
                (file) => beforeUpload?.(file, fileSelectMocks.files),
              );
              if (selectedFileList[0]) {
                onChange?.({
                  file: selectedFileList[0],
                  fileList: selectedFileList,
                });
              }
            }}
          >
            select-vddk-packages
          </button>
          {fileList.map((file) => (
            <div key={file.uid}>
              <span>{file.name}</span>
              <button
                type="button"
                onClick={() => onRemove?.(file)}
              >{`remove-${file.uid}`}</button>
            </div>
          ))}
        </div>
      );
    },
  };
});

vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogForm: ({
    alertMessage,
    children,
    confirmLoading,
    form,
    onOk,
    setVisible,
    title,
  }: {
    alertMessage: React.ReactNode;
    children: React.ReactNode;
    confirmLoading?: boolean;
    form: typeof formMocks.form;
    onOk: (data: Record<string, unknown>) => Promise<void>;
    setVisible: (visible: boolean) => void;
    title: string;
  }) => {
    return (
      <section>
        <h1>{title}</h1>
        <div>{alertMessage}</div>
        {children}
        <button
          type="button"
          disabled={confirmLoading}
          onClick={() => {
            void form
              .validateFields()
              .then((values) => onOk(values))
              .then(() => setVisible(false))
              .catch(() => null);
          }}
        >
          submit-vddk
        </button>
        <button type="button" onClick={() => setVisible(false)}>
          cancel-vddk
        </button>
      </section>
    );
  },
}));

import UploadVddkDialog from ".";
import { useVddkUploadLifecycle } from "./lifecycle-store";

const createRequiredFiles = () => [
  new File(["eight"], VDDK_FILES[0]),
  new File(["six"], VDDK_FILES[1]),
];

const renderDialog = (
  props: Partial<React.ComponentProps<typeof UploadVddkDialog>> = {},
) =>
  render(
    <IntlProvider locale="en-US" messages={enUSMessages} onError={vi.fn()}>
      <UploadVddkDialog visible setVisible={vi.fn()} {...props} />
    </IntlProvider>,
  );

const UploadDialogHarness = () => {
  const [visible, setVisible] = React.useState(true);

  return (
    <>
      <button type="button" onClick={() => setVisible(true)}>
        open-vddk-dialog
      </button>
      {visible && (
        <IntlProvider locale="en-US" messages={enUSMessages} onError={vi.fn()}>
          <UploadVddkDialog visible setVisible={setVisible} />
        </IntlProvider>
      )}
      <output data-testid="dialog-visible">{String(visible)}</output>
    </>
  );
};

const selectCurrentFiles = () =>
  fireEvent.click(screen.getByText("select-vddk-packages"));

describe("UploadVddkDialog", () => {
  beforeEach(() => {
    hookMocks.configs.length = 0;
    hookMocks.submitHandle.mockReset();
    hookMocks.submitHandle.mockResolvedValue(null);
    hookMocks.useUploadPackage.mockClear();
    tarGzMocks.createVddkTarGz.mockReset();
    tarGzMocks.createVddkTarGz.mockResolvedValue(
      new File(["archive"], VDDK_TAR_GZ_FILE_NAME, {
        type: "application/gzip",
      }),
    );
    messageMocks.error.mockClear();
    formMocks.state.files = undefined;
    formMocks.state.rules = [];
    formMocks.form.resetFields.mockClear();
    formMocks.form.setFieldsValue.mockClear();
    formMocks.form.validateFields.mockClear();
    fileSelectMocks.files = createRequiredFiles();
    fileSelectMocks.items = null;
    fileSelectMocks.multiple = false;
    fileSelectMocks.multipleSelect = false;
    fileSelectMocks.beforeUploadResults = [];
    fileSelectMocks.openFileDialogOnClick = true;
    useVddkUploadLifecycle.getState().clearCurrent();
  });

  it("selects and lists both files through the OVF upload component, then submits one tar.gz", async () => {
    renderDialog();

    expect(fileSelectMocks.multiple).toBe(true);
    expect(fileSelectMocks.multipleSelect).toBe(true);
    expect(
      screen.getByText("VDDK 6.7.3 (Linux) and 8.0.3 (Linux) are required."),
    ).toBeTruthy();
    expect(screen.queryByText("Go to Download")).toBeNull();
    expect(screen.getByText("submit-vddk")).toHaveProperty("disabled", false);
    selectCurrentFiles();
    await waitFor(() =>
      expect(screen.getByText("submit-vddk")).toHaveProperty("disabled", false),
    );
    expect(fileSelectMocks.beforeUploadResults).toEqual([false, false]);
    expect(screen.getByText(VDDK_FILES[0])).toBeTruthy();
    expect(screen.getByText(VDDK_FILES[1])).toBeTruthy();
    expect(fileSelectMocks.openFileDialogOnClick).toBe(false);

    fireEvent.click(screen.getByText("submit-vddk"));
    await waitFor(() => expect(hookMocks.submitHandle).toHaveBeenCalledOnce());
    const [data, archiveFile] = hookMocks.submitHandle.mock
      .calls[0] as unknown as [Record<string, unknown>, File];
    expect(archiveFile.name).toBe(VDDK_TAR_GZ_FILE_NAME);
    expect(data.dragger).toBe(archiveFile);
    expect(data).not.toHaveProperty("vddkFiles");
    expect(data).not.toHaveProperty("vddkVersion");
    expect(data).not.toHaveProperty("vddkBatchId");
    expect(useVddkUploadLifecycle.getState().phase).toBe("initializing");
    expect(hookMocks.useUploadPackage).toHaveBeenCalledWith(
      expect.objectContaining({
        jobName: "APIUploadSoftwarePackageToVmMsg",
        recovery: { mode: "memory" },
        uploadType: "migrationServicePackage",
      }),
    );
  });

  it("rejects an incomplete selection before creating a tar.gz job", async () => {
    fileSelectMocks.files = [createRequiredFiles()[0]];
    renderDialog();
    selectCurrentFiles();
    expect((await screen.findByRole("alert")).textContent).toContain("two");
    expect(screen.getByText("submit-vddk")).toHaveProperty("disabled", false);
    fireEvent.click(screen.getByText("submit-vddk"));
    await waitFor(() =>
      expect(formMocks.form.validateFields).toHaveBeenCalledOnce(),
    );
    expect(hookMocks.submitHandle).not.toHaveBeenCalled();
  });

  it("keeps all selected files visible and rejects a three-file selection", async () => {
    fileSelectMocks.files = [
      ...createRequiredFiles(),
      new File(["extra"], "extra-vddk.tar.gz"),
    ];
    renderDialog();
    selectCurrentFiles();

    expect((await screen.findByRole("alert")).textContent).toContain("two");
    expect(screen.getByText("extra-vddk.tar.gz")).toBeTruthy();
    expect(screen.getByText("submit-vddk")).toHaveProperty("disabled", false);
    expect(hookMocks.submitHandle).not.toHaveBeenCalled();
  });

  it("does not append another picker selection before the current list is cleared", async () => {
    renderDialog();
    selectCurrentFiles();
    await waitFor(() =>
      expect(screen.getByText("submit-vddk")).toHaveProperty("disabled", false),
    );

    fileSelectMocks.files = [new File(["extra"], "extra-vddk.tar.gz")];
    selectCurrentFiles();

    expect(screen.queryByText("extra-vddk.tar.gz")).toBeNull();
    expect(screen.getByText(VDDK_FILES[0])).toBeTruthy();
    expect(screen.getByText(VDDK_FILES[1])).toBeTruthy();
    expect(formMocks.state.files).toHaveLength(2);
  });

  it("clears the selection instead of silently dropping a file without originFileObj", async () => {
    fileSelectMocks.items = [
      {
        uid: "selected-0",
        name: VDDK_FILES[0],
        originFileObj: createRequiredFiles()[0],
      },
      { uid: "selected-1", name: VDDK_FILES[1] },
    ];
    renderDialog();
    selectCurrentFiles();

    expect(messageMocks.error).toHaveBeenCalledWith(
      "Unable to validate the selected VDDK files.",
    );
    expect(screen.getByText("submit-vddk")).toHaveProperty("disabled", false);
    expect(screen.queryByText(VDDK_FILES[0])).toBeNull();
    expect(screen.queryByText(VDDK_FILES[1])).toBeNull();
    expect(formMocks.state.files).toBeUndefined();
  });

  it("removes only the selected file and keeps other uploaded file", async () => {
    renderDialog();
    selectCurrentFiles();
    await waitFor(() =>
      expect(screen.getByText("submit-vddk")).toHaveProperty("disabled", false),
    );

    fireEvent.click(screen.getByText("remove-selected-0"));

    await waitFor(() =>
      expect(screen.getByText("submit-vddk")).toHaveProperty("disabled", false),
    );
    expect(screen.queryByText(VDDK_FILES[0])).toBeNull();
    expect(screen.getByText(VDDK_FILES[1])).toBeTruthy();
    expect(fileSelectMocks.openFileDialogOnClick).toBe(true);
    expect(formMocks.state.files).toHaveLength(1);

    const replacement = new File(["replacement"], "vddk-replacement.tar.gz");
    fileSelectMocks.files = [replacement];
    fileSelectMocks.items = [
      {
        uid: "selected-1",
        name: VDDK_FILES[1],
        originFileObj: createRequiredFiles()[1],
      },
      {
        uid: "replacement",
        name: replacement.name,
        originFileObj: replacement,
      },
    ];
    selectCurrentFiles();

    await waitFor(() =>
      expect(screen.getByText("submit-vddk")).toHaveProperty("disabled", false),
    );
    expect(screen.getByText(replacement.name)).toBeTruthy();
  });

  it("prevents double confirmation from creating a second upload task", async () => {
    let resolveUpload!: () => void;
    hookMocks.submitHandle.mockImplementation(
      () =>
        new Promise<null>((resolve) => {
          resolveUpload = () => resolve(null);
        }),
    );
    renderDialog();
    selectCurrentFiles();
    await waitFor(() =>
      expect(screen.getByText("submit-vddk")).toHaveProperty("disabled", false),
    );

    fireEvent.click(screen.getByText("submit-vddk"));
    fireEvent.click(screen.getByText("submit-vddk"));
    await waitFor(() => expect(hookMocks.submitHandle).toHaveBeenCalledOnce());
    resolveUpload();
  });

  it("cancels an in-flight archive preparation before it can create an upload task", async () => {
    let resolveArchive!: (file: File) => void;
    tarGzMocks.createVddkTarGz.mockImplementationOnce(
      () =>
        new Promise<File>((resolve) => {
          resolveArchive = resolve;
        }),
    );
    const view = renderDialog();
    selectCurrentFiles();
    await waitFor(() =>
      expect(screen.getByText("submit-vddk")).toHaveProperty("disabled", false),
    );

    fireEvent.click(screen.getByText("submit-vddk"));
    await waitFor(() =>
      expect(tarGzMocks.createVddkTarGz).toHaveBeenCalledOnce(),
    );
    expect(useVddkUploadLifecycle.getState().phase).toBe("preparing");

    view.unmount();
    expect(useVddkUploadLifecycle.getState().phase).toBe("idle");
    await act(async () => {
      resolveArchive(new File(["archive"], VDDK_TAR_GZ_FILE_NAME));
      await Promise.resolve();
    });
    expect(hookMocks.submitHandle).not.toHaveBeenCalled();
  });

  it.each(["success", "failure"] as const)(
    "keeps a reopened dialog and its new selection when the cancelled %s archive finishes late",
    async (oldArchiveResult) => {
      let resolveOldArchive!: (file: File) => void;
      let rejectOldArchive!: (error: Error) => void;
      tarGzMocks.createVddkTarGz.mockImplementationOnce(
        () =>
          new Promise<File>((resolve, reject) => {
            resolveOldArchive = resolve;
            rejectOldArchive = reject;
          }),
      );
      render(<UploadDialogHarness />);
      selectCurrentFiles();
      await waitFor(() =>
        expect(screen.getByText("submit-vddk")).toHaveProperty(
          "disabled",
          false,
        ),
      );

      fireEvent.click(screen.getByText("submit-vddk"));
      await waitFor(() =>
        expect(tarGzMocks.createVddkTarGz).toHaveBeenCalledOnce(),
      );
      fireEvent.click(screen.getByText("cancel-vddk"));
      expect(screen.getByTestId("dialog-visible").textContent).toBe("false");

      fireEvent.click(screen.getByText("open-vddk-dialog"));
      const secondBatchFiles = createRequiredFiles();
      fileSelectMocks.files = secondBatchFiles;
      selectCurrentFiles();
      await waitFor(() => expect(screen.getByText(VDDK_FILES[0])).toBeTruthy());
      expect(screen.getByText(VDDK_FILES[1])).toBeTruthy();

      await act(async () => {
        if (oldArchiveResult === "success") {
          resolveOldArchive(new File(["old archive"], VDDK_TAR_GZ_FILE_NAME));
        } else {
          rejectOldArchive(new Error("late archive failure"));
        }
        await Promise.resolve();
      });

      expect(screen.getByTestId("dialog-visible").textContent).toBe("true");
      expect(screen.getByText(VDDK_FILES[0])).toBeTruthy();
      expect(screen.getByText(VDDK_FILES[1])).toBeTruthy();
      expect(hookMocks.submitHandle).not.toHaveBeenCalled();
      expect(messageMocks.error).not.toHaveBeenCalled();

      fireEvent.click(screen.getByText("submit-vddk"));
      await waitFor(() =>
        expect(tarGzMocks.createVddkTarGz).toHaveBeenCalledTimes(2),
      );
      expect(tarGzMocks.createVddkTarGz).toHaveBeenNthCalledWith(
        2,
        secondBatchFiles,
      );
      await waitFor(() =>
        expect(hookMocks.submitHandle).toHaveBeenCalledOnce(),
      );
      await waitFor(() =>
        expect(screen.getByTestId("dialog-visible").textContent).toBe("false"),
      );
    },
  );

  it("keeps the dialog retryable after initialization failure and closes after a successful retry", async () => {
    hookMocks.submitHandle.mockRejectedValueOnce(
      new Error("initialization failed"),
    );
    render(<UploadDialogHarness />);
    selectCurrentFiles();
    await waitFor(() =>
      expect(screen.getByText("submit-vddk")).toHaveProperty("disabled", false),
    );
    fireEvent.click(screen.getByText("submit-vddk"));

    await waitFor(() => expect(hookMocks.submitHandle).toHaveBeenCalledOnce());
    await waitFor(() => expect(messageMocks.error).toHaveBeenCalledOnce());
    await waitFor(() =>
      expect(useVddkUploadLifecycle.getState().phase).toBe("idle"),
    );
    expect(screen.getByTestId("dialog-visible").textContent).toBe("true");
    expect(screen.getByText(VDDK_FILES[0])).toBeTruthy();
    expect(screen.getByText(VDDK_FILES[1])).toBeTruthy();
    expect(messageMocks.error).toHaveBeenCalledWith(
      "Unable to start the VDDK upload. Try again.",
    );

    expect(screen.getByText("submit-vddk")).toHaveProperty("disabled", false);
    fireEvent.click(screen.getByText("submit-vddk"));

    await waitFor(() =>
      expect(hookMocks.submitHandle).toHaveBeenCalledTimes(2),
    );
    await waitFor(() =>
      expect(screen.getByTestId("dialog-visible").textContent).toBe("false"),
    );
  });

  it("ignores an archive preparation error after the dialog has been cancelled", async () => {
    let rejectArchive!: (error: Error) => void;
    tarGzMocks.createVddkTarGz.mockImplementationOnce(
      () =>
        new Promise<File>((_resolve, reject) => {
          rejectArchive = reject;
        }),
    );
    const view = renderDialog();
    selectCurrentFiles();
    await waitFor(() =>
      expect(screen.getByText("submit-vddk")).toHaveProperty("disabled", false),
    );

    fireEvent.click(screen.getByText("submit-vddk"));
    await waitFor(() =>
      expect(tarGzMocks.createVddkTarGz).toHaveBeenCalledOnce(),
    );
    view.unmount();
    await act(async () => {
      rejectArchive(new Error("late archive failure"));
      await Promise.resolve();
    });

    expect(hookMocks.submitHandle).not.toHaveBeenCalled();
    expect(useVddkUploadLifecycle.getState().phase).toBe("idle");
    expect(messageMocks.error).not.toHaveBeenCalled();
  });

  it("reports archive preparation errors without starting an upload", async () => {
    tarGzMocks.createVddkTarGz.mockRejectedValueOnce(new Error("read failed"));
    renderDialog();
    selectCurrentFiles();
    await waitFor(() =>
      expect(screen.getByText("submit-vddk")).toHaveProperty("disabled", false),
    );
    fireEvent.click(screen.getByText("submit-vddk"));

    await waitFor(() =>
      expect(messageMocks.error).toHaveBeenCalledWith(
        "Unable to prepare the VDDK archive for upload.",
      ),
    );
    expect(hookMocks.submitHandle).not.toHaveBeenCalled();
    expect(screen.getByText(VDDK_FILES[0])).toBeTruthy();
  });

  it("keeps the one tar.gz action lifecycle after the dialog unmounts", async () => {
    const view = renderDialog();
    selectCurrentFiles();
    await waitFor(() =>
      expect(screen.getByText("submit-vddk")).toHaveProperty("disabled", false),
    );
    fireEvent.click(screen.getByText("submit-vddk"));
    await waitFor(() => expect(hookMocks.submitHandle).toHaveBeenCalledOnce());
    const config = hookMocks.configs.at(-1) as {
      onStart?: (context: { actionId?: string }) => void;
      onActionFinish?: (result: Record<string, number | string>) => void;
    };
    config.onStart?.({ actionId: "action-1" });
    expect(useVddkUploadLifecycle.getState()).toMatchObject({
      phase: "uploading",
      actionId: "action-1",
    });
    view.unmount();
    config.onActionFinish?.({
      total: 1,
      success: 0,
      fail: 1,
      exception: 0,
      actionId: "action-1",
    });
    expect(useVddkUploadLifecycle.getState()).toMatchObject({
      phase: "verifying",
      actionId: "action-1",
    });
  });

  it.each([
    [500, "The server returned HTTP 500 while uploading VDDK."],
    [0, "VDDK upload failed because the network connection was interrupted."],
  ])(
    "reports transfer status %i and marks the attempt failed",
    async (status, text) => {
      renderDialog();
      selectCurrentFiles();
      await waitFor(() =>
        expect(screen.getByText("submit-vddk")).toHaveProperty(
          "disabled",
          false,
        ),
      );
      fireEvent.click(screen.getByText("submit-vddk"));
      await waitFor(() =>
        expect(hookMocks.submitHandle).toHaveBeenCalledOnce(),
      );

      const config = hookMocks.configs.at(-1) as {
        onStart?: (context: { actionId?: string }) => void;
        onUploadError?: (context: Record<string, unknown>) => void;
      };
      config.onStart?.({ actionId: "action-tar-gz" });
      expect(useVddkUploadLifecycle.getState()).toMatchObject({
        phase: "uploading",
        actionId: "action-tar-gz",
      });

      config.onUploadError?.({ error: { offset: 0, retryable: true, status } });
      expect(useVddkUploadLifecycle.getState()).toMatchObject({
        phase: "failed",
        actionId: "action-tar-gz",
      });
      expect(messageMocks.error).toHaveBeenCalledWith(text);
    },
  );

  it.each([
    ["settled", "NOT_UPLOADED", "idle", undefined, 1],
    ["confirmed uploaded", "UPLOADED", "idle", undefined, 0],
    ["superseded", "NOT_UPLOADED", "uploading", "new-action", 0],
    ["already reported", "NOT_UPLOADED", "idle", undefined, 1],
  ] as const)(
    "handles an HTTP failure callback for a %s transfer",
    async (state, serverStatus, phase, actionId, errorCount) => {
      const view = renderDialog();
      selectCurrentFiles();
      await waitFor(() =>
        expect(screen.getByText("submit-vddk")).toHaveProperty(
          "disabled",
          false,
        ),
      );
      fireEvent.click(screen.getByText("submit-vddk"));
      await waitFor(() =>
        expect(hookMocks.submitHandle).toHaveBeenCalledOnce(),
      );

      const config = hookMocks.configs.at(-1) as {
        onStart: (context: { actionId: string }) => void;
        onUploadError: (context: Record<string, unknown>) => void;
      };
      config.onStart({ actionId: "settled-action" });
      view.unmount();

      const reportError = () =>
        config.onUploadError({
          error: { offset: 0, retryable: true, status: 500 },
        });
      const lifecycle = useVddkUploadLifecycle.getState();
      if (state === "already reported") {
        reportError();
      }
      lifecycle.clearAttempt(lifecycle.attemptId, serverStatus);
      if (state === "superseded") {
        lifecycle.markInitialized(lifecycle.beginAttempt(), "new-action");
      }
      reportError();
      if (state === "settled") {
        reportError();
      }

      expect(messageMocks.error.mock.calls).toEqual(
        Array.from({ length: errorCount }, () => [
          "The server returned HTTP 500 while uploading VDDK.",
        ]),
      );
      expect(useVddkUploadLifecycle.getState()).toMatchObject({
        phase,
        actionId,
      });
    },
  );
});
