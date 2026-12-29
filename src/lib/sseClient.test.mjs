// @vitest-environment node
import { test } from "vitest";
import assert from "node:assert/strict";
import * as sseClient from "./sseClient.mjs";

function responseWithChunks(chunks) {
  const encoder = new TextEncoder();
  return new Response(new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  }), { headers: { "Content-Type": "text/event-stream" } });
}

test("parses fragmented SSE frames, multiline data, comments and ids", async () => {
  const events = [];
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(": keepalive\r\nevent: not"));
      controller.enqueue(new TextEncoder().encode("ification\r\ndata: {\"id\":\r"));
      controller.enqueue(new TextEncoder().encode("\ndata: 7}\r\nid: 7\r\n\r\n"));
      controller.close();
    },
  });

  await sseClient.parseSseStream(body, (event) => events.push(event));
  assert.deepEqual(events, [{
    event: "notification",
    data: "{\"id\":\n7}",
    id: "7",
  }]);
});

test("sends bearer auth, resumes by id, and deduplicates replayed events", async () => {
  const requests = [];
  const received = [];
  let fetchCount = 0;
  const fetchImpl = async (url, init) => {
    requests.push({ url, init });
    fetchCount += 1;
    if (fetchCount === 1) {
      return responseWithChunks(['id: 10\nevent: alert\ndata: {"id":10}\n\n']);
    }
    return responseWithChunks([
      'id: 10\nevent: alert\ndata: {"id":10}\n\n',
      'id: 11\nevent: alert\ndata: {"id":11}\n\n',
    ]);
  };
  const controller = new AbortController();

  await sseClient.connectSse({
    getUrl: (id) => `/api/v1/reports/4/alerts/stream${id ? `?after_id=${id}` : ""}`,
    getToken: () => "test-jwt",
    events: ["alert"],
    onEvent: (event) => received.push(JSON.parse(event.data).id),
    signal: controller.signal,
    fetchImpl,
    afterId: 9,
    initialDelay: 0,
    maxRetries: 1,
  });

  assert.equal(requests[0].init.headers.Authorization, "Bearer test-jwt");
  assert.equal(requests[0].url, "/api/v1/reports/4/alerts/stream?after_id=9");
  assert.equal(requests[1].url, "/api/v1/reports/4/alerts/stream?after_id=10");
  assert.deepEqual(received, [10, 11]);
});

test("distinguishes server error events from connection failures", async () => {
  const serverErrors = [];
  const connectionErrors = [];
  const controller = new AbortController();
  await sseClient.connectSse({
    getUrl: () => "/stream",
    getToken: () => "test-jwt",
    events: ["stats"],
    onEvent: () => assert.fail("error events should not be handled as stats"),
    onServerError: (error) => serverErrors.push(error.message),
    onConnectionError: (error) => connectionErrors.push(error.message),
    signal: controller.signal,
    fetchImpl: async () => responseWithChunks(['event: error\ndata: {"message":"backend issue"}\n\n']),
    initialDelay: 0,
    maxRetries: 0,
  });

  assert.deepEqual(serverErrors, ["backend issue"]);
  assert.equal(connectionErrors.length, 1);
});

test("aborting a live reader cancels the stream", async () => {
  let cancelled = false;
  const controller = new AbortController();
  const connecting = sseClient.connectSse({
    getUrl: () => "/stream",
    getToken: () => "test-jwt",
    events: ["logs"],
    onEvent: () => {},
    signal: controller.signal,
    fetchImpl: async () => new Response(new ReadableStream({
      cancel() {
        cancelled = true;
      },
    })),
  });

  await new Promise((resolve) => setTimeout(resolve, 0));
  controller.abort();
  await connecting;
  assert.equal(cancelled, true);
});
