import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { ImageMediaType } from "@zstack/zsphere-types";
import type { ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";

import type { ImageModifyConfigValues } from "../schema";

interface DialogProps {
  children: ReactNode;
  form: {
    getFieldsValue: () => ImageModifyConfigValues;
    validateFields: () => Promise<ImageModifyConfigValues>;
  };
  onOk: (values: ImageModifyConfigValues) => void;
}

const mocks = vi.hoisted(() => ({
  doAction: vi.fn(),
  dialog: undefined as DialogProps | undefined,
}));

vi.mock("@zstack/zsphere-hooks", () => ({ useAction: () => mocks.doAction }));
vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogForm: (props: DialogProps) => {
    mocks.dialog = props;
    return props.children;
  },
}));
vi.mock("@zstack/zsphere-utils", () => ({
  isIP: () => false,
  formatResourceName: () => "origin-image",
}));

import ModifyConfigModal from "../modify-config";

const scrollDescriptor = Object.getOwnPropertyDescriptor(
  Element.prototype,
  "scrollIntoView",
);
beforeAll(() => {
  Object.defineProperty(Element.prototype, "scrollIntoView", {
    configurable: true,
    value: vi.fn(),
  });
});
afterAll(() => {
  if (scrollDescriptor) {
    Object.defineProperty(
      Element.prototype,
      "scrollIntoView",
      scrollDescriptor,
    );
  } else {
    Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  }
});

afterEach(() => {
  cleanup();
  mocks.dialog = undefined;
  vi.clearAllMocks();
});

function renderImage(
  format: ImageModifyConfigValues["format"],
  mediaType = ImageMediaType.RootVolumeTemplate,
) {
  render(
    <IntlProvider locale="zh-CN" defaultLocale="zh-CN" messages={{}}>
      <ModifyConfigModal
        visible
        setVisible={vi.fn()}
        selectedList={[
          {
            uuid: "image-1",
            name: "origin-image",
            description: "original description",
            format,
            mediaType,
          },
        ]}
      />
    </IntlProvider>,
  );
  const dialog = mocks.dialog;
  if (!dialog) {
    throw new Error("Image modify-config dialog was not rendered");
  }
  return dialog;
}

function openFormats() {
  fireEvent.keyDown(screen.getByTestId("field-select-format"), {
    key: "ArrowDown",
  });
}

const mediaCases = [
  {
    mediaType: ImageMediaType.RootVolumeTemplate,
    selectableFormats: ["qcow2", "iso", "raw"],
  },
  {
    mediaType: ImageMediaType.DataVolumeTemplate,
    selectableFormats: ["qcow2", "raw"],
  },
];

it("displays and preserves vmdk through a description-only edit", async () => {
  const dialog = renderImage("vmdk");

  expect(dialog.form.getFieldsValue().format).toBe("vmdk");
  expect(screen.getByTestId("field-select-format").textContent).toBe("vmdk");

  fireEvent.change(screen.getByDisplayValue("original description"), {
    target: { value: "updated description" },
  });

  await act(async () => {
    const values = await dialog.form.validateFields();
    expect(values).toEqual({
      name: "origin-image",
      description: "updated description",
      format: "vmdk",
    });
    dialog.onOk(values);
  });

  expect(mocks.doAction).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      payload: {
        baseUpdate: {
          uuid: "image-1",
          name: "origin-image",
          description: "updated description",
          format: "vmdk",
        },
      },
    }),
  );
});

it.each(mediaCases)(
  "keeps vmdk display-only and original choices for $mediaType",
  async ({ mediaType, selectableFormats }) => {
    const dialog = renderImage("vmdk", mediaType);
    openFormats();
    const options = await screen.findAllByRole("option");

    expect(
      options
        .filter((option) => option.getAttribute("aria-disabled") !== "true")
        .map((option) => option.textContent),
    ).toEqual(selectableFormats);
    expect(
      screen
        .getByRole("option", { name: "vmdk" })
        .getAttribute("aria-disabled"),
    ).toBe("true");

    fireEvent.click(screen.getByRole("option", { name: "raw" }));
    expect(dialog.form.getFieldsValue().format).toBe("raw");
    openFormats();
    fireEvent.click(await screen.findByRole("option", { name: "vmdk" }));
    expect(dialog.form.getFieldsValue().format).toBe("raw");
    expect(screen.getByTestId("field-select-format").textContent).toBe("raw");
  },
);

it.each(
  mediaCases.flatMap(({ mediaType, selectableFormats }) =>
    selectableFormats.map((format) => ({
      mediaType,
      selectableFormats,
      format: format as ImageModifyConfigValues["format"],
    })),
  ),
)(
  "does not offer vmdk for an existing $format $mediaType",
  async ({ format, mediaType, selectableFormats }) => {
    renderImage(format, mediaType);
    expect(screen.getByTestId("field-select-format").textContent).toBe(format);
    openFormats();
    const options = await screen.findAllByRole("option");

    expect(options.map((option) => option.textContent)).toEqual(
      selectableFormats,
    );
    expect(
      options.every(
        (option) => option.getAttribute("aria-disabled") !== "true",
      ),
    ).toBe(true);
  },
);
