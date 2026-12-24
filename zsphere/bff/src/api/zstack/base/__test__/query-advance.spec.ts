import { setImmediate } from "node:timers/promises";

import { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { of, throwError } from "rxjs";

import { ZsHttpService } from "@/common/trans/zs-http-service/zs-http-service.service";

import { QueryL2NetworkAction } from "../../QueryL2NetworkAction";
import { QueryL2VirtualSwitchNetworkAction } from "../../QueryL2VirtualSwitchNetworkAction";
import { QueryPortGroupAction } from "../../QueryPortGroupAction";
import type { GetActionInfo } from "../types";
import { WebhookCallbackService } from "../webhook-callback.service";

const webhook = new WebhookCallbackService();

function setup(get: jest.Mock) {
  return Object.assign(new QueryPortGroupAction(), {
    webhookCallbackService: webhook,
    zsHttpService: { get },
  });
}

it("releases an ordinary 200 callback before recording success", async () => {
  const apiId = "ordinary-query-200";
  const data = { inventories: [{ uuid: "port-group" }] };
  const recordSuccess = jest.fn(async () => {
    expect(webhook.get(apiId)).toBeUndefined();
  });
  const query = Object.assign(
    setup(jest.fn().mockResolvedValue({ status: 200, data })),
    { recordStart: jest.fn(), recordSuccess },
  );

  await expect(query.call({}, { apiId })).resolves.toEqual(data);
  expect(recordSuccess).toHaveBeenCalledTimes(1);
});

it("returns the webhook response for an ordinary 202 query", async () => {
  const apiId = "ordinary-query-202";
  const data = { inventories: [{ uuid: "port-group" }] };
  const query = setup(jest.fn().mockResolvedValue({ status: 202, data: {} }));

  const result = query.call({}, { apiId }, false);
  await setImmediate();
  webhook.success(apiId, data);

  await expect(result).resolves.toEqual(data);
});

it.each([
  ["port-group", QueryPortGroupAction],
  ["L2 network", QueryL2NetworkAction],
  ["virtual switch", QueryL2VirtualSwitchNetworkAction],
] as const)(
  "rejects strict %s permission denials and releases their callbacks",
  async (name, QueryAction) => {
    const denied = { code: "SYS.1006" };
    const transport = Object.assign(new ZsHttpService(), {
      configService: { get: () => undefined },
      httpService: {
        get: (_url: string, config: InternalAxiosRequestConfig) =>
          throwError(
            () =>
              new AxiosError(
                "permission denied",
                undefined,
                config,
                undefined,
                {
                  status: 403,
                  statusText: "Forbidden",
                  headers: {},
                  data: { error: denied },
                  config,
                },
              ),
          ),
      },
      logger: { debugJson: jest.fn(), errorJson: jest.fn() },
    });
    const query = Object.assign(new QueryAction(), {
      webhookCallbackService: webhook,
      zsHttpService: transport,
    });
    const ordinaryApiId = `${name}-ordinary-denied`;
    const strictApiIds = [`${name}-denied-one`, `${name}-denied-two`];

    try {
      await expect(
        query.call({}, { apiId: ordinaryApiId }, false),
      ).resolves.toEqual({
        inventories: [],
      });
      for (const apiId of strictApiIds) {
        await expect(
          query.call({}, { apiId, throwOnPermissionDenied: true }, false),
        ).rejects.toHaveProperty("message", '{"code":"SYS.1006"}');
      }
      expect(strictApiIds.filter((apiId) => webhook.get(apiId))).toEqual([]);
    } finally {
      [ordinaryApiId, ...strictApiIds].forEach((apiId) =>
        webhook.remove(apiId),
      );
    }
  },
);

it.each([
  ["permission-strict", { throwOnPermissionDenied: true }],
  ["recovery deadline", { signal: new AbortController().signal }],
] as const)("redacts the session for a %s GET", async (_name, options) => {
  const sessionId = "fixture-session";
  const transport = new ZsHttpService();
  const debugJson = jest.fn();
  const errorJson = jest.fn();
  Object.assign(transport, {
    configService: { get: () => undefined },
    httpService: {
      get: (_url: string, config: InternalAxiosRequestConfig) =>
        throwError(
          () => new AxiosError("connection reset", "ECONNRESET", config),
        ),
    },
    logger: { debugJson, errorJson },
  });
  const query = Object.assign(new QueryPortGroupAction(), {
    webhookCallbackService: webhook,
    zsHttpService: transport,
  });
  const info: GetActionInfo = { ...options, sessionId };
  const result = query.call({}, info, false);

  await expect(result).rejects.toHaveProperty("message", "connection reset");
  expect(errorJson).toHaveBeenCalledWith(
    expect.objectContaining({ error: { code: "ECONNRESET" } }),
  );
  expect(
    JSON.stringify([debugJson.mock.calls, errorJson.mock.calls]),
  ).not.toContain(sessionId);
});

it("uses the explicitly retained session for background port-group classification", async () => {
  const get = jest
    .fn()
    .mockReturnValue(of({ status: 200, data: { inventories: [] } }));
  const transport = Object.assign(new ZsHttpService(), {
    context: { req: { headers: { "x-session-id": "different-session" } } },
    configService: { get: () => undefined },
    httpService: { get },
    logger: { debugJson: jest.fn() },
  });
  const query = Object.assign(new QueryPortGroupAction(), {
    webhookCallbackService: webhook,
    zsHttpService: transport,
  });
  await query.call(
    {},
    { sessionId: "original-session", throwOnPermissionDenied: true },
    false,
  );
  expect(get).toHaveBeenCalledWith(
    expect.any(String),
    expect.objectContaining({
      headers: expect.objectContaining({
        Authorization: "OAuth original-session",
      }),
    }),
  );
});

it("releases a timed-out query without losing its timeout metadata", async () => {
  const apiId = "lookup-without-webhook";
  const response = { apiTimeout: 5, location: "/api-jobs/lookup" };
  const query = setup(
    jest.fn().mockResolvedValue({ status: 202, data: response }),
  );

  try {
    await expect(
      query.call({}, { apiId, throwOnPermissionDenied: true }, false),
    ).rejects.toMatchObject({
      name: "apiTimeOut",
      location: response.location,
    });
    expect(webhook.get(apiId)).toBeUndefined();
  } finally {
    webhook.remove(apiId);
  }
});

it("returns a callback that arrives before the HTTP acknowledgement", async () => {
  const apiId = "lookup-early-webhook";
  const data = { inventories: [{ uuid: "port-group" }] };
  const query = setup(
    jest.fn(async () => {
      await Promise.resolve();
      webhook.success(apiId, data);
      return { status: 202, data: {} };
    }),
  );

  await expect(
    query.call({}, { apiId, throwOnPermissionDenied: true }, false),
  ).resolves.toEqual(data);
});

it("ends a pending query at the caller's recovery deadline", async () => {
  const controller = new AbortController();
  const info = { apiId: "lookup-aborted", signal: controller.signal };
  const query = setup(jest.fn().mockResolvedValue({ status: 202, data: {} }));
  const reason = new Error("Recovery deadline expired");

  const result = expect(query.call({}, info, false)).rejects.toBe(reason);
  await setImmediate();
  controller.abort(reason);
  await result;
  expect(webhook.get(info.apiId)).toBeUndefined();
});
