import {
  type QueueAbortSignal,
  type QueueJobContext,
} from "@lucid-softworks/queue-core";
import { describe, expect, it, vi } from "vitest";

import { QueueJobTimeoutError, withQueueJobTimeout } from "../src/index.js";

const context = (signal = new AbortController().signal): QueueJobContext => ({
  attempt: 1,
  heartbeat: async () => true,
  jobId: "job",
  signal,
});

describe("withQueueJobTimeout", () => {
  it("returns early results and clears the timer", async () => {
    vi.useFakeTimers();
    const handler = withQueueJobTimeout(
      (value: string) => value.toUpperCase(),
      10,
    );
    await expect(handler("x", context())).resolves.toBe("X");
    expect(vi.getTimerCount()).toBe(0);
    vi.useRealTimers();
  });

  it("rejects at the deadline and aborts the child context", async () => {
    vi.useFakeTimers();
    let child: QueueAbortSignal | undefined;
    const handler = withQueueJobTimeout((_value: string, current) => {
      child = current.signal;
      return new Promise<string>(() => undefined);
    }, 10);
    const rejection = Promise.resolve(handler("x", context())).then(
      () => undefined,
      (error: unknown) => error,
    );
    await vi.advanceTimersByTimeAsync(10);
    expect(await rejection).toBeInstanceOf(QueueJobTimeoutError);
    expect(child?.aborted).toBe(true);
    vi.useRealTimers();
  });

  it("forwards existing parent abort and validates deadlines", async () => {
    const parent = new AbortController();
    parent.abort("stop");
    let child: QueueAbortSignal | undefined;
    const handler = withQueueJobTimeout((_value: string, current) => {
      child = current.signal;
      return "done";
    }, 1);
    await handler("x", context(parent.signal));
    expect(child?.aborted).toBe(true);
    expect(() => withQueueJobTimeout(handler, -1)).toThrow(RangeError);
    expect(new QueueJobTimeoutError(2).milliseconds).toBe(2);
  });
});
