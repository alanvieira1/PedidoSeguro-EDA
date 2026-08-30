import { OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';
export declare class SagaConsumerService implements OnModuleInit {
    private dataSource;
    private readonly logger;
    private channel;
    constructor(dataSource: DataSource);
    onModuleInit(): Promise<void>;
    private connectRabbitMQ;
    private processarEvento;
}
