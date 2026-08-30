import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import * as amqp from 'amqplib';
import { v4 as uuidv4 } from 'uuid';
import { ProcessedEvent } from './entities/processed-event.entity';
import { Produto } from './entities/produto.entity';
import { PagamentoAprovado, EstoqueReservado, EstoqueIndisponivel } from '../../../shared/events';

@Injectable()
export class EstoqueService implements OnModuleInit {
  private readonly logger = new Logger(EstoqueService.name);
  private channel: amqp.Channel;

  constructor(private dataSource: DataSource) {}

  async onModuleInit() {
    await this.connectRabbitMQ();
  }

  private async connectRabbitMQ() {
    try {
      const connection = await amqp.connect('amqp://guest:guest@localhost:5672');
      this.channel = await connection.createChannel();
      
      const queue = 'estoque.pagamento_aprovado';
      
      this.channel.consume(queue, async (msg) => {
        if (msg) await this.processarEstoque(msg);
      });
      this.logger.log('Aguardando mensagens na fila estoque.pagamento_aprovado');
    } catch (error) {
      this.logger.error('Erro ao conectar no RabbitMQ', error);
    }
  }

  private async processarEstoque(msg: amqp.ConsumeMessage) {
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
        this.logger.warn(`Evento ${eventId} já processado. Ignorando.`);
        this.channel.ack(msg);
        await queryRunner.rollbackTransaction();
        return;
      }

      const produtosIds = payload.itens.map((i: any) => i.produto_id);
      const produtosNoBanco = await queryRunner.manager.find(Produto, {
        where: { id: In(produtosIds) },
        lock: { mode: 'pessimistic_write' }
      });

      let temEstoque = true;
      const itensFaltantes = [];

      for (const itemPedido of payload.itens) {
        const produto = produtosNoBanco.find(p => p.id === itemPedido.produto_id);
        if (!produto || produto.quantidade < itemPedido.quantidade) {
          temEstoque = false;
          itensFaltantes.push(itemPedido);
        }
      }

      const novoEventId = uuidv4();
      const exchange = 'pedidos.exchange';
      let routingKey = '';
      let eventoPublicacao: any;

      if (temEstoque) {
        for (const itemPedido of payload.itens) {
          const produto = produtosNoBanco.find(p => p.id === itemPedido.produto_id);
          produto.quantidade -= itemPedido.quantidade;
          await queryRunner.manager.save(produto);
        }
        
        routingKey = 'estoque.reservado';
        eventoPublicacao = {
          event_id: novoEventId, timestamp: new Date().toISOString(),
          pedido_id: payload.pedido_id, itens_reservados: payload.itens,
        } as EstoqueReservado;
      } else {
        routingKey = 'estoque.indisponivel';
        eventoPublicacao = {
          event_id: novoEventId, timestamp: new Date().toISOString(),
          pedido_id: payload.pedido_id, itens_faltantes: itensFaltantes,
        } as EstoqueIndisponivel;
      }

      await queryRunner.manager.save(queryRunner.manager.create(ProcessedEvent, { event_id: eventId }));
      this.channel.publish(exchange, routingKey, Buffer.from(JSON.stringify(eventoPublicacao)), { persistent: true });

      await queryRunner.commitTransaction();
      this.channel.ack(msg);
      this.logger.log(`Estoque do pedido ${payload.pedido_id}: ${temEstoque ? 'RESERVADO' : 'INDISPONÍVEL'}`);

    } catch (error) {
      this.logger.error(`Erro sistêmico processando evento ${eventId}`, error);
      await queryRunner.rollbackTransaction();
      this.channel.nack(msg, false, false); 
    } finally {
      await queryRunner.release();
    }
  }
}