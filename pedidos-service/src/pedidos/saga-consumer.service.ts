import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import * as amqp from 'amqplib';
import { v4 as uuidv4 } from 'uuid';
import { Pedido } from './entities/pedido.entity';
import { ProcessedEvent } from './entities/processed-event.entity';
import { OutboxEvent } from './entities/outbox-event.entity';

@Injectable()
export class SagaConsumerService implements OnModuleInit {
  private readonly logger = new Logger(SagaConsumerService.name);
  private channel: amqp.Channel;

  constructor(private dataSource: DataSource) {}

  async onModuleInit() {
    await this.connectRabbitMQ();
  }

  private async connectRabbitMQ() {
    try {
      const connection = await amqp.connect('amqp://guest:guest@localhost:5672');
      this.channel = await connection.createChannel();
      
      // Filas que o serviço de pedidos precisará escutar
      const filas = [
        'pedidos.estoque_reservado',
        'pedidos.pagamento_recusado',
        'pedidos.estoque_indisponivel'
      ];

      for (const fila of filas) {
        this.channel.consume(fila, async (msg) => {
          if (msg) await this.processarEvento(msg, fila);
        });
        this.logger.log(`Aguardando mensagens na fila ${fila}`);
      }
    } catch (error) {
      this.logger.error('Erro ao conectar no RabbitMQ', error);
    }
  }

  private async processarEvento(msg: amqp.ConsumeMessage, fila: string) {
    const payload = JSON.parse(msg.content.toString());
    const eventId = payload.event_id;
    
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // 1. Checagem de Idempotência
      const eventoProcessado = await queryRunner.manager.findOne(ProcessedEvent, {
        where: { event_id: eventId },
        lock: { mode: 'pessimistic_write' }
      });

      if (eventoProcessado) {
        this.channel.ack(msg);
        await queryRunner.rollbackTransaction();
        return;
      }

      // 2. Busca o pedido para atualizar
      const pedido = await queryRunner.manager.findOne(Pedido, {
        where: { id: payload.pedido_id },
        lock: { mode: 'pessimistic_write' }
      });

      if (!pedido) {
        throw new Error(`Pedido ${payload.pedido_id} não encontrado`);
      }

      // 3. Lógica de fechamento da saga
      let novoStatus = pedido.status;
      let tipoEventoTerminal = '';
      let payloadTerminal: any = { event_id: uuidv4(), timestamp: new Date().toISOString(), pedido_id: pedido.id };

      if (fila === 'pedidos.estoque_reservado') {
        novoStatus = 'confirmado';
        tipoEventoTerminal = 'PedidoConfirmado';
      } else if (fila === 'pedidos.pagamento_recusado' || fila === 'pedidos.estoque_indisponivel') {
        novoStatus = 'cancelado';
        tipoEventoTerminal = 'PedidoCancelado';
        payloadTerminal.motivo = fila === 'pedidos.pagamento_recusado' ? payload.motivo : 'Estoque indisponível após pagamento';
      }

      // 4. Salva o novo status
      pedido.status = novoStatus;
      await queryRunner.manager.save(pedido);

      // 5. Gera o evento terminal no Outbox
      const outboxEvent = new OutboxEvent();
      outboxEvent.event_id = payloadTerminal.event_id;
      outboxEvent.aggregate_type = 'pedido';
      outboxEvent.aggregate_id = pedido.id;
      outboxEvent.event_type = tipoEventoTerminal;
      outboxEvent.payload = payloadTerminal;
      await queryRunner.manager.save(outboxEvent);

      // 6. Registra idempotência
      await queryRunner.manager.save(queryRunner.manager.create(ProcessedEvent, { event_id: eventId }));

      await queryRunner.commitTransaction();
      this.channel.ack(msg);
      this.logger.log(`Pedido ${pedido.id} atualizado para ${novoStatus}`);

    } catch (error) {
      this.logger.error(`Erro processando fechamento do evento ${eventId}`, error);
      await queryRunner.rollbackTransaction();
      this.channel.nack(msg, false, false); 
    } finally {
      await queryRunner.release();
    }
  }
}