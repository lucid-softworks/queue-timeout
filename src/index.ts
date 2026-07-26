import {
  type QueueJobContext,
  type QueueJobHandler,
} from "@lucid-softworks/queue-core";

export class QueueJobTimeoutError extends Error {
  override readonly name = "QueueJobTimeoutError";
  constructor(readonly milliseconds: number) {
    super(`Queue job exceeded ${String(milliseconds)}ms`);
  }
}

export function withQueueJobTimeout<TData, TResult>(
  handler: QueueJobHandler<TData, TResult>,
  milliseconds: number,
): QueueJobHandler<TData, TResult> {
  if (!Number.isFinite(milliseconds) || milliseconds < 0)
    throw new RangeError("milliseconds must be finite and non-negative");
  return async (data, context) => {
    const controller = new AbortController();
    const forwardAbort = (): void => controller.abort(context.signal.reason);
    if (context.signal.aborted) forwardAbort();
    else context.signal.addEventListener("abort", forwardAbort, { once: true });
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<never>((_resolve, reject) => {
      timeout = setTimeout(() => {
        const error = new QueueJobTimeoutError(milliseconds);
        controller.abort(error);
        reject(error);
      }, milliseconds);
    });
    const childContext: QueueJobContext = {
      ...context,
      signal: controller.signal,
    };
    try {
      return await Promise.race([
        Promise.resolve(handler(data, childContext)),
        deadline,
      ]);
    } finally {
      clearTimeout(timeout as ReturnType<typeof setTimeout>);
      context.signal.removeEventListener("abort", forwardAbort);
    }
  };
}
