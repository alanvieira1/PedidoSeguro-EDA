import { Entity, PrimaryColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('outbox_events')
export class OutboxEvent {
  @PrimaryColumn('uuid')
  event_id: string; 

  @Column()
  aggregate_type: string; // ex: 'pedido'

  @Column()
  aggregate_id: string;

  @Column()
  event_type: string; 

  @Column('jsonb')
  payload: any;

  @Column({ default: false })
  processed: boolean; 
  
  @CreateDateColumn()
  created_at: Date;
}