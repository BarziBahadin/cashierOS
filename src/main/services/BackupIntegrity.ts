import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";

export async function sha256File(path: string): Promise<string> {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path))
    hash.update(chunk as Buffer);
  return hash.digest("hex");
}
export async function verifyFileChecksum(
  path: string,
  expected: string,
): Promise<boolean> {
  const actual = await sha256File(path);
  return timingSafeHexEqual(actual, expected);
}
export function timingSafeHexEqual(actual: string, expected: string): boolean {
  if (!/^[a-f0-9]{64}$/i.test(actual) || !/^[a-f0-9]{64}$/i.test(expected))
    return false;
  let mismatch = 0;
  for (let i = 0; i < 64; i++)
    mismatch |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return mismatch === 0;
}
