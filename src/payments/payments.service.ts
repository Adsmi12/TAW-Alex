import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Payment } from './entities/payment.entity';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { ConfirmPaymentDto } from './dto/confirm-payment.dto';
import { PaymentStatus } from '../common/enums/payment-status.enum';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    @InjectRepository(Payment)
    private readonly paymentRepo: Repository<Payment>,
    private readonly auditService: AuditService,
  ) {}

  async create(dto: CreatePaymentDto): Promise<Payment> {
    // idempotencia - evita doble cobro
    const exists = await this.paymentRepo.findOne({ where: { referenceId: dto.referenceId } });
    if (exists) throw new ConflictException('Ya existe una orden con ese referenceId');

    // 1. Se crea la orden (paso interno, transitorio)
    const payment = this.paymentRepo.create({ ...dto, status: PaymentStatus.PENDING });
    await this.paymentRepo.save(payment);

    // 2. Se simula el medio de pago — por ahora, siempre aprueba
    const approved = this.simulatePayment();

    // 3. Se resuelve la orden con el resultado de la simulación
    payment.status = approved ? PaymentStatus.APPROVED : PaymentStatus.REJECTED;
    if (!approved) {
      payment.rejectionReason = 'Pago rechazado por la pasarela simulada';
    }
    await this.paymentRepo.save(payment);

    // 4. Se notifica al sistema origen (mejor esfuerzo — no bloquea el pago si falla)
    if (payment.callbackUrl) {
      this.notifyCallback(payment);
    }

    return payment;
  }

  private simulatePayment(): boolean {
    // Simulación de la pasarela de pago. Por ahora, siempre aprueba.
    return true;
  }

  private async notifyCallback(payment: Payment): Promise<void> {
    try {
      const response = await fetch(payment.callbackUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          referenceId: payment.referenceId,
          status: payment.status,
          studentId: payment.studentId,
        }),
      });

      if (!response.ok) {
        this.logger.warn(
          `Webhook a ${payment.callbackUrl} respondió con status ${response.status} para referenceId ${payment.referenceId}`,
        );
      }

      await this.auditService.logNotification({
        referenceId: payment.referenceId,
        callbackUrl: payment.callbackUrl,
        success: response.ok,
        responseStatus: response.status,
      });
    } catch (error) {
      // El pago ya quedó resuelto igual; el sistema origen puede consultar
      // GET /v1/payments/:referenceId más tarde si el webhook no llegó.
      this.logger.error(
        `No se pudo notificar a ${payment.callbackUrl} para referenceId ${payment.referenceId}: ${error.message}`,
      );

      await this.auditService.logNotification({
        referenceId: payment.referenceId,
        callbackUrl: payment.callbackUrl,
        success: false,
        errorMessage: error.message,
      });
    }
  }

  async findAll(): Promise<Payment[]> {
    return this.paymentRepo.find();
  }

  async findByReference(referenceId: string): Promise<Payment> {
    const payment = await this.paymentRepo.findOne({ where: { referenceId } });
    if (!payment) throw new NotFoundException('Pago no encontrado');
    return payment;
  }

  async confirm(referenceId: string, dto: ConfirmPaymentDto): Promise<Payment> {
    const payment = await this.findByReference(referenceId);

    if (payment.status !== PaymentStatus.PENDING)
      throw new ConflictException('Esta orden ya fue procesada');

    payment.status = dto.status;
    payment.rejectionReason = dto.rejectionReason ?? null;

    return this.paymentRepo.save(payment);
  }
}