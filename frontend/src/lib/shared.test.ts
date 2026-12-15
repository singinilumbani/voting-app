import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import {
  decodeBase64Url,
  encodeBase64Url,
  formatPasswordHash,
  formatTokenInput,
  generateVoterToken,
  hashFingerprint,
  hashIp,
  hashToken,
  hmacHex,
  normalizeTokenInput,
  parsePasswordHash,
  passwordHashPartsSchema,
  sha256Hex,
  tokenNormalizationSchema,
} from "./shared";

type TokenVector = Readonly<{
  input: string;
  expected: ReturnType<typeof normalizeTokenInput>;
}>;

type HashVectors = Readonly<{
  sha256Hex: readonly { input: string; expected: string }[];
  hmacHex: readonly {
    secret: string;
    message: string;
    expected: string;
  }[];
  hashToken: readonly {
    secret: string;
    stationId: string;
    normalizedToken: string;
    expected: string;
  }[];
  hashIp: readonly { secret: string; ip: string; expected: string }[];
  hashFingerprint: readonly {
    secret: string;
    fingerprint: string;
    expected: string;
  }[];
  base64url: readonly {
    bytes: number[];
    encoded: string;
    decoded: number[];
  }[];
  passwordHash: {
    parts: {
      algorithm: "pbkdf2-sha256";
      iterations: number;
      salt: string;
      hash: string;
    };
    formatted: string;
    parsed: { ok: true; value: HashVectors["passwordHash"]["parts"] };
    invalid: {
      text: string;
      expected: { ok: false; reason: "INVALID_FORMAT" };
    };
  };
}>;

async function readVector<T>(name: string): Promise<T> {
  const contents = await readFile(
    resolve(process.cwd(), "docs/test-vectors", name),
    "utf8",
  );
  return JSON.parse(contents) as T;
}

describe("shared utility contract vectors", () => {
  let tokenVectors: readonly TokenVector[];
  let hashVectors: HashVectors;

  beforeAll(async () => {
    [tokenVectors, hashVectors] = await Promise.all([
      readVector<readonly TokenVector[]>("token-normalizer.json"),
      readVector<HashVectors>("hash-formats.json"),
    ]);
  });

  it("passes every token normalization vector", async () => {
    for (const vector of tokenVectors) {
      expect(normalizeTokenInput(vector.input), vector.input).toEqual(
        vector.expected,
      );
    }
  });

  it("formats token input and accepts a 12-character normalized result", () => {
    expect(formatTokenInput("K7QM2XD94HNP")).toBe("TK-K7QM-2XD9-4HNP");
    expect(formatTokenInput("TK-OILM-2XD9-4HNP")).toBe(
      "TK-011M-2XD9-4HNP",
    );
    expect(formatTokenInput("")).toBe("");
    expect(
      tokenNormalizationSchema.parse({
        ok: true,
        normalized: "K7QM2XD94HNP",
      }),
    ).toEqual({ ok: true, normalized: "K7QM2XD94HNP" });
  });

  it("generates a formatted voter token from the shared alphabet", () => {
    expect(generateVoterToken()).toMatch(
      /^TK-[0-9A-HJKMNPQRSTVWXYZ]{4}-[0-9A-HJKMNPQRSTVWXYZ]{4}-[0-9A-HJKMNPQRSTVWXYZ]{4}$/,
    );
  });

  it("passes every cryptographic format vector", async () => {
    for (const vector of hashVectors.sha256Hex) {
      expect(await sha256Hex(vector.input)).toBe(vector.expected);
    }
    for (const vector of hashVectors.hmacHex) {
      expect(await hmacHex(vector.secret, vector.message)).toBe(
        vector.expected,
      );
    }
    for (const vector of hashVectors.hashToken) {
      expect(
        await hashToken(
          vector.secret,
          vector.stationId,
          vector.normalizedToken,
        ),
      ).toBe(vector.expected);
    }
    for (const vector of hashVectors.hashIp) {
      expect(await hashIp(vector.secret, vector.ip)).toBe(vector.expected);
    }
    for (const vector of hashVectors.hashFingerprint) {
      expect(await hashFingerprint(vector.secret, vector.fingerprint)).toBe(
        vector.expected,
      );
    }
    for (const vector of hashVectors.base64url) {
      const bytes = Uint8Array.from(vector.bytes);
      expect(encodeBase64Url(bytes)).toBe(vector.encoded);
      expect([...decodeBase64Url(vector.encoded)]).toEqual(vector.decoded);
    }

    expect(formatPasswordHash(hashVectors.passwordHash.parts)).toBe(
      hashVectors.passwordHash.formatted,
    );
    expect(parsePasswordHash(hashVectors.passwordHash.formatted)).toEqual(
      hashVectors.passwordHash.parsed,
    );
    expect(parsePasswordHash(hashVectors.passwordHash.invalid.text)).toEqual(
      hashVectors.passwordHash.invalid.expected,
    );
  });

  it("rejects malformed password hashes outside the vector cases", () => {
    expect(parsePasswordHash("pbkdf2-sha256$0$salt$hash")).toEqual({
      ok: false,
      reason: "INVALID_FORMAT",
    });
    expect(parsePasswordHash("pbkdf2-sha256$600000$$hash")).toEqual({
      ok: false,
      reason: "INVALID_FORMAT",
    });
    expect(parsePasswordHash("pbkdf2-sha256$600000$salt$hash$extra")).toEqual({
      ok: false,
      reason: "INVALID_FORMAT",
    });
    expect(
      passwordHashPartsSchema.safeParse({
        algorithm: "pbkdf2-sha256",
        iterations: 600000,
        salt: "c2FsdA",
        hash: "aGFzaA",
      }).success,
    ).toBe(true);
    expect(
      passwordHashPartsSchema.safeParse({
        algorithm: "pbkdf2-sha256",
        iterations: 0,
        salt: "c2FsdA",
        hash: "aGFzaA",
      }).success,
    ).toBe(false);
  });
});
