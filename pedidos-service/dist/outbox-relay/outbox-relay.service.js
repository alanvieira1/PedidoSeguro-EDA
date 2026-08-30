"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var OutboxRelayService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.OutboxRelayService = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const typeorm_1 = require("typeorm");
const amqp = __importStar(require("amqplib"));
const outbox_event_entity_1 = require("../pedidos/entities/outbox-event.entity");
let OutboxRelayService = OutboxRelayService_1 = class OutboxRelayService {
    dataSource;
    logger = new common_1.Logger(OutboxRelayService_1.name);
    rabbitmqConnection;
    channel;
    constructor(dataSource) {
        this.dataSource = dataSource;
        this.connectRabbitMQ();
    }
    async connectRabbitMQ() {
        try {
            this.rabbitmqConnection = await amqp.connect('amqp://guest:guest@localhost:5672');
            this.channel = await this.rabbitmqConnection.createChannel();
            this.logger.log('Conectado ao RabbitMQ para o Outbox Relay');
        }
        catch (error) {
            this.logger.error('Falha ao conectar no RabbitMQ', error);
        }
    }
    async processOutbox() {
        if (!this.channel)
            return;
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        try {
            const events = await queryRunner.manager
                .createQueryBuilder(outbox_event_entity_1.OutboxEvent, 'event')
                .setLock('pessimistic_write')
                .setOnLocked('skip_locked')
                .where('event.processed = :processed', { processed: false })
                .limit(10)
                .getMany();
            if (events.length === 0) {
                await queryRunner.rollbackTransaction();
                return;
            }
            for (const event of events) {
                const exchangeName = 'pedidos.exchange';
                const routingKey = 'pedido.criado';
                const publicado = this.channel.publish(exchangeName, routingKey, Buffer.from(JSON.stringify(event.payload)), { persistent: true });
                if (publicado) {
                    event.processed = true;
                    await queryRunner.manager.save(event);
                    this.logger.log(`Evento ${event.event_id} publicado com sucesso.`);
                }
            }
            await queryRunner.commitTransaction();
        }
        catch (error) {
            this.logger.error('Erro processando outbox', error);
            await queryRunner.rollbackTransaction();
        }
        finally {
            await queryRunner.release();
        }
    }
};
exports.OutboxRelayService = OutboxRelayService;
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_5_SECONDS),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], OutboxRelayService.prototype, "processOutbox", null);
exports.OutboxRelayService = OutboxRelayService = OutboxRelayService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [typeorm_1.DataSource])
], OutboxRelayService);
//# sourceMappingURL=outbox-relay.service.js.map