export declare class Pedido {
    id: string;
    itens: Array<{
        produto_id: string;
        quantidade: number;
        preco: number;
    }>;
    valor_total: number;
    status: string;
    criado_em: Date;
}
