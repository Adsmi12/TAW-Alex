import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLog } from './entities/audit-log.entity';

interface LogNotificationParams {
  referenceId: string;
  callbackUrl: string;
  success: boolean;
  responseStatus?: number;
  errorMessage?: string;
}

@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditLog)
    private readonly auditRepo: Repository<AuditLog>,
  ) {}

  async logNotification(params: LogNotificationParams): Promise<void> {
    const log = this.auditRepo.create(params);
    await this.auditRepo.save(log);
  }

  async findAll(): Promise<AuditLog[]> {
    return this.auditRepo.find({ order: { createdAt: 'DESC' } });
  }

  async findByReference(referenceId: string): Promise<AuditLog[]> {
    return this.auditRepo.find({
      where: { referenceId },
      order: { createdAt: 'DESC' },
    });
  }
}