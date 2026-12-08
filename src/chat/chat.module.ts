import { Module } from '@nestjs/common';
import { LLM_PROVIDER } from '../providers/llm-provider';
import { MockProvider } from '../providers/mock.provider';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';

@Module({
  controllers: [ChatController],
  providers: [ChatService, { provide: LLM_PROVIDER, useClass: MockProvider }],
})
export class ChatModule { }