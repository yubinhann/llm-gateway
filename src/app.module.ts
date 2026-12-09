import { Module } from '@nestjs/common';
import { ChatModule } from './chat/chat.module';
import { ApiKeysModule } from './api-keys/api-keys.module';
import { PrismaModule } from './prisma/prisma.module';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [
    ChatModule,
    ApiKeysModule,
    PrismaModule,
    ConfigModule.forRoot({ isGlobal: true }),
  ]
})
export class AppModule { }
