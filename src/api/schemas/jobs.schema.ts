import { z } from "zod";

export const echoJobRequestSchema = z.object({
  message: z.string().min(1).max(500),
  delayMs: z.number().int().min(0).max(30_000).optional(),
  priority: z.enum(["low", "normal", "high"]).default("normal"),
});

export type EchoJobRequest = z.infer<typeof echoJobRequestSchema>;

export const jobIdParamSchema = z.object({
  id: z.string().min(1),
});

export type JobIdParam = z.infer<typeof jobIdParamSchema>;
