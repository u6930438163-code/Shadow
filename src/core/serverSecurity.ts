import type { NikolaChatMessage } from '../types/transmission.ts';

// A shared hosting suffix alone never authorizes another tenant.
export function isTrustedLocalWebSocketOrigin(
  origin: string,
  host: string | undefined,
  port: number,
  forwardedHost?: string | string[],
  allowedOrigins = process.env.SHADOW_ALLOWED_ORIGINS ?? ''
): boolean {
  if (!origin || !host) return false;
  let url: URL;
  try { url = new URL(origin); } catch { return false; }
  if (origin !== url.origin) return false;
  const target = host.trim().toLowerCase();
  const local = ['localhost', '127.0.0.1', '[::1]', '0.0.0.0']
    .some(name => target === name || target === name + ':' + port);
  if (local && url.host === target && ['http:', 'https:'].includes(url.protocol)) return true;
  if (url.protocol !== 'https:') return false;
  if (allowedOrigins.split(',').some(entry => entry.trim() === origin)) return true;
  const cloudHost = (name: string) =>
    ['.run.app', '.usercontent.goog', '.googleusercontent.com'].some(s => name.endsWith(s));
  if (cloudHost(target) && (url.host === target || origin === 'https://aistudio.google.com')) return true;
  // Only opt into a single proxy-supplied host when the ingress overwrites it.
  return local && process.env.SHADOW_TRUST_PROXY_HOST === 'true' &&
    typeof forwardedHost === 'string' && forwardedHost.toLowerCase() === url.host &&
    cloudHost(url.host);
}

export function sanitizeServerChatHistory(
  messages: NikolaChatMessage[],
  maxMessages = 30
): NikolaChatMessage[] {
  if (!Array.isArray(messages)) return [];
  const recent = messages.slice(-maxMessages);
  // Keep base64 image data only on the latest turn (last 2 messages: user prompt + AI reply).
  // All older turns retain metadata (name, mimeType, sizeBytes, kind: 'image') but release
  // heavy dataUrl buffers to prevent mobile WebView OOM crashes (e.g. Huawei P Smart 2019 / Opera).
  const preserveDataUrlThreshold = Math.max(0, recent.length - 2);

  return recent.map((msg, idx) => {
    if (!msg.attachments || msg.attachments.length === 0) return msg;
    const isOlderTurn = idx < preserveDataUrlThreshold;
    const sanitizedAttachments = msg.attachments.map((att) => {
      if (att.kind === 'image' && att.dataUrl) {
        if (isOlderTurn || att.dataUrl.length > 95_000) {
          const stripped = { ...att };
          delete stripped.dataUrl;
          return stripped;
        }
      }
      return att;
    });
    return {
      ...msg,
      attachments: sanitizedAttachments,
    };
  });
}


/** Trust a credential-free bootstrap only for a direct, non-proxied loopback request. */
export function isDirectLoopbackRequest(remoteAddress: string | undefined, host: string | undefined, forwarded: boolean): boolean {
  if (forwarded || !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remoteAddress ?? '')) return false;
  try {
    const parsed = new URL('http://' + (host ?? ''));
    return ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname) && !parsed.username && !parsed.password && parsed.pathname === '/';
  } catch { return false; }
}
