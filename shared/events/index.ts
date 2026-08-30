export interface BaseEvent {
  event_id: string; 
  timestamp: string;
}

export interface PedidoCriado extends BaseEvent {
  pedido_id: string;
  itens: Array<{ produto_id: string; quantidade: number; preco: number }>;
  valor_total: number;
}

export interface PagamentoAprovado extends BaseEvent {
  pedido_id: string;
  transacao_id: string;
}

export interface PagamentoRecusado extends BaseEvent {
  pedido_id: string;
  motivo: string;
}

export interface EstoqueReservado extends BaseEvent {
  pedido_id: string;
  itens_reservados: Array<{ produto_id: string; quantidade: number }>;
}

export interface EstoqueIndisponivel extends BaseEvent {
  pedido_id: string;
  itens_faltantes: Array<{ produto_id: string; quantidade: number }>;
}

export interface PedidoConfirmado extends BaseEvent {
  pedido_id: string;
}

export interface PedidoCancelado extends BaseEvent {
  pedido_id: string;
  motivo: string;
}