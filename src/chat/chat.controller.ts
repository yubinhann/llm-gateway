import { Body, Controller, Logger, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ChatService } from './chat.service';
import { ChatBody, chatBodySchema } from './chat.schema';
import { ZodValidationPipe } from './zod-validation.pipe';
import { ApiKeyGuard } from '../api-keys/api-keys.guard';
import type { Response } from 'express';
import { RateLimitGuard } from '../ratelimit/rate-limit.guard';
import { UsageService, UsageStatus } from '../usage/usage.service';
import { ProviderInfo } from '../providers/llm-provider';

@Controller('chat')
@UseGuards(ApiKeyGuard, RateLimitGuard)
export class ChatController {
    private readonly logger = new Logger(ChatController.name);

    constructor(
        private readonly chatService: ChatService,
        private readonly usageService: UsageService,
    ) { }

    @Post('completions')
    async completions(
        @Body(new ZodValidationPipe(chatBodySchema)) body: ChatBody,
        @Req() req: Request & { apiKeyId?: string },
        @Res() res: Response,
    ) {
        const abort = new AbortController();
        res.on('close', () => abort.abort());

        const startedAt = Date.now();
        const info: ProviderInfo = {};
        let status: UsageStatus = 'success';

        try {
            if (!body.stream) {
                const result = await this.chatService.completions(body, abort.signal, info);
                res.status(201).json(result);
                return;
            }
            res.status(200).set({
                'Content-Type': 'text/event-stream; charset=utf-8',
                'Cache-Control': 'no-cache',
            });
            res.flushHeaders();

            for await (const text of this.chatService.stream(body, abort.signal, info)) {
                res.write(`data: ${JSON.stringify({ content: text })}\n\n`);
            }
            res.end('data: [DONE]\n\n');
        } catch (error) {
            if (abort.signal.aborted) {
                status = 'cancelled';
                return;
            }
            status = 'failed';
            this.logger.error(error);
            if (!res.headersSent) throw error;
            res.end(`data: ${JSON.stringify({ error: 'provider_error' })}\n\n`);
        } finally {
            this.logger.log(`DEBUG finally info=${JSON.stringify(info)}`);
            this.usageService.record({
                apiKeyId: req.apiKeyId,
                provider: info.provider,
                status,
                latencyMs: Date.now() - startedAt,
            });
        }
    }
}