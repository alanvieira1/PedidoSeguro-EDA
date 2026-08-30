import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PagamentoService } from './pagamento/pagamento.service';
import { ProcessedEvent } from './pagamento/entities/processed-event.entity';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: 'localhost',
      port: 5432,
      username: 'admin',
      password: 'adminpassword',
      database: 'pagamento_db',
      entities: [ProcessedEvent],
      synchronize: true, 
    }),
  ],
  providers: [PagamentoService],
})
export class AppModule {}