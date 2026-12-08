import { z } from 'zod';

const messageSchema = z.object({
    role: z.enum(['system', 'user', 'assistant']),
    content: z.string().min(1),
});

export const chatBodySchema = z.object({
    model: z.enum(['fast']),
    messages: z.array(messageSchema).min(1),
});

export type ChatBody = z.infer<typeof chatBodySchema>;