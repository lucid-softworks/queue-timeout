# `@lucid-softworks/queue-timeout`

Adds an abort-aware deadline to a queue handler.

```ts
import { withQueueJobTimeout } from "@lucid-softworks/queue-timeout";

const processImage = async (imageUrl: string) => ({ imageUrl, resized: true });
const handler = withQueueJobTimeout(processImage, 30_000);
```

Parent cancellation is forwarded to the child handler signal. At the deadline,
the child is aborted and execution rejects with `QueueJobTimeoutError`. The
timer and abort listener are removed after success or failure.
