import { z } from 'zod';

export const accountTypeSchema = z.enum(['TEMPORARY', 'LONG_TERM']);
export const planSchema = z.enum(['FREE', 'PAY_PER_USE', 'PREMIUM']);
export const stationModeSchema = z.enum(['PUBLIC_POLL', 'CLOSED_VOTE']);
export const stationStatusSchema = z.enum([
  'DRAFT',
  'OPEN',
  'CLOSED',
  'ARCHIVED',
  'CANCELLED'
]);
export const resultsVisibilitySchema = z.enum(['IMMEDIATE', 'CONCEALED']);
export const pollingStationDtoSchema = z.object({
  id: z.string().uuid(),
  publicId: z.string().min(1),
  name: z.string().min(1),
  mode: stationModeSchema,
  status: stationStatusSchema,
  resultsVisibility: resultsVisibilitySchema,
  allowAbstain: z.boolean()
});

export const categoryDtoSchema = z.object({
  id: z.string().uuid(),
  pollingStationId: z.string().uuid(),
  title: z.string().min(1),
  displayOrder: z.number().int()
});

export const candidateDtoSchema = z.object({
  id: z.string().uuid(),
  categoryId: z.string().uuid(),
  name: z.string().min(1),
  cloudinaryPublicId: z.string().nullable()
});

export const tokenNormalizationFailureSchema = z.object({
  ok: z.literal(false),
  reason: z.enum(['INVALID_LENGTH', 'INVALID_CHARACTERS'])
});

export const tokenNormalizationSuccessSchema = z.object({
  ok: z.literal(true),
  normalized: z.string().regex(/^[0123456789ABCDEFGHJKMNPQRSTVWXYZ]{12}$/)
});

export const tokenNormalizationResultSchema = z.discriminatedUnion('ok', [
  tokenNormalizationSuccessSchema,
  tokenNormalizationFailureSchema
]);

export type AccountType = z.infer<typeof accountTypeSchema>;
export type Plan = z.infer<typeof planSchema>;
export type StationMode = z.infer<typeof stationModeSchema>;
export type StationStatus = z.infer<typeof stationStatusSchema>;
export type ResultsVisibility = z.infer<typeof resultsVisibilitySchema>;
export type PollingStationDto = z.infer<typeof pollingStationDtoSchema>;
export type CategoryDto = z.infer<typeof categoryDtoSchema>;
export type CandidateDto = z.infer<typeof candidateDtoSchema>;
export type TokenNormalizationResult = z.infer<typeof tokenNormalizationResultSchema>;
