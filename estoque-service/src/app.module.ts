import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EstoqueService } from './estoque/estoque.service';
import { ProcessedEvent } from './estoque/entities/processed-event.entity';
import { Produto } from './estoque/entities/produto.entity';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: 'localhost',
      port: 5432,
      username: 'admin',
      password: 'adminpassword',
      database: 'estoque_db',
      entities: [ProcessedEvent, Produto],
      synchronize: true,
    }),
  ],
  providers: [EstoqueService],
})
export class AppModule {}