import { z } from "zod";
import { PASSWORD_HASH_ALGORITHM, TOKEN_LENGTH } from "./constants";

export const tokenNormalizationSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    normalized: z.string().length(TOKEN_LENGTH),
  }),
  z.object({
    ok: z.literal(false),
    reason: z.enum(["INVALID_LENGTH", "INVALID_CHARACTERS"]),
  }),
]);

export const passwordHashPartsSchema = z.object({
  algorithm: z.literal(PASSWORD_HASH_ALGORITHM),
  iterations: z.number().int().positive(),
  salt: z.string().min(1),
  hash: z.string().min(1),
});
