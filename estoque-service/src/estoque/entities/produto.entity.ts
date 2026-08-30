import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity('produtos')
export class Produto {
  @PrimaryColumn('uuid')
  id: string;

  @Column('int')
  quantidade: number;
}