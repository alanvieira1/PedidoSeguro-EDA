import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificacaoService } from './notificacao/notificacao.service';
import { ProcessedEvent } from './notificacao/entities/processed-event.entity';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: 'localhost',
      port: 5432,
      username: 'admin',
      password: 'adminpassword',
      database: 'notificacao_db', 
      entities: [ProcessedEvent],
      synchronize: true,
    }),
  ],
  providers: [NotificacaoService],
})
export class AppModule {}