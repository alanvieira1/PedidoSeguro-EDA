import { Controller, Post, Body, Get, Param } from '@nestjs/common';
import { PedidosService } from './pedidos.service';

@Controller('pedidos')
export class PedidosController {
  constructor(private readonly pedidosService: PedidosService) {}

  // POST /pedidos — valida e persiste pedido + itens[cite: 2]
  @Post()
  async criar(@Body() body: { itens: any[]; valor_total: number }) {
    return this.pedidosService.criarPedido(body.itens, body.valor_total);
  }

  // Endpoint de consulta de status (GET /pedidos/:id)[cite: 2]
  @Get(':id')
  async buscar(@Param('id') id: string) {
    return this.pedidosService.buscarPedidoPorId(id);
  }

  @Get()
  async listarTodos() {
    return this.pedidosService.listarPedidos();
  }
}