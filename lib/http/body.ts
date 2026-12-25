const MAX_BODY_LENGTH = 10_000;

/**
 * The JSON body of a request, or `undefined` when it is missing, too large
 * or not JSON. The result is untrusted: validate it with a Zod schema.
 */
export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_LENGTH) return undefined;
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * The bytes of a request, or `undefined` when it is empty or larger than
 * `maxBytes`. It stops reading at the limit, whatever `content-length` says.
 */
export async function readBinaryBody(request: Request, maxBytes: number): Promise<Uint8Array | undefined> {
  if (request.body === null) return undefined;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return undefined;
      }
      chunks.push(value);
    }
  } catch {
    return undefined;
  }
  return size === 0 ? undefined : new Uint8Array(Buffer.concat(chunks));
}
