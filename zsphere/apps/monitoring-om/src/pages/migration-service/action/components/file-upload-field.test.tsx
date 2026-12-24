import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import React from "react";
import { useForm } from "react-hook-form";
import { IntlProvider } from "react-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FileUploadField } from "./file-upload-field";

const mocks = vi.hoisted(() => ({
  supported: vi.fn(),
  pick: vi.fn(),
  selected: vi.fn(),
  submit: vi.fn(),
}));

vi.mock("@zstack/zsphere-hooks", () => ({
  isFileSystemAccessSupported: mocks.supported,
  pickUploadFileHandle: mocks.pick,
}));

vi.mock("@zstack/icon", () => ({
  IconCloudUpload: () => null,
  IconCloseCircleFill: () => null,
}));

vi.mock("@zstack/design", async () => {
  const { Controller } = await import("react-hook-form");
  const React = await import("react");
  return {
    FormField: Controller,
    FormControl: ({ children }: { children: React.ReactNode }) => children,
    FormItem: ({ children }: { children: React.ReactNode }) => (
      <div>{children}</div>
    ),
    FormLabel: ({ children }: { children: React.ReactNode }) => (
      <label>{children}</label>
    ),
    FormMessage: () => null,
    Input: React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
      (props, ref) => <input {...props} ref={ref} />,
    ),
  };
});

const Fixture = () => {
  const form = useForm<{ dragger?: File }>();
  return (
    <>
      <FileUploadField
        form={form}
        name="dragger"
        label="安装包"
        required
        acceptExtensions={[".tar.gz"]}
        onFileSelected={mocks.selected}
      />
      <button type="button" onClick={form.handleSubmit(mocks.submit)}>
        Submit
      </button>
      <button type="button" onClick={() => form.reset({ dragger: undefined })}>
        Reset
      </button>
    </>
  );
};

const mount = () =>
  render(
    <IntlProvider locale="zh-CN">
      <Fixture />
    </IntlProvider>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  mocks.supported.mockReturnValue(true);
  mocks.selected.mockReturnValue(Promise.resolve());
});
afterEach(cleanup);

describe("migration package file field", () => {
  it("stores the File in RHF and forwards the matching handle for persistence", async () => {
    const file = new File(["package"], "ZMigrate-5.3.0.tar.gz");
    const handle = { getFile: async () => file };
    mocks.pick.mockResolvedValue({ file, handle });
    mount();

    fireEvent.click(screen.getByRole("button", { name: "上传文件" }));
    await waitFor(() =>
      expect(mocks.selected).toHaveBeenCalledWith(file, handle),
    );
    expect(mocks.pick).toHaveBeenCalledWith([".tar.gz"]);
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() =>
      expect(mocks.submit.mock.calls[0]?.[0]?.dragger).toBe(file),
    );

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe("");
  });

  it("keeps the native file selection shape and clears it without a stale ref", async () => {
    mocks.supported.mockReturnValue(false);
    const { container } = mount();
    const input =
      container.querySelector<HTMLInputElement>('input[type="file"]')!;
    const file = new File(["package"], "ZMigrate-5.3.0.tar.gz");
    expect(input.accept).toBe(".tar.gz");

    fireEvent.change(input, { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() =>
      expect(mocks.submit.mock.calls[0]?.[0]?.dragger).toBe(file),
    );
    expect(mocks.selected).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "清除" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() =>
      expect(mocks.submit.mock.calls[1]?.[0]?.dragger).toBeUndefined(),
    );
  });

  it("preserves the previous File when handle selection is canceled", async () => {
    const file = new File(["package"], "ZMigrate-5.3.0.tar.gz");
    mocks.pick.mockResolvedValueOnce({
      file,
      handle: { getFile: async () => file },
    });
    mount();
    fireEvent.click(screen.getByRole("button", { name: "上传文件" }));
    await waitFor(() => expect(mocks.selected).toHaveBeenCalledTimes(1));

    mocks.pick.mockRejectedValueOnce(
      new DOMException("Canceled", "AbortError"),
    );
    fireEvent.click(screen.getByRole("button", { name: "上传文件" }));
    await waitFor(() => expect(mocks.pick).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() =>
      expect(mocks.submit.mock.calls[0]?.[0]?.dragger).toBe(file),
    );
    expect(mocks.selected).toHaveBeenCalledTimes(1);
  });
});
