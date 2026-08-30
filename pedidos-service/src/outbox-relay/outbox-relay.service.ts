import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DataSource } from 'typeorm';
import * as amqp from 'amqplib';
import { OutboxEvent } from '../pedidos/entities/outbox-event.entity';

@Injectable()
export class OutboxRelayService {
  private readonly logger = new Logger(OutboxRelayService.name);
  private rabbitmqConnection: any;
  private channel: any;

  constructor(private dataSource: DataSource) {
    this.connectRabbitMQ();
  }

  async connectRabbitMQ() {
    try {
      this.rabbitmqConnection = await amqp.connect('amqp://guest:guest@localhost:5672');
      this.channel = await this.rabbitmqConnection.createChannel();
      this.logger.log('Conectado ao RabbitMQ para o Outbox Relay');
    } catch (error) {
      this.logger.error('Falha ao conectar no RabbitMQ', error);
    }
  }

  // Worker que faz polling[cite: 2]
  @Cron(CronExpression.EVERY_5_SECONDS)
  async processOutbox() {
    if (!this.channel) return;

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // SELECT ... FOR UPDATE SKIP LOCKED evita que múltiplas réplicas leiam a mesma linha[cite: 2]
      const events = await queryRunner.manager
        .createQueryBuilder(OutboxEvent, 'event')
        .setLock('pessimistic_write')
        .setOnLocked('skip_locked')
        .where('event.processed = :processed', { processed: false })
        .limit(10)
        .getMany();

      if (events.length === 0) {
        await queryRunner.rollbackTransaction();
        return;
      }

      for (const event of events) {
        // Publica no RabbitMQ (Exchange pré-configurada na Fase 0)
        const exchangeName = 'pedidos.exchange';
        const routingKey = 'pedido.criado';

        const publicado = this.channel.publish(
          exchangeName,
          routingKey,
          Buffer.from(JSON.stringify(event.payload)),
          { persistent: true }
        );

        if (publicado) {
          event.processed = true;
          await queryRunner.manager.save(event);
          this.logger.log(`Evento ${event.event_id} publicado com sucesso.`);
        }
      }

      await queryRunner.commitTransaction();
    } catch (error) {
      this.logger.error('Erro processando outbox', error);
      await queryRunner.rollbackTransaction();
    } finally {
      await queryRunner.release();
    }
  }
}