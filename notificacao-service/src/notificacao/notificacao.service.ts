import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import * as amqp from 'amqplib';
import { ProcessedEvent } from './entities/processed-event.entity';

@Injectable()
export class NotificacaoService implements OnModuleInit {
  private readonly logger = new Logger(NotificacaoService.name);
  private channel: amqp.Channel;

  constructor(private dataSource: DataSource) {}

  async onModuleInit() {
    await this.connectRabbitMQ();
  }

  private async connectRabbitMQ() {
    try {
      const connection = await amqp.connect('amqp://guest:guest@localhost:5672');
      this.channel = await connection.createChannel();
      
      const filas = [
        'notificacao.pedido_confirmado',
        'notificacao.pedido_cancelado'
      ];

      for (const fila of filas) {
        this.channel.consume(fila, async (msg) => {
          if (msg) await this.processarNotificacao(msg, fila);
        });
        this.logger.log(`Aguardando mensagens na fila ${fila}`);
      }
    } catch (error) {
      this.logger.error('Erro ao conectar no RabbitMQ', error);
    }
  }

  private async processarNotificacao(msg: amqp.ConsumeMessage, fila: string) {
    const payload = JSON.parse(msg.content.toString());
    const eventId = payload.event_id;
    
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const eventoProcessado = await queryRunner.manager.findOne(ProcessedEvent, {
        where: { event_id: eventId },
        lock: { mode: 'pessimistic_write' }
      });

      if (eventoProcessado) {
        this.logger.warn(`Notificação do evento ${eventId} já enviada. Ignorando.`);
        this.channel.ack(msg);
        await queryRunner.rollbackTransaction();
        return;
      }

      if (fila === 'notificacao.pedido_confirmado') {
        this.logger.log(`[E-MAIL ENVIADO] Oba! Seu pedido ${payload.pedido_id} foi confirmado e já está sendo separado!`);
      } else if (fila === 'notificacao.pedido_cancelado') {
        this.logger.warn(`[E-MAIL ENVIADO] Poxa... Seu pedido ${payload.pedido_id} foi cancelado. Motivo: ${payload.motivo || 'Não informado'}`);
      }

      const registroIdempotencia = new ProcessedEvent();
      registroIdempotencia.event_id = eventId;
      await queryRunner.manager.save(registroIdempotencia);

      await queryRunner.commitTransaction();
      this.channel.ack(msg);

    } catch (error) {
      this.logger.error(`Erro ao processar notificação do evento ${eventId}`, error);
      await queryRunner.rollbackTransaction();
      

      this.channel.nack(msg, false, false); 
    } finally {
      await queryRunner.release();
    }
  }
}