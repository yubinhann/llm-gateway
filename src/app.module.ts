import { Module } from '@nestjs/common';
import { ChatModule } from './chat/chat.module';
import { ApiKeysModule } from './api-keys/api-keys.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ChatModule,
    ApiKeysModule,
    PrismaModule
  ]
})
export class AppModule { }
