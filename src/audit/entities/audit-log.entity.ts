import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('audit_logs')
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  referenceId: string; // a qué pago corresponde este intento de notificación

  @Column()
  callbackUrl: string; // a qué URL se intentó notificar

  @Column()
  success: boolean; // si la notificación llegó correctamente o no

  @Column({ nullable: true })
  responseStatus: number; // código HTTP que respondió el sistema externo (si llegó a responder)

  @Column({ nullable: true, type: 'text' })
  errorMessage: string; // detalle del error, si falló

  @CreateDateColumn()
  createdAt: Date; // momento exacto del intento
}