import { Global, Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ApiKeysController } from './api-keys.controller';
import { ApiKeysService } from './api-keys.service';
import { AdminGuard } from './admin.guard';
import { ApiKeyCache } from './api-key-cache';

@Global()
@Module({
    controllers: [ApiKeysController],
    providers: [ApiKeysService, AdminGuard, ApiKeyCache],  // ApiKeyCache 추가
    exports: [ApiKeyCache],                                // 추가
})
export class ApiKeysModule { }