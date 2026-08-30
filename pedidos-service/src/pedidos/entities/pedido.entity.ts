import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('pedidos')
export class Pedido {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('jsonb')
  itens: Array<{ produto_id: string; quantidade: number; preco: number }>;

  @Column('decimal')
  valor_total: number;

  @Column({ default: 'criado' })
  status: string; // criado, confirmado, cancelado

  @CreateDateColumn()
  criado_em: Date;
}