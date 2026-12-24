import { describe, expect, it, vi } from "vitest";

import { processCache } from "./page-cache";

const entries = (length: number) =>
  Array.from({ length }, (_, index) => ({
    count: index === length - 1 ? 0 : 10,
    data: { uuid: `vm-${index}`, name: `old-${index}` },
  }));

describe("resource detail page cache", () => {
  it("reads the updated detail after evicting the last least-used entry", () => {
    const original = entries(51);
    let state = original;
    const setState = vi.fn((value: typeof state) => {
      state = value;
    });
    const updated = { uuid: "vm-20", name: "renamed" };

    expect(processCache(updated.uuid, state, setState, updated)).toEqual(
      updated,
    );
    expect(setState).toHaveBeenCalledTimes(1);
    expect(state).toHaveLength(50);
    expect(state.some((item) => item.data.uuid === "vm-50")).toBe(false);
    expect(state.find((item) => item.data.uuid === updated.uuid)?.count).toBe(
      11,
    );
    expect(processCache(updated.uuid, state, setState, undefined)).toEqual(
      updated,
    );
    expect(original[20].data.name).toBe("old-20");
    expect(original).toHaveLength(51);
  });

  it.each([50, 51])(
    "retains a newly opened detail with %i previous entries",
    (length) => {
      let state = entries(length);
      const setState = vi.fn((value: typeof state) => {
        state = value;
      });
      const added = { uuid: "vm-new", name: "new detail" };

      processCache(added.uuid, state, setState, added);

      expect(setState).toHaveBeenCalledTimes(1);
      expect(state).toHaveLength(50);
      expect(processCache(added.uuid, state, setState, undefined)).toEqual(
        added,
      );
      expect(state.some((item) => item.data.uuid === `vm-${length - 1}`)).toBe(
        false,
      );
    },
  );

  it("keeps an updated least-used detail and evicts another entry", () => {
    let state = entries(51);
    const setState = (value: typeof state) => {
      state = value;
    };
    const updated = { uuid: "vm-50", name: "refreshed" };

    processCache(updated.uuid, state, setState, updated);

    expect(state).toHaveLength(50);
    expect(processCache(updated.uuid, state, setState, undefined)).toEqual(
      updated,
    );
  });

  it("does not write state when reading an existing bounded cache", () => {
    const state = entries(50);
    const setter = vi.fn();
    expect(processCache("vm-20", state, setter, undefined)).toEqual(
      state[20].data,
    );
    expect(setter).not.toHaveBeenCalled();
  });
});
