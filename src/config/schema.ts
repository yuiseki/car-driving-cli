import { z } from "zod";

export const timingSchema = z.object({
  W_rm: z.number().positive(),
  W_dm: z.number().positive(),
  W_sh: z.number().positive(),
  W_signal_pre: z.number().positive(),
  W_complete_off: z.number().positive(),
  W_signal_max: z.number().positive(),
  W_confirm: z.number().positive(),
  W_signal_off_after_move: z.number().positive(),
  prefixTimeoutMs: z.number().int().positive()
});

export const keymapSchema = z.record(z.string(), z.string());

export const configSchema = z.object({
  timing: timingSchema,
  keymap: keymapSchema
});

export type AppConfig = z.infer<typeof configSchema>;
