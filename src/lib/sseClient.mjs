function abortError() {
  return new DOMException("The operation was aborted.", "AbortError");
}

function isAbortError(error) {
  return error instanceof Error && error.name === "AbortError";
}

function dispatchSseFrame(lines, state, onEvent) {
  let event = "message";
  const data = [];

  for (const line of lines) {
    if (!line || line.startsWith(":")) continue;
    const separator = line.indexOf(":");
    const field = separator < 0 ? line : line.slice(0, separator);
    let value = separator < 0 ? "" : line.slice(separator + 1);
    if (value.startsWith(" ")) value = value.slice(1);

    if (field === "event") event = value || "message";
    if (field === "data") data.push(value);
    if (field === "id" && !value.includes("\0")) state.lastEventId = value;
  }

  if (data.length) {
    onEvent({ event, data: data.join("\n"), id: state.lastEventId });
  }
}

export async function parseSseStream(body, onEvent, signal) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const state = { lastEventId: "" };
  let buffer = "";
  let frameLines = [];
  const cancelReader = () => {
    void reader.cancel().catch(() => undefined);
  };
  signal?.addEventListener("abort", cancelReader, { once: true });

  const processLine = (line) => {
    if (line === "") {
      dispatchSseFrame(frameLines, state, onEvent);
      frameLines = [];
    } else {
      frameLines.push(line);
    }
  };

  try {
    while (true) {
      if (signal?.aborted) throw abortError();
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });

      while (buffer.length) {
        const cr = buffer.indexOf("\r");
        const lf = buffer.indexOf("\n");
        let separator = cr < 0 ? lf : lf < 0 ? cr : Math.min(cr, lf);
        if (separator < 0) break;
        if (buffer[separator] === "\r" && separator === buffer.length - 1 && !done) break;

        const line = buffer.slice(0, separator);
        const separatorLength = buffer[separator] === "\r" && buffer[separator + 1] === "\n" ? 2 : 1;
        buffer = buffer.slice(separator + separatorLength);
        processLine(line);
      }

      if (done) {
        if (buffer) processLine(buffer);
        if (frameLines.length) dispatchSseFrame(frameLines, state, onEvent);
        return;
      }
    }
  } finally {
    signal?.removeEventListener("abort", cancelReader);
    if (signal?.aborted) {
      await reader.cancel().catch(() => undefined);
    }
    reader.releaseLock();
  }
}

function waitForRetry(delay, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(abortError());
      return;
    }

    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, delay);
    const onAbort = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      reject(abortError());
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

function idIsNotNewer(id, cursor) {
  if (cursor === undefined || id === undefined || id === "") return false;
  const currentNumber = Number(id);
  const cursorNumber = Number(cursor);
  if (Number.isFinite(currentNumber) && Number.isFinite(cursorNumber)) {
    return currentNumber <= cursorNumber;
  }
  return id === cursor;
}

function errorMessageFromEvent(data) {
  try {
    const value = JSON.parse(data);
    if (value && typeof value === "object") {
      const message = value.message ?? value.detail ?? value.error;
      if (typeof message === "string") return message;
    }
  } catch {
    return data || "El servidor notificó un error en el stream.";
  }
  return data || "El servidor notificó un error en el stream.";
}

export async function connectSse(options) {
  let lastEventId = options.afterId == null ? undefined : String(options.afterId);
  let retryCount = 0;
  const maxRetries = options.maxRetries ?? 8;
  const initialDelay = options.initialDelay ?? 500;
  const maxDelay = options.maxDelay ?? 30_000;

  while (!options.signal.aborted) {
    try {
      const token = options.getToken();
      const response = await (options.fetchImpl ?? fetch)(options.getUrl(lastEventId), {
        method: "GET",
        headers: {
          Accept: "text/event-stream",
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
        signal: options.signal,
      });

      if (response.status === 401) {
        options.onUnauthorized?.();
        return;
      }
      if (!response.ok) throw new Error(`Error ${response.status} al conectar con el stream.`);
      if (!response.body) throw new Error("La respuesta SSE no contiene un stream legible.");

      await parseSseStream(response.body, (message) => {
        if (idIsNotNewer(message.id, lastEventId)) return;

        if (message.event === "error") {
          options.onServerError?.(new Error(errorMessageFromEvent(message.data)));
        } else if (options.events.includes(message.event)) {
          options.onEvent(message);
          retryCount = 0;
        }

        if (message.id) lastEventId = message.id;
      }, options.signal);

      if (options.signal.aborted) return;
      throw new Error("La conexión SSE se cerró.");
    } catch (error) {
      if (options.signal.aborted || isAbortError(error)) return;

      retryCount += 1;
      if (retryCount > maxRetries) {
        options.onConnectionError?.(error instanceof Error ? error : new Error(String(error)));
        return;
      }

      const delay = Math.min(initialDelay * 2 ** (retryCount - 1), maxDelay);
      try {
        await waitForRetry(delay, options.signal);
      } catch (waitError) {
        if (!isAbortError(waitError)) throw waitError;
        return;
      }
    }
  }
}
