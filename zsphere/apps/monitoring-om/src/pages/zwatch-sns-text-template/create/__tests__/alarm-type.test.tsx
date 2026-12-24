import { cleanup, render, screen } from "@testing-library/react";
import { Form } from "@zstack/design";
import React from "react";
import { useForm } from "react-hook-form";
import { IntlProvider } from "react-intl";
import { afterEach, expect, it, vi } from "vitest";

import { Platform, ZwatchSNSTextTemplateAlarmType } from "../../constant";
import type { SnsTextTemplateFormValues } from "../schema";

vi.mock("@zstack/zsphere-platform-store", () => ({
  usePlatformStore: () => ({ license: null }),
}));
vi.mock("../../hook", () => ({ useGetPlatformList: () => [] }));
vi.mock("../platform-content", () => ({
  EmailContent: () => null,
  DingTalkContent: () => null,
  MicrosoftTeamsContent: () => null,
  AliyunSmsContent: () => null,
  HttpContent: () => null,
  WeComContent: () => null,
  FeiShuContent: () => null,
}));

import BasicConfig from "../basic-config";

afterEach(cleanup);

const platforms = Object.values(Platform).filter(
  (value) => value !== Platform.AliyunSms,
);
for (const platform of platforms) {
  it.each([
    [ZwatchSNSTextTemplateAlarmType.Alarm, "alarm-kind-resource"],
    [ZwatchSNSTextTemplateAlarmType.Event, "alarm-kind-event"],
  ] as const)(
    `${platform} edit displays the readonly alarm type %s`,
    (type, label) => {
      const init = {
        zwatchSNSTextTemplate: {
          common: {
            name: "fixture",
            description: "",
            applicationPlatformType: platform,
            type,
            defaultTemplate: false,
          },
        },
      } as SnsTextTemplateFormValues;
      function Fixture() {
        const form = useForm<SnsTextTemplateFormValues>({
          defaultValues: init,
        });
        return (
          <IntlProvider locale="en" messages={{ resourceAlert: "alarm-kind-resource", eventAlert: "alarm-kind-event" }}>
            <Form {...form}>
              <BasicConfig form={form} init={init} />
            </Form>
          </IntlProvider>
        );
      }
      render(<Fixture />);
      expect(screen.getByText(label).textContent).toBe(label);
      expect(screen.queryByRole("radiogroup")).toBeNull();
    },
  );
}
