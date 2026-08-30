import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import * as amqp from 'amqplib';
import { v4 as uuidv4 } from 'uuid';
import { ProcessedEvent } from './entities/processed-event.entity';
// Importa os contratos da pasta compartilhada na raiz do monorepo
import { PedidoCriado, PagamentoAprovado, PagamentoRecusado } from '../../../shared/events';

@Injectable()
export class PagamentoService implements OnModuleInit {
  private readonly logger = new Logger(PagamentoService.name);
  private channel: amqp.Channel;

  constructor(private dataSource: DataSource) {}

  async onModuleInit() {
    await this.connectRabbitMQ();
  }

  private async connectRabbitMQ() {
    try {
      const connection = await amqp.connect('amqp://guest:guest@localhost:5672');
      this.channel = await connection.createChannel();
      
      const queue = 'pagamento.pedido_criado';
      
      this.channel.consume(queue, async (msg) => {
        if (msg) await this.processarPagamento(msg);
      });
      this.logger.log('Aguardando mensagens na fila pagamento.pedido_criado');
      const queueEstorno = 'pagamento.estoque_indisponivel';
    this.channel.consume(queueEstorno, async (msg) => {
    if (msg) await this.processarEstorno(msg);
     });
    this.logger.log('Aguardando mensagens de compensação em pagamento.estoque_indisponivel');
    } catch (error) {
      this.logger.error('Erro ao conectar no RabbitMQ', error);
    }
  }

  private async processarEstorno(msg: amqp.ConsumeMessage) {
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
        this.channel.ack(msg);
        await queryRunner.rollbackTransaction();
        return;
      }

      // Regra de Negócio de Compensação (Simulada)[cite: 3]
      this.logger.warn(`COMPENSAÇÃO: Executando estorno para o pedido ${payload.pedido_id} devido à falta de estoque.`);
      // Aqui haveria uma chamada para a API do Gateway de Pagamento (Stripe, Pagar.me, etc)

      await queryRunner.manager.save(queryRunner.manager.create(ProcessedEvent, { event_id: eventId }));

      await queryRunner.commitTransaction();
      this.channel.ack(msg);
    } catch (error) {
      this.logger.error(`Erro ao processar estorno do evento ${eventId}`, error);
      await queryRunner.rollbackTransaction();
      this.channel.nack(msg, false, false); 
    } finally {
      await queryRunner.release();
    }
  }

  private async processarPagamento(msg: amqp.ConsumeMessage) {
    // 1. Decodifica usando a tipagem correta
    const payload: PedidoCriado = JSON.parse(msg.content.toString());
    const eventId = payload.event_id;
    
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // 2. Checagem de Idempotência bloqueante
      const eventoProcessado = await queryRunner.manager.findOne(ProcessedEvent, {
        where: { event_id: eventId },
        lock: { mode: 'pessimistic_write' }
      });

      if (eventoProcessado) {
        this.logger.warn(`Evento ${eventId} já processado. Ignorando e removendo da fila.`);
        this.channel.ack(msg);
        await queryRunner.rollbackTransaction();
        return;
      }

      // 3. Regra de Negócio com tipagens restritas
      const aprovado = payload.valor_total <= 10000;
      const novoEventId = uuidv4();
      
      const exchange = 'pedidos.exchange';
      const routingKey = aprovado ? 'pagamento.aprovado' : 'pagamento.recusado';
      
      let eventoPublicacao: PagamentoAprovado | PagamentoRecusado;

      if (aprovado) {
        eventoPublicacao = {
          event_id: novoEventId,
          timestamp: new Date().toISOString(),
          pedido_id: payload.pedido_id,
          transacao_id: uuidv4(),
        } as PagamentoAprovado;
      } else {
        eventoPublicacao = {
          event_id: novoEventId,
          timestamp: new Date().toISOString(),
          pedido_id: payload.pedido_id,
          motivo: 'Saldo insuficiente ou limite excedido',
        } as PagamentoRecusado;
      }

      // 4. Marca como processado
      const registroIdempotencia = new ProcessedEvent();
      registroIdempotencia.event_id = eventId;
      await queryRunner.manager.save(registroIdempotencia);

      // 5. Publica e finaliza
      this.channel.publish(
        exchange,
        routingKey,
        Buffer.from(JSON.stringify(eventoPublicacao)),
        { persistent: true }
      );

      await queryRunner.commitTransaction();
      this.channel.ack(msg);
      
      this.logger.log(`Pagamento do pedido ${payload.pedido_id}: ${aprovado ? 'APROVADO' : 'RECUSADO'}`);

    } catch (error) {
      this.logger.error(`Erro ao processar evento ${eventId || 'desconhecido'}`, error);
      await queryRunner.rollbackTransaction();
      
      // Lógica de Retry e DLQ
      const MAX_RETRIES = 3;
      const headers = msg.properties.headers || {};
      const retryCount = headers['x-retry-count'] ? headers['x-retry-count'] + 1 : 1;

      if (retryCount <= MAX_RETRIES) {
        this.logger.warn(`Tentativa ${retryCount} de ${MAX_RETRIES}. Enviando para fila de retry (espera de 10s)...`);
        
        // Publica manualmente na exchange de retry com o header incrementado
        this.channel.publish(
          'pagamento.retry.exchange',
          'pagamento.retry',
          msg.content,
          { 
            persistent: true,
            headers: { ...headers, 'x-retry-count': retryCount }
          }
        );
        // Remove a mensagem original da fila principal
        this.channel.ack(msg);
      } else {
        this.logger.error(`Máximo de tentativas excedido (${MAX_RETRIES}). Movendo para a DLQ!`);
        
        // Roteia para a Dead Letter Queue final
        this.channel.publish(
          'pagamento.dlq.exchange',
          'pagamento.dlq',
          msg.content,
          { persistent: true, headers: { ...headers, error: error.message } }
        );
        this.channel.ack(msg);
      }
    } finally {
      await queryRunner.release();
    }
  }
}