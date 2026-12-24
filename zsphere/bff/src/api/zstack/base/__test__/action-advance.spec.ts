import { ApolloError } from "apollo-server-errors";
import { throwError } from "rxjs";

import {
  ManagementWriteOutcomeUnknownError,
  ZsHttpService,
} from "@/common/trans/zs-http-service/zs-http-service.service";

import { AddIpRangeAction } from "../../AddIpRangeAction";
import { CreatePortGroupAction } from "../../CreatePortGroupAction";
import { WebhookCallbackService } from "../webhook-callback.service";

const rangeParams = {
  l3NetworkUuid: "network",
  name: "range",
  startIp: "192.0.2.10",
  endIp: "192.0.2.20",
  netmask: "255.255.255.0",
};
const portGroupParams = {
  vSwitchUuid: "switch",
  name: "port-group",
  vlan: 42,
  tenantRouterUuid: "tenant-router",
};
const info = { actionId: "action", apiId: "action-api" };
const trackedInfo = { ...info, trackWriteOutcome: true };
const auditSelector = {
  where: expect.objectContaining({ apiId: info.apiId, status: "Running" }),
  limit: 1,
};

function setup<T extends AddIpRangeAction | CreatePortGroupAction>(action: T) {
  const webhook = new WebhookCallbackService();
  const post = jest.fn();
  const update = jest.fn().mockResolvedValue([1]);
  class AuditRow {
    static update = update;
    constructor(record: object) {
      Object.assign(this, record);
    }
  }
  const create = jest.fn(async (record: object) => new AuditRow(record));
  Object.assign(action, {
    context: { req: { headers: { "x-session-id": "request-session" } } },
    webhookCallbackService: webhook,
    zsHttpService: { post },
    zsActionApi: { create, update },
    cacheService: { get: async () => undefined },
    logger: { debugJson: jest.fn() },
  });
  return { action, webhook, post, create, update };
}

afterEach(() => {
  new WebhookCallbackService().remove(info.apiId);
  jest.useRealTimers();
});

describe("ordinary write actions", () => {
  it("accepts an AddIpRange webhook that arrives before HTTP 202", async () => {
    const { action, webhook, post, update } = setup(new AddIpRangeAction());
    const data = { inventory: { uuid: "ip-range" } };
    post.mockImplementation(async () => {
      await Promise.resolve();
      webhook.success(info.apiId, data);
      return { status: 202, data: { apiTimeout: 100 } };
    });

    await expect(action.call(rangeParams, info)).resolves.toBe(data);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ status: "Success", resp: data }),
      { where: { apiId: info.apiId } },
    );
    expect(webhook.get(info.apiId)).toBeUndefined();
  });

  it("rejects an untracked CreatePortGroup HTTP 409 without updating the audit record", async () => {
    const { action, post, create, update } = setup(new CreatePortGroupAction());
    const response = { status: 409, data: { error: { code: "conflict" } } };
    post.mockResolvedValue(response);

    await expect(
      action.call(portGroupParams, {
        ...info,
        sessionId: "ignored-session",
        trackWriteOutcome: false,
      }),
    ).rejects.toBe(response);
    expect(post).toHaveBeenCalledWith(
      "/l3-networks/port-group",
      { params: portGroupParams, systemTags: undefined },
      expect.objectContaining({
        sessionId: "request-session",
        trackWriteOutcome: false,
      }),
    );
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ status: "Running" }),
    );
    expect(update).not.toHaveBeenCalled();
  });
});

describe("tracked CreatePortGroup write lifecycle", () => {
  const setupTracked = () => setup(new CreatePortGroupAction());

  it("records a definitive HTTP 409 despite an early success callback", async () => {
    const { action, webhook, post, create, update } = setupTracked();
    const response = {
      status: 409,
      data: { error: { code: "conflict" } },
      config: { headers: { Authorization: "fixture-only" } },
    };
    post.mockImplementation(async () => {
      await Promise.resolve();
      webhook.success(info.apiId, { inventory: { uuid: "port-group" } });
      return response;
    });
    await expect(action.call(portGroupParams, trackedInfo)).rejects.toMatchObject({
      message: '{"code":"conflict"}',
      extensions: { status: 409 },
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ status: "Running" }),
    );
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "Failed",
        resp: { status: 409, error: { code: "conflict" } },
      }),
      auditSelector,
    );
    expect(webhook.get(info.apiId)).toBeUndefined();
  });

  it("records a rejected request without storing its transport configuration", async () => {
    const { action, webhook, post, update } = setupTracked();
    const failure = Object.assign(new Error("request failed"), {
      response: { status: 409 },
      config: { headers: { Authorization: "fixture-only" } },
    });
    post.mockRejectedValue(failure);

    const rejection = action.call(portGroupParams, trackedInfo);
    await expect(rejection).rejects.toMatchObject({ extensions: { status: 409 } });
    await expect(rejection).rejects.not.toHaveProperty("config");
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ status: "Failed", resp: { status: 409 } }),
      auditSelector,
    );
    expect(webhook.get(info.apiId)).toBeUndefined();
  });

  it("records a 409 that ZsHttpService rejects as an ApolloError", async () => {
    const { action, webhook, update } = setupTracked();
    const transport = new ZsHttpService();
    Object.assign(transport, {
      configService: { get: () => undefined },
      httpService: {
        post: () =>
          throwError(() => ({
            response: {
              status: 409,
              data: { error: { code: "conflict" } },
            },
          })),
      },
      logger: { debugJson: jest.fn(), errorJson: jest.fn() },
    });
    action.zsHttpService = transport;

    const rejection = action.call(portGroupParams, trackedInfo);
    await expect(rejection).rejects.toBeInstanceOf(ApolloError);
    await expect(rejection).rejects.toHaveProperty(
      "message",
      '{"code":"conflict"}',
    );
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "Failed",
        resp: { status: 409, error: { code: "conflict" } },
      }),
      auditSelector,
    );
    expect(webhook.get(info.apiId)).toBeUndefined();
  });

  it("does not write an audit record when recording is disabled", async () => {
    const { action, webhook, post, create, update } = setupTracked();
    const response = { status: 409, data: {} };
    post.mockResolvedValue(response);

    await expect(action.call(portGroupParams, trackedInfo, false)).rejects.toMatchObject({
      extensions: { status: 409 },
    });
    expect(create).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(webhook.get(info.apiId)).toBeUndefined();
  });

  it.each([200, 202])(
    "preserves successful HTTP %i actions",
    async (status) => {
      const { action, webhook, post, update } = setupTracked();
      const data = { inventory: { uuid: "port-group" } };
      post.mockImplementation(async () => {
        await Promise.resolve();
        if (status === 202) {
          webhook.success(info.apiId, data);
        }
        return { status, data: status === 200 ? data : { apiTimeout: 100 } };
      });

      await expect(action.call(portGroupParams, trackedInfo)).resolves.toBe(
        data,
      );
      expect(post).toHaveBeenCalledWith(
        "/l3-networks/port-group",
        { params: portGroupParams, systemTags: undefined },
        expect.objectContaining({
          apiId: info.apiId,
          sessionId: "request-session",
          trackWriteOutcome: true,
        }),
      );
      expect(update).toHaveBeenCalledTimes(1);
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({ status: "Success", resp: data }),
        auditSelector,
      );
      expect(webhook.get(info.apiId)).toBeUndefined();
    },
  );

  it("keeps a webhook failure that arrives before the HTTP 202 response", async () => {
    const { action, webhook, post, update } = setupTracked();
    const failure = { error: { code: "conflict" } };
    post.mockImplementation(async () => {
      await Promise.resolve();
      webhook.fail(info.apiId, failure);
      return { status: 202, data: {} };
    });

    await expect(action.call(portGroupParams, trackedInfo)).rejects.toEqual({
      name: "apiError",
      error: { code: "conflict" },
    });
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "Failed",
        resp: { ...failure, name: "apiError" },
      }),
      auditSelector,
    );
    expect(webhook.get(info.apiId)).toBeUndefined();
  });

  it("retains a confirmed success when the tracked HTTP response is lost", async () => {
    const { action, webhook, post, update } = setupTracked();
    const data = { inventory: { uuid: "port-group" } };
    post.mockImplementation(async () => {
      await Promise.resolve();
      webhook.success(info.apiId, data);
      throw new ManagementWriteOutcomeUnknownError();
    });

    await expect(action.call(portGroupParams, trackedInfo)).resolves.toBe(data);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ status: "Success", resp: data }),
      auditSelector,
    );
    expect(webhook.get(info.apiId)).toBeUndefined();
  });

  it("retains a confirmed rejection when the tracked HTTP response is lost", async () => {
    const { action, webhook, post, update } = setupTracked();
    const failure = { error: { code: "conflict" } };
    post.mockImplementation(async () => {
      await Promise.resolve();
      webhook.fail(info.apiId, failure);
      throw new ManagementWriteOutcomeUnknownError();
    });

    await expect(action.call(portGroupParams, trackedInfo)).rejects.toEqual({
      name: "apiError",
      error: { code: "conflict" },
    });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "Failed",
        resp: { ...failure, name: "apiError" },
      }),
      auditSelector,
    );
    expect(webhook.get(info.apiId)).toBeUndefined();
  });

  it("keeps the apiTimeOut response fields and removes the timed-out callback", async () => {
    jest.useFakeTimers();
    const { action, webhook, post, update } = setupTracked();
    const data = {
      apiTimeout: 10,
      location: "/api-jobs/port-group",
      authorization: "fixture-only",
    };
    post.mockResolvedValue({ status: 202, data });
    const result = action.call(portGroupParams, trackedInfo);
    const timeout = { apiTimeout: 10, location: "/api-jobs/port-group", name: "apiTimeOut" };
    const rejection = expect(result).rejects.toEqual(timeout);
    await jest.advanceTimersByTimeAsync(10);
    await rejection;

    expect(data).not.toHaveProperty("name");
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ status: "Failed", resp: timeout }),
      auditSelector,
    );
    expect(webhook.get(info.apiId)).toBeUndefined();
  });
});
