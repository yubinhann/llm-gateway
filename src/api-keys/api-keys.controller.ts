import { Body, Controller, Delete, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { ZodValidationPipe } from '../chat/zod-validation.pipe';
import { AdminGuard } from './admin.guard';
import { ApiKeysService } from './api-keys.service';

const createKeySchema = z.object({ name: z.string().min(1).max(50) });

@Controller('admin/keys')
@UseGuards(AdminGuard)
export class ApiKeysController {
    constructor(private readonly apiKeysService: ApiKeysService) { }

    @Post()
    create(@Body(new ZodValidationPipe(createKeySchema)) body: z.infer<typeof createKeySchema>) {
        return this.apiKeysService.create(body.name);
    }

    @Delete(':id')
    @HttpCode(204)
    revoke(@Param('id', ParseUUIDPipe) id: string) {
        return this.apiKeysService.revoke(id);
    }
}