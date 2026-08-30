import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { Pedido } from './entities/pedido.entity';
import { OutboxEvent } from './entities/outbox-event.entity';

@Injectable()
export class PedidosService {
  constructor(private dataSource: DataSource) {}

  async criarPedido(itens: any[], valorTotal: number) {
    const queryRunner = this.dataSource.createQueryRunner();
    
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const pedido = new Pedido();
      pedido.itens = itens;
      pedido.valor_total = valorTotal;
      const pedidoSalvo = await queryRunner.manager.save(pedido);

      const outboxEvent = new OutboxEvent();
      outboxEvent.event_id = uuidv4();
      outboxEvent.aggregate_type = 'pedido';
      outboxEvent.aggregate_id = pedidoSalvo.id;
      outboxEvent.event_type = 'PedidoCriado';
      outboxEvent.payload = {
        event_id: outboxEvent.event_id,
        timestamp: new Date().toISOString(),
        pedido_id: pedidoSalvo.id,
        itens: pedidoSalvo.itens,
        valor_total: pedidoSalvo.valor_total,
      };

      await queryRunner.manager.save(outboxEvent);

      await queryRunner.commitTransaction();

      return pedidoSalvo;
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  async buscarPedidoPorId(id: string) {
    const pedido = await this.dataSource.getRepository(Pedido).findOneBy({ id });
    if (!pedido) throw new NotFoundException('Pedido não encontrado');
    return pedido;
  }

  async listarPedidos() {
    return this.dataSource.getRepository(Pedido).find({
      order: { criado_em: 'DESC' }
    });
  }
}