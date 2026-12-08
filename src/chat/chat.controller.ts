import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ChatService } from './chat.service';
import { ChatBody, chatBodySchema } from './chat.schema';
import { ZodValidationPipe } from './zod-validation.pipe';
import { ApiKeyGuard } from 'src/api-keys/api-keys.guard';

@Controller('chat')
export class ChatController {
    constructor(private readonly chatService: ChatService) { }

    @Post('completions')
    @UseGuards(ApiKeyGuard)
    completions(@Body(new ZodValidationPipe(chatBodySchema)) body: ChatBody) {
        return this.chatService.completions(body);
    }
}
