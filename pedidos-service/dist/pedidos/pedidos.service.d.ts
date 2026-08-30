import { DataSource } from 'typeorm';
import { Pedido } from './entities/pedido.entity';
export declare class PedidosService {
    private dataSource;
    constructor(dataSource: DataSource);
    criarPedido(itens: any[], valorTotal: number): Promise<Pedido>;
    buscarPedidoPorId(id: string): Promise<Pedido>;
    listarPedidos(): Promise<Pedido[]>;
}
