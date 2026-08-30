import { DataSource } from 'typeorm';
export declare class ReconciliacaoService {
    private dataSource;
    private readonly logger;
    constructor(dataSource: DataSource);
    verificarPedidosPresos(): Promise<void>;
}
