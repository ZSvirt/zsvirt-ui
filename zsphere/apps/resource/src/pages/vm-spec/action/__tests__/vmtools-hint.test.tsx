import { act, cleanup, render, screen } from "@testing-library/react";
import type * as Antd from "antd";
import type { FormInstance } from "antd";
import React from "react";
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

import VmSpecForm from "../../../vm/create-vm-by-resource/vm-template/advance-card/config/general-config/vm-spec-form";
import Create from "../create";

const state = vi.hoisted(() => ({
  form: undefined as FormInstance | undefined,
}));

beforeAll(() => {
  vi.stubGlobal("matchMedia", (media: string) => ({
    matches: false,
    media,
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }));
});
afterAll(() => vi.unstubAllGlobals());

vi.mock("@zstack/design", () => ({
  Button: ({ children }: React.PropsWithChildren) => (
    <button type="button">{children}</button>
  ),
  Text: ({ children }: React.PropsWithChildren) => <span>{children}</span>,
  Tooltip: ({ children }: React.PropsWithChildren) => children,
}));
// Keep real field subscriptions; isolate unrelated selectors, API and config fields.
vi.mock("@zstack/zsphere-components", async () => {
  const {
    Form: AntForm,
    Input,
    Select,
  } = await vi.importActual<typeof Antd>("antd");
  const Item = ({
    description,
    ...props
  }: React.ComponentProps<typeof AntForm.Item> & {
    description?: React.ReactNode;
  }) => <AntForm.Item {...props} extra={description} />;
  const Form = Object.assign(
    (props: React.ComponentProps<typeof AntForm>) => <AntForm {...props} />,
    {
      Item,
      useWatch: AntForm.useWatch,
      useForm: () => {
        const [form] = AntForm.useForm(state.form);
        state.form = form;
        return [form];
      },
    },
  );
  const Card = ({ children }: React.PropsWithChildren) => (
    <section>{children}</section>
  );
  return {
    Form,
    Input,
    Select,
    ModalSelect: () => null,
    ZSVForm: { Card, NameAndDesc: () => null },
  };
});
vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogForm: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
}));
vi.mock("@zstack/zsphere-hooks", () => ({
  useAction: () => vi.fn(),
  useValidator: () => ({ isRequired: () => ({ required: true }) }),
  IIsRequiredType: { select: "select" },
}));
vi.mock("@zstack/zsphere-types", () => ({
  VmSpecPlatform: { Windows: "Windows", Linux: "Linux" },
  GuestToolsState: { Installed: "Installed" },
  Op: { eq: "eq" },
}));
vi.mock(
  "@zstack/virtualization-resource/src/pages/vm/create-vm-by-resource/vm-template/utils",
  () => ({
    VmSpecType: { none: "none", preset: "preset", manual: "manual" },
    isVmToolsOutdated: () => false,
    default: () => null,
  }),
);
vi.mock("../../components/config-info-form", () => ({ default: () => null }));
vi.mock("../../components/utils", () => ({
  getVmSpecPayload: () => ({}),
  isVmToolsOutdated: () => false,
}));
vi.mock(
  "../../../vm/create-vm-by-resource/vm-template/advance-card/config/general-config/vm-spec-modal",
  () => ({ default: () => null }),
);

import { Form } from "@zstack/zsphere-components";

function TemplateHarness() {
  const [form] = Form.useForm();
  return (
    <Form
      form={form}
      initialValues={{
        guest: "Windows",
        vmTemplate: [{ toolsState: "Installed" }],
      }}
    >
      <Form.Item name="guest" hidden>
        <input />
      </Form.Item>
      <Form.Item name="vmTemplate" hidden>
        <input />
      </Form.Item>
      <VmSpecForm />
    </Form>
  );
}

function mount(children: React.ReactNode) {
  return render(<IntlProvider locale="en">{children}</IntlProvider>);
}

const hint = () => screen.queryByText(/all VMTools components/);
afterEach(() => {
  cleanup();
  state.form = undefined;
});

describe("Windows specification VMTools requirements", () => {
  it("shows the create reminder only for Windows, including switching back", () => {
    mount(
      <Create
        visible
        setVisible={vi.fn()}
        view="main"
        selectedList={[]}
        position="toolbar"
      />,
    );
    expect(hint()).not.toBeNull();
    act(() => state.form!.setFieldsValue({ platform: "Linux" }));
    expect(hint()).toBeNull();
    act(() => state.form!.setFieldsValue({ platform: "Windows" }));
    expect(hint()).not.toBeNull();
  });

  it("updates the template reminder for both customization modes, never for Linux or none", () => {
    mount(<TemplateHarness />);
    expect(hint()).toBeNull();
    for (const mode of ["preset", "manual"]) {
      act(() => state.form!.setFieldsValue({ vmSpecType: mode }));
      expect(hint()).not.toBeNull();
      act(() => state.form!.setFieldsValue({ guest: "Linux" }));
      expect(hint()).toBeNull();
      act(() => state.form!.setFieldsValue({ guest: "Windows" }));
      expect(hint()).not.toBeNull();
      act(() => state.form!.setFieldsValue({ vmSpecType: "none" }));
      expect(hint()).toBeNull();
    }
  });
});
