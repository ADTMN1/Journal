import { z } from "zod";

/**
 * Request-body schemas. These are the authoritative validation layer: the UI
 * checks are only a usability aid. Unknown keys are stripped so a client can
 * never smuggle e.g. `user_id`, `pnl` or `id` into a write.
 */

const money = z.number().finite();
const positiveMoney = money.positive();

/** Accepts a value, an empty string, null or undefined — normalizing empties to null. */
const optionalEnum = <T extends z.ZodTypeAny>(schema: T) =>
  z
    .union([schema, z.literal(""), z.null()])
    .optional()
    .transform((value) => (value === "" || value === null ? null : value));

const optionalText = (max = 2000) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null));

const isoDateTime = z
  .string()
  .trim()
  .min(1)
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    message: "Expected an ISO-8601 date/time string.",
  });

export const marketConditionSchema = z.enum([
  "Trending",
  "Ranging",
  "Volatile",
  "Other",
]);
export const tradingSessionSchema = z.enum([
  "Asian",
  "London",
  "New York",
  "Other",
]);
export const moodSchema = z.enum(["Calm", "Confident", "Anxious", "Frustrated"]);
export const tradeSideSchema = z.enum(["Buy", "Sell"]);
export const tradeResultSchema = z.enum(["Win", "Loss", "Breakeven"]);
export const assetClassSchema = z.enum([
  "forex",
  "metal",
  "crypto",
  "stock",
  "other",
]);
export const goalStatusSchema = z.enum(["in-progress", "completed", "at-risk"]);
export const periodSchema = z.enum(["all-time", "30d", "90d", "1y"]).default("all-time");

const tradeBody = z.object({
  symbol: z.string().trim().min(1).max(24),
  side: tradeSideSchema,
  assetClass: assetClassSchema,
  entryPrice: positiveMoney,
  exitPrice: positiveMoney.nullable(),
  quantity: z.number().finite().positive(),
  contractSize: positiveMoney.nullable().optional(),
  fees: money.min(0).optional(),
  closedFraction: z.number().finite().gt(0).lte(1).optional(),
  openedAt: isoDateTime,
  closedAt: isoDateTime.nullable(),
  setup: optionalText(500),
  marketCondition: optionalEnum(marketConditionSchema),
  session: optionalEnum(tradingSessionSchema),
  mood: optionalEnum(moodSchema),
  notes: optionalText(5000),
  strategy: optionalText(120),
});

/** A trade is open (no exit) or closed (both exit price and close time). */
export const tradeCreateSchema = tradeBody.refine(
  (trade) => (trade.closedAt === null) === (trade.exitPrice === null),
  {
    message: "Provide both an exit price and a close time, or neither.",
    path: ["exitPrice"],
  },
);

export const tradeUpdateSchema = tradeBody.partial();

const journalBody = z.object({
  tradeId: z.string().uuid().nullable().optional(),
  date: isoDateTime,
  symbol: z.string().trim().min(1).max(24),
  setup: z.string().trim().max(2000).optional(),
  marketCondition: marketConditionSchema.optional(),
  mood: moodSchema.optional(),
  result: tradeResultSchema.optional(),
  pnl: money.optional(),
  lessons: z.string().trim().max(10000).optional(),
});

export const journalCreateSchema = journalBody;
export const journalUpdateSchema = journalBody.partial();

const goalBody = z.object({
  text: z.string().trim().min(1).max(500),
  target: money.nullable().optional(),
  current: money.nullable().optional(),
  status: goalStatusSchema.optional(),
});

export const goalCreateSchema = goalBody;
export const goalUpdateSchema = goalBody.partial();

export const profileUpdateSchema = z.object({
  currency: z.string().trim().min(3).max(8),
  timezone: z.string().trim().min(1).max(64),
  fullName: z.string().trim().max(120).nullable().optional(),
});

export type TradeCreateInput = z.infer<typeof tradeCreateSchema>;
export type TradeUpdateInput = z.infer<typeof tradeUpdateSchema>;
export type JournalCreateInput = z.infer<typeof journalCreateSchema>;
export type JournalUpdateInput = z.infer<typeof journalUpdateSchema>;
export type GoalCreateInput = z.infer<typeof goalCreateSchema>;
export type GoalUpdateInput = z.infer<typeof goalUpdateSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
