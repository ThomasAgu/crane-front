export interface SseMessage {
  event: string;
  data: string;
  id?: string;
}

export interface ConnectSseOptions {
  getUrl: (afterId?: string) => string;
  getToken: () => string;
  events: string[];
  onEvent: (message: SseMessage) => void;
  onServerError?: (error: Error) => void;
  onConnectionError?: (error: Error) => void;
  onUnauthorized?: () => void;
  signal: AbortSignal;
  afterId?: string | number | null;
  maxRetries?: number;
  initialDelay?: number;
  maxDelay?: number;
  fetchImpl?: typeof fetch;
}

export function parseSseStream(
  body: ReadableStream<Uint8Array>,
  onEvent: (message: SseMessage) => void,
  signal?: AbortSignal,
): Promise<void>;

export function connectSse(options: ConnectSseOptions): Promise<void>;
