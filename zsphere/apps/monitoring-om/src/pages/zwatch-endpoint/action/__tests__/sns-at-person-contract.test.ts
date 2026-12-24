import { createMockIntl } from "@zstack/form/testing";
import { EndPointType } from "@zstack/zsphere-types";
import { describe, expect, it } from "vitest";

import {
  createAddSmsReceiverSchema,
  createModifySmsAddressSchema,
} from "../../../zwatch-endpoint-sms-address/action/schema";
import {
  createAddDingTalkAtPersonSchema,
  createAddFeiShuAtPersonSchema,
  createAddWeComAtPersonSchema,
  createModifyDingTalkPhoneNumbersSchema,
  createUpdateAtPersonSchema,
  createUpdateSNSObjectSchema,
} from "../../sns-at-person-schema";

const intl = createMockIntl();
describe("SNS object branch isolation", () => {
  for (const [type, key] of [
    [EndPointType.DingTalk, "updateDingTalk"],
    [EndPointType.FeiShu, "updateFeiShu"],
    [EndPointType.WeCom, "updateWeCom"],
  ] as const) {
    const row =
      type === EndPointType.DingTalk
        ? { areaCode: "86", phoneNumber: "", remark: "" }
        : { userId: "", remark: "" };
    it.each(["none", "atAll"])(
      `${type} ignores hidden invalid members in %s and preserves them for switching back`,
      (object) => {
        const schema = createUpdateSNSObjectSchema(intl, type);
        const hidden = { [key]: { object, atPersonList: [row] } };
        expect(schema.parse(hidden)).toEqual(hidden);
        const visible = schema.safeParse({
          [key]: { object: "atPerson", atPersonList: [row] },
        });
        expect(visible.success).toBe(false);
        expect(visible.error?.issues[0].path).toContain("atPersonList");
      },
    );
    it(`${type} ignores stale nonselected platform members`, () => {
      const values = {
        updateDingTalk: {
          object: "atPerson",
          atPersonList: [{ areaCode: "", phoneNumber: "", remark: "" }],
        },
        updateFeiShu: {
          object: "atPerson",
          atPersonList: [{ userId: "", remark: "" }],
        },
        updateWeCom: {
          object: "atPerson",
          atPersonList: [{ userId: "", remark: "" }],
        },
        [key]: { object: "none", atPersonList: [] },
      };
      expect(
        createUpdateSNSObjectSchema(intl, type).safeParse(values).success,
      ).toBe(true);
    });
  }
});
describe("active shared-schema consumers retain validation", () => {
  it.each([
    ["addFeiShu", createAddFeiShuAtPersonSchema],
    ["addWeCom", createAddWeComAtPersonSchema],
  ] as const)("%s retains user and remark limits", (key, create) => {
    const schema = create(intl);
    expect(schema.safeParse({ [key]: { atPersonList: [] } }).success).toBe(
      false,
    );
    expect(
      schema.safeParse({
        [key]: { atPersonList: [{ userId: "", remark: "" }] },
      }).success,
    ).toBe(false);
    expect(
      schema.safeParse({
        [key]: {
          atPersonList: [{ userId: "a".repeat(64), remark: "a".repeat(64) }],
        },
      }).success,
    ).toBe(true);
    expect(
      schema.safeParse({
        [key]: { atPersonList: [{ userId: "a".repeat(65), remark: "" }] },
      }).success,
    ).toBe(false);
  });
  it("user edit retains required user ID and 64-character remark", () => {
    const schema = createUpdateAtPersonSchema(intl);
    expect(schema.safeParse({ atPersonUserId: "", remark: "" }).success).toBe(
      false,
    );
    expect(
      schema.safeParse({
        atPersonUserId: "verification",
        remark: "a".repeat(65),
      }).success,
    ).toBe(false);
    expect(
      schema.safeParse({
        atPersonUserId: "verification",
        remark: "a".repeat(64),
      }).success,
    ).toBe(true);
  });
  it("DingTalk member/phone and SMS receiver/address keep required, format and duplicate rules", () => {
    const valid = { areaCode: "86", phoneNumber: "13800138000", remark: "" };
    for (const [schema, key] of [
      [createAddDingTalkAtPersonSchema(intl), "addDingTalk"],
      [createAddSmsReceiverSchema(intl), "addAliyunSms"],
    ] as const) {
      expect(schema.safeParse({ [key]: { atPersonList: [] } }).success).toBe(
        false,
      );
      expect(
        schema.safeParse({ [key]: { atPersonList: [valid] } }).success,
      ).toBe(true);
      expect(
        schema.safeParse({
          [key]: { atPersonList: [{ ...valid, areaCode: "086" }] },
        }).success,
      ).toBe(false);
      expect(
        schema.safeParse({
          [key]: { atPersonList: [{ ...valid, phoneNumber: "abc" }] },
        }).success,
      ).toBe(false);
    }
    expect(
      createModifyDingTalkPhoneNumbersSchema(intl).safeParse({
        addDingTalk: { atPersonPhoneNumbers: [valid, valid] },
      }).success,
    ).toBe(false);
    const edit = createModifySmsAddressSchema(intl);
    expect(edit.safeParse({ areaCodePhoneNumber: valid }).success).toBe(true);
    expect(
      edit.safeParse({ areaCodePhoneNumber: { ...valid, phoneNumber: "" } })
        .success,
    ).toBe(false);
  });
});
