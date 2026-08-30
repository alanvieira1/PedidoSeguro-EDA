import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DataSource, LessThan } from 'typeorm';
import { Pedido } from './entities/pedido.entity';

@Injectable()
export class ReconciliacaoService {
  private readonly logger = new Logger(ReconciliacaoService.name);

  constructor(private dataSource: DataSource) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async verificarPedidosPresos() {
    const limiteTempo = new Date();
    limiteTempo.setMinutes(limiteTempo.getMinutes() - 15); // N = 15 minutos[cite: 3]

    const pedidosPresos = await this.dataSource.getRepository(Pedido).find({
      where: {
        status: 'criado',
        criado_em: LessThan(limiteTempo),
      },
    });

    if (pedidosPresos.length > 0) {
      this.logger.error(`ALERTA: ${pedidosPresos.length} pedidos estão parados no status 'criado' há mais de 15 minutos!`);
    }
  }
}