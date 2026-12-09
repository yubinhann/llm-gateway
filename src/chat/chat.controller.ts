import { Body, Controller, Logger, Post, Res, UseGuards } from '@nestjs/common';
import { ChatService } from './chat.service';
import { ChatBody, chatBodySchema } from './chat.schema';
import { ZodValidationPipe } from './zod-validation.pipe';
import { ApiKeyGuard } from '../api-keys/api-keys.guard';
import type { Response } from 'express';
import { RateLimitGuard } from '../ratelimit/rate-limit.guard';

@Controller('chat')
export class ChatController {
    constructor(private readonly chatService: ChatService) { }

    private readonly logger = new Logger(ChatController.name);

    @Post('completions')
    @UseGuards(ApiKeyGuard, RateLimitGuard)
    async completions(
        @Body(new ZodValidationPipe(chatBodySchema)) body: ChatBody,
        @Res() res: Response,
    ) {
        const abort = new AbortController();
        res.on('close', () => abort.abort()); // 연결이 끊기면 생성 중단

        try {
            if (!body.stream) {
                const result = await this.chatService.completions(body, abort.signal);
                res.status(201).json(result);
                return;
            }

            res.status(200).set({
                'Content-Type': 'text/event-stream; charset=utf-8',
                'Cache-Control': 'no-cache',
            });
            res.flushHeaders();

            for await (const text of this.chatService.stream(body, abort.signal)) {
                res.write(`data: ${JSON.stringify({ content: text })}\n\n`);
            }
            res.end('data: [DONE]\n\n');
        } catch (error) {
            if (abort.signal.aborted) return;
            this.logger.error(error); // 추가
            if (!res.headersSent) throw error;
            res.end(`data: ${JSON.stringify({ error: 'provider_error' })}\n\n`);
        }
    }
}
