import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { PedidosController } from './pedidos/pedidos.controller';
import { PedidosService } from './pedidos/pedidos.service';
import { OutboxRelayService } from './outbox-relay/outbox-relay.service';
import { Pedido } from './pedidos/entities/pedido.entity';
import { OutboxEvent } from './pedidos/entities/outbox-event.entity';

import { ProcessedEvent } from './pedidos/entities/processed-event.entity';
import { SagaConsumerService } from './pedidos/saga-consumer.service';
import { ReconciliacaoService } from './pedidos/reconciliacao.service';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: 'localhost',
      port: 5433,
      username: 'admin',
      password: 'adminpassword',
      database: 'pedidos_db',
      entities: [Pedido, OutboxEvent, ProcessedEvent],
      synchronize: true, 
    }),
    ScheduleModule.forRoot(),
  ],
  controllers: [PedidosController],
  providers: [
    PedidosService, 
    OutboxRelayService, 
    SagaConsumerService, 
    ReconciliacaoService
  ],
})
export class AppModule {}