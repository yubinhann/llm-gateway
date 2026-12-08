import { Body, Controller, Post } from '@nestjs/common';
import { ChatService } from './chat.service';
import { ChatBody, chatBodySchema } from './chat.schema';
import { ZodValidationPipe } from './zod-validation.pipe';

@Controller('chat')
export class ChatController {
    constructor(private readonly chatService: ChatService) { }

    @Post('completions')
    completions(@Body(new ZodValidationPipe(chatBodySchema)) body: ChatBody) {
        return this.chatService.completions(body);
    }
}
