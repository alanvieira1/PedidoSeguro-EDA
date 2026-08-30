import { PedidosService } from './pedidos.service';
export declare class PedidosController {
    private readonly pedidosService;
    constructor(pedidosService: PedidosService);
    criar(body: {
        itens: any[];
        valor_total: number;
    }): Promise<import("./entities/pedido.entity").Pedido>;
    buscar(id: string): Promise<import("./entities/pedido.entity").Pedido>;
    listarTodos(): Promise<import("./entities/pedido.entity").Pedido[]>;
}
