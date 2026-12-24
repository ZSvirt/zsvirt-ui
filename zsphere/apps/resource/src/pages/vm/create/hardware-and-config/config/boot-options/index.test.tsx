import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
} from "@testing-library/react";
import { Form } from "@zstack/zsphere-components";
import { ImageBootMode, ImagePlatform } from "@zstack/zsphere-types";
import { IntlProvider } from "react-intl";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import BootOptions from ".";

vi.mock(
  "@zstack/virtualization-resource/src/pages/vm/components/boot-order",
  () => ({
    default: () => null,
  }),
);

beforeAll(() => {
  vi.stubGlobal("matchMedia", (media: string) => ({
    media,
    matches: false,
    addListener: () => {},
    removeListener: () => {},
  }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(cleanup);
afterAll(() => vi.unstubAllGlobals());

describe("new VM UEFI compatibility", () => {
  it.each(["Windows 7", "WindowsServer 2008"])(
    "requires CSM for %s on x86 and clears it on ARM",
    (os) => {
      const { result } = renderHook(() => Form.useForm());
      const [form] = result.current;
      const { container } = render(
        <IntlProvider locale="en">
          <Form
            form={form}
            initialValues={{ guest: ImagePlatform.Linux, os: "Linux" }}
          >
            <Form.Item name="guest" hidden>
              <input />
            </Form.Item>
            <Form.Item name="os" hidden>
              <input />
            </Form.Item>
            <Form.Item name="runPath" hidden>
              <input />
            </Form.Item>
            <BootOptions form={form} source={null} />
          </Form>
        </IntlProvider>,
      );

      act(() => form.setFieldsValue({ guest: ImagePlatform.Windows, os }));
      act(() => form.setFieldValue("bootMode", ImageBootMode.UEFI));

      const csm = container.querySelector<HTMLButtonElement>("#compatibility");
      expect(csm?.disabled).toBe(true);
      expect(csm?.getAttribute("aria-checked")).toBe("true");
      expect(form.getFieldValue("compatibility")).toBe(true);

      act(() =>
        form.setFieldValue("runPath", [
          { __typename: "Cluster", architecture: "aarch64" },
        ]),
      );
      expect(container.querySelector("#compatibility")).toBeNull();
      expect(form.getFieldValue("compatibility")).toBe(false);

      act(() =>
        form.setFieldValue("runPath", [
          { __typename: "HostVO", architecture: "x86_64" },
        ]),
      );
      const restoredCsm =
        container.querySelector<HTMLButtonElement>("#compatibility");
      expect(restoredCsm?.disabled).toBe(true);
      expect(restoredCsm?.getAttribute("aria-checked")).toBe("true");

      act(() => form.setFieldValue("os", "Windows"));
      expect(restoredCsm?.disabled).toBe(false);
      expect(restoredCsm?.getAttribute("aria-checked")).toBe("false");
      fireEvent.click(restoredCsm!);
      expect(form.getFieldValue("compatibility")).toBe(true);

      act(() =>
        form.setFieldValue("runPath", [
          { __typename: "HostVO", architecture: "aarch64" },
        ]),
      );
      expect(container.querySelector("#compatibility")).toBeNull();
      expect(form.getFieldValue("compatibility")).toBe(false);
    },
  );
});
