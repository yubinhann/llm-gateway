import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { ApiKeyGuard } from '../api-keys/api-keys.guard';
import { UsageService } from './usage.service';

@Controller('usage')
@UseGuards(ApiKeyGuard)
export class UsageController {
    constructor(private readonly usageService: UsageService) { }

    @Get()
    get(@Req() req: Request & { apiKeyId?: string }) {
        return this.usageService.summary(req.apiKeyId!);
    }
}