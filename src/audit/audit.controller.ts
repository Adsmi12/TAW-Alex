import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AuditService } from './audit.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Audit')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'audit-logs', version: '1' })
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @ApiOperation({ summary: 'Listar toda la bitácora de notificaciones (webhooks)' })
  findAll() {
    return this.auditService.findAll();
  }

  @Get(':referenceId')
  @ApiOperation({ summary: 'Ver el historial de notificaciones de un pago específico' })
  findByReference(@Param('referenceId') referenceId: string) {
    return this.auditService.findByReference(referenceId);
  }
}