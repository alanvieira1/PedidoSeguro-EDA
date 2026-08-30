import { DataSource } from 'typeorm';
export declare class OutboxRelayService {
    private dataSource;
    private readonly logger;
    private rabbitmqConnection;
    private channel;
    constructor(dataSource: DataSource);
    connectRabbitMQ(): Promise<void>;
    processOutbox(): Promise<void>;
}
