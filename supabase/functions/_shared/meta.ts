const encoder = new TextEncoder();
export async function isValidMetaSignature(rawBody: Uint8Array, received: string | null, secret: string): Promise<boolean> {
  if (!received || !/^sha256=[a-f0-9]{64}$/.test(received)) return false;
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const bytes = new Uint8Array(received.slice(7).match(/../g)!.map((hex) => parseInt(hex, 16)));
  return crypto.subtle.verify("HMAC", key, bytes, new Uint8Array(rawBody));
}

