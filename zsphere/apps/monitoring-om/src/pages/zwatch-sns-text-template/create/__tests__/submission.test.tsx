import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { SNSTextTemplate } from "@zstack/zsphere-types/graphql";
import React from "react";
import { Controller, type UseFormReturn } from "react-hook-form";
import { IntlProvider } from "react-intl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { Platform, ZwatchSNSTextTemplateAlarmType } from "../../constant";
import type { SnsTextTemplateFormValues } from "../schema";

const state = vi.hoisted(() => ({
  action: vi.fn(),
  errors: [] as unknown[],
  writeDescription: true,
}));
vi.mock("../../../../gql/zwatch-sns-text-template.gql", () => ({
  createAliyunSmsSNSTextTemplate: "create-sms",
  createSNSTextTemplate: "create-template",
  updateAliyunSmsSNSTextTemplate: "update-sms",
  updateSNSTextTemplate: "update-template",
}));
vi.mock("@zstack/zsphere-hooks", () => ({ useAction: () => state.action }));
vi.mock("@zstack/design", async () => ({
  Form: (await import("react-hook-form")).FormProvider,
}));
vi.mock("@zstack/zsphere-design-biz", () => ({
  DialogForm: ({
    children,
    form,
    onOk,
  }: React.PropsWithChildren<{
    form: { validateFields: () => Promise<unknown> };
    onOk: (values: unknown) => Promise<void>;
  }>) => (
    <div>
      {children}
      <button
        type="button"
        onClick={async () => {
          try {
            await onOk(await form.validateFields());
          } catch (error) {
            state.errors.push(error);
          }
        }}
      >
        Submit
      </button>
    </div>
  ),
}));
vi.mock("../basic-config", () => ({
  default: ({ form }: { form: UseFormReturn<SnsTextTemplateFormValues> }) => (
    <>
      <input
        aria-label="name"
        {...form.register("zwatchSNSTextTemplate.common.name")}
      />
      <span data-testid="name-error">
        {form.formState.errors.zwatchSNSTextTemplate?.common?.name?.message}
      </span>
      <Controller
        control={form.control}
        name="zwatchSNSTextTemplate.common.description"
        render={({ field }) => (
          <input
            aria-label="description"
            {...field}
            value={field.value ?? ""}
          />
        )}
      />
      <button
        type="button"
        onClick={() => {
          form.setValue(
            "zwatchSNSTextTemplate.common.name",
            "verification-template",
          );
          form.setValue("zwatchSNSTextTemplate.email", {
            subject: "subject",
            template: "template",
            recoverySubject: "recovery",
            recoveryTemplate: "recovery",
          });
        }}
      >
        Email
      </button>
      <button
        type="button"
        onClick={() =>
          form.setValue(
            "zwatchSNSTextTemplate.common.type",
            ZwatchSNSTextTemplateAlarmType.Event,
          )
        }
      >
        Event
      </button>
      <button
        type="button"
        onClick={() => {
          form.setValue(
            "zwatchSNSTextTemplate.common.applicationPlatformType",
            Platform.AliyunSms,
          );
          form.setValue(
            "zwatchSNSTextTemplate.common.name",
            "verification-template",
          );
          if (state.writeDescription) {
            form.setValue(
              "zwatchSNSTextTemplate.common.description",
              "verification-description",
            );
          }
          form.setValue("zwatchSNSTextTemplate.aliyunSms", {
            sign: "verification-sign",
            template: "verification-alarm",
            alarmTemplateCode: "verification-alarm-code",
            eventTemplate: "verification-event",
            eventTemplateCode: "verification-event-code",
          });
        }}
      >
        SMS
      </button>
    </>
  ),
}));
import Action from "../index";

beforeEach(() => {
  vi.clearAllMocks();
  state.errors = [];
  state.writeDescription = true;
});
afterEach(cleanup);

for (const platform of Object.values(Platform)) {
  it.each(["untouched", "blur", "clear", "reopen"])(
    `${platform} edit preserves nullable description after %s`,
    async (descriptionState) => {
      const item = {
        uuid: "nullable-description-fixture",
        name: "verification-template",
        description: null,
        applicationPlatformType: platform,
        type: ZwatchSNSTextTemplateAlarmType.Event,
        defaultTemplate: false,
        subject: "event",
        template: JSON.stringify({ sections: [{ text: "event" }] }),
        recoverySubject: null,
        recoveryTemplate: null,
        sign: "verification-sign",
        alarmTemplateCode: "verification-alarm-code",
        eventTemplate: "verification-event",
        eventTemplateCode: "verification-event-code",
      } as SNSTextTemplate;
      const view = (visible: boolean) => (
        <IntlProvider locale="zh-CN" defaultLocale="zh-CN">
          <Action
            visible={visible}
            modalType="edit"
            setVisible={vi.fn()}
            selectedList={[item]}
          />
        </IntlProvider>
      );
      const { rerender } = render(view(true));
      if (descriptionState === "blur") {
        fireEvent.focus(screen.getByLabelText("description"));
        fireEvent.blur(screen.getByLabelText("description"));
      }
      if (descriptionState === "clear" || descriptionState === "reopen") {
        fireEvent.change(screen.getByLabelText("description"), {
          target: { value: "edited-description" },
        });
        fireEvent.change(screen.getByLabelText("description"), {
          target: { value: "" },
        });
      }
      if (descriptionState === "reopen") {
        rerender(view(false));
        rerender(view(true));
      }
      fireEvent.click(screen.getByText("Submit"));
      await waitFor(() => expect(state.action).toHaveBeenCalledTimes(1));
      expect(state.errors).toEqual([]);
      const request = state.action.mock.calls[0][0];
      expect(request.mutation).toBe(
        platform === Platform.AliyunSms ? "update-sms" : "update-template",
      );
      const payload = JSON.parse(JSON.stringify(request.payload));
      expect(payload).toHaveProperty(
        "description",
        descriptionState === "clear" ? "" : null,
      );
      expect(payload.uuid).toBe(item.uuid);
      expect(payload).not.toHaveProperty("type");
      expect(payload).not.toHaveProperty("applicationPlatformType");
    },
  );
}

for (const platform of ["Email", "SMS"]) {
  it.each(["untouched", "blur", "clear", "reopen"])(
    `${platform} preserves description state %s`,
    async (descriptionState) => {
      state.writeDescription = false;
      const view = (visible: boolean) => (
        <IntlProvider locale="zh-CN" defaultLocale="zh-CN">
          <Action visible={visible} setVisible={vi.fn()} selectedList={[]} />
        </IntlProvider>
      );
      const { rerender } = render(view(true));
      fireEvent.click(screen.getByText(platform));
      if (descriptionState === "blur") {
        fireEvent.focus(screen.getByLabelText("description"));
        fireEvent.blur(screen.getByLabelText("description"));
      }
      if (descriptionState === "clear" || descriptionState === "reopen") {
        fireEvent.change(screen.getByLabelText("description"), {
          target: { value: "verification-description" },
        });
        fireEvent.change(screen.getByLabelText("description"), {
          target: { value: "" },
        });
      }
      if (descriptionState === "reopen") {
        rerender(view(false));
        rerender(view(true));
        fireEvent.click(screen.getByText(platform));
      }
      fireEvent.click(screen.getByText("Submit"));
      await waitFor(() => expect(state.action).toHaveBeenCalledTimes(1));
      const payload = state.action.mock.calls[0][0].payload;
      expect(payload.description).toBe(
        descriptionState === "clear" ? "" : undefined,
      );
      expect(
        Object.hasOwn(JSON.parse(JSON.stringify(payload)), "description"),
      ).toBe(descriptionState === "clear");
      expect(state.errors).toEqual([]);
    },
  );
}

it.each([false, true])(
  "SMS edit retains existing description or explicit clear=%s",
  async (clear) => {
    const item = {
      uuid: "verification-uuid",
      name: "verification-template",
      description: "verification-description",
      applicationPlatformType: Platform.AliyunSms,
      defaultTemplate: true,
      sign: "verification-sign",
      template: "verification-alarm",
      alarmTemplateCode: "verification-alarm-code",
      eventTemplate: "verification-event",
      eventTemplateCode: "verification-event-code",
    } as SNSTextTemplate;
    render(
      <IntlProvider locale="zh-CN" defaultLocale="zh-CN">
        <Action
          visible
          modalType="edit"
          setVisible={vi.fn()}
          selectedList={[item]}
        />
      </IntlProvider>,
    );
    if (clear) {
      fireEvent.change(screen.getByLabelText("description"), {
        target: { value: "" },
      });
    }
    fireEvent.click(screen.getByText("Submit"));
    await waitFor(() => expect(state.action).toHaveBeenCalledTimes(1));
    expect(state.action.mock.calls[0][0].payload).toEqual({
      ...Object.fromEntries(
        Object.entries(item).filter(
          ([key]) => key !== "applicationPlatformType",
        ),
      ),
      description: clear ? "" : item.description,
    });
  },
);
it.each([false, true])(
  "SMS create projects only contract fields after event=%s",
  async (event) => {
    render(
      <IntlProvider locale="zh-CN" defaultLocale="zh-CN">
        <Action visible setVisible={vi.fn()} selectedList={[]} />
      </IntlProvider>,
    );
    if (event) {
      fireEvent.click(screen.getByText("Event"));
    }
    fireEvent.click(screen.getByText("SMS"));
    fireEvent.click(screen.getByText("Submit"));
    await waitFor(() => expect(state.action).toHaveBeenCalledTimes(1));
    expect(state.errors).toEqual([]);
    expect(state.action.mock.calls[0][0].payload).toEqual({
      name: "verification-template",
      description: "verification-description",
      applicationPlatformType: Platform.AliyunSms,
      defaultTemplate: false,
      sign: "verification-sign",
      template: "verification-alarm",
      alarmTemplateCode: "verification-alarm-code",
      eventTemplate: "verification-event",
      eventTemplateCode: "verification-event-code",
    });
  },
);
it("initial name blur does not insert validation before a radio click; input changes still validate", async () => {
  render(
    <IntlProvider locale="zh-CN" defaultLocale="zh-CN">
      <Action visible setVisible={vi.fn()} selectedList={[]} />
    </IntlProvider>,
  );
  fireEvent.focus(screen.getByLabelText("name"));
  fireEvent.blur(screen.getByLabelText("name"));
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(screen.getByTestId("name-error").textContent).toBe("");
  fireEvent.change(screen.getByLabelText("name"), { target: { value: "/" } });
  await waitFor(() =>
    expect(screen.getByTestId("name-error").textContent).not.toBe(""),
  );
});
it("SMS edit keeps its input projection and selected uuid", async () => {
  const item = {
    uuid: "verification-uuid",
    name: "verification-template",
    description: "verification-description",
    applicationPlatformType: Platform.AliyunSms,
    defaultTemplate: true,
    sign: "verification-sign",
    template: "verification-alarm",
    alarmTemplateCode: "verification-alarm-code",
    eventTemplate: "verification-event",
    eventTemplateCode: "verification-event-code",
  } as SNSTextTemplate;
  render(
    <IntlProvider locale="zh-CN" defaultLocale="zh-CN">
      <Action
        visible
        modalType="edit"
        setVisible={vi.fn()}
        selectedList={[item]}
      />
    </IntlProvider>,
  );
  fireEvent.click(screen.getByText("Submit"));
  await waitFor(() => expect(state.action).toHaveBeenCalledTimes(1));
  expect(state.action.mock.calls[0][0].payload).toEqual(
    Object.fromEntries(
      Object.entries(item).filter(([key]) => key !== "applicationPlatformType"),
    ),
  );
  expect(state.errors).toEqual([]);
});

it.each(
  Object.values(Platform).filter((platform) => platform !== Platform.AliyunSms),
)(
  "%s edit omits immutable platform and alarm type from the update contract",
  async (platform) => {
    const item = {
      uuid: "real-contract-fixture",
      name: "verification-template",
      description: "verification-description",
      applicationPlatformType: platform,
      type: ZwatchSNSTextTemplateAlarmType.Alarm,
      defaultTemplate: false,
      subject: "subject",
      template: JSON.stringify({ sections: [{ text: "template" }] }),
      recoverySubject: "recovery",
      recoveryTemplate: JSON.stringify({ sections: [{ text: "recovery" }] }),
    } as SNSTextTemplate;
    render(
      <IntlProvider locale="zh-CN" defaultLocale="zh-CN">
        <Action
          visible
          modalType="edit"
          setVisible={vi.fn()}
          selectedList={[item]}
        />
      </IntlProvider>,
    );
    fireEvent.click(screen.getByText("Submit"));
    await waitFor(() => expect(state.action).toHaveBeenCalledTimes(1));
    const payload = state.action.mock.calls[0][0].payload;
    expect(payload.uuid).toBe(item.uuid);
    expect(payload).not.toHaveProperty("type");
    expect(payload).not.toHaveProperty("applicationPlatformType");
  },
);

it("submits an existing event whose hidden recovery fields are null", async () => {
  const item = {
    uuid: "nullable-event-fixture",
    name: "verification-event",
    description: "",
    applicationPlatformType: Platform.Email,
    type: ZwatchSNSTextTemplateAlarmType.Event,
    defaultTemplate: false,
    subject: "event",
    template: "event",
    recoverySubject: null,
    recoveryTemplate: null,
  } as unknown as SNSTextTemplate;
  render(
    <IntlProvider locale="zh-CN" defaultLocale="zh-CN">
      <Action
        visible
        modalType="edit"
        setVisible={vi.fn()}
        selectedList={[item]}
      />
    </IntlProvider>,
  );
  fireEvent.click(screen.getByText("Submit"));
  await waitFor(() => expect(state.action).toHaveBeenCalledTimes(1));
  expect(state.errors).toEqual([]);
  expect(state.action.mock.calls[0][0].payload).toEqual({
    uuid: item.uuid,
    name: item.name,
    description: "",
    defaultTemplate: false,
    subject: "event",
    template: "event",
  });
});
