import { Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ApiKeysController } from './api-keys.controller';
import { ApiKeysService } from './api-keys.service';

@Module({
    controllers: [ApiKeysController],
    providers: [ApiKeysService, PrismaService],
})
export class ApiKeysModule { }