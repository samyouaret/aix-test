import { z } from 'zod';

export const MAX_INPUT_CHARS = 20000;

export const createInvoiceSchema = z
  .object({
    text: z
      .string()
      .trim()
      .min(1, 'text must not be empty')
      .max(MAX_INPUT_CHARS, `text must be at most ${MAX_INPUT_CHARS} characters`),
  })
  .strict();

export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
