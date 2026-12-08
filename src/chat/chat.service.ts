import { Injectable } from '@nestjs/common';
import { ChatBody } from './chat.schema';

@Injectable()
export class ChatService {
    completions(body: ChatBody) {
        const lastMessage = body.messages[body.messages.length - 1];

        return { content: `mock 응답: ${lastMessage.content}` };
    }
}
