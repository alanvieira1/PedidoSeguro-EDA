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
var SagaConsumerService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SagaConsumerService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("typeorm");
const amqp = __importStar(require("amqplib"));
const uuid_1 = require("uuid");
const pedido_entity_1 = require("./entities/pedido.entity");
const processed_event_entity_1 = require("./entities/processed-event.entity");
const outbox_event_entity_1 = require("./entities/outbox-event.entity");
let SagaConsumerService = SagaConsumerService_1 = class SagaConsumerService {
    dataSource;
    logger = new common_1.Logger(SagaConsumerService_1.name);
    channel;
    constructor(dataSource) {
        this.dataSource = dataSource;
    }
    async onModuleInit() {
        await this.connectRabbitMQ();
    }
    async connectRabbitMQ() {
        try {
            const connection = await amqp.connect('amqp://guest:guest@localhost:5672');
            this.channel = await connection.createChannel();
            const filas = [
                'pedidos.estoque_reservado',
                'pedidos.pagamento_recusado',
                'pedidos.estoque_indisponivel'
            ];
            for (const fila of filas) {
                this.channel.consume(fila, async (msg) => {
                    if (msg)
                        await this.processarEvento(msg, fila);
                });
                this.logger.log(`Aguardando mensagens na fila ${fila}`);
            }
        }
        catch (error) {
            this.logger.error('Erro ao conectar no RabbitMQ', error);
        }
    }
    async processarEvento(msg, fila) {
        const payload = JSON.parse(msg.content.toString());
        const eventId = payload.event_id;
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        try {
            const eventoProcessado = await queryRunner.manager.findOne(processed_event_entity_1.ProcessedEvent, {
                where: { event_id: eventId },
                lock: { mode: 'pessimistic_write' }
            });
            if (eventoProcessado) {
                this.channel.ack(msg);
                await queryRunner.rollbackTransaction();
                return;
            }
            const pedido = await queryRunner.manager.findOne(pedido_entity_1.Pedido, {
                where: { id: payload.pedido_id },
                lock: { mode: 'pessimistic_write' }
            });
            if (!pedido) {
                throw new Error(`Pedido ${payload.pedido_id} não encontrado`);
            }
            let novoStatus = pedido.status;
            let tipoEventoTerminal = '';
            let payloadTerminal = { event_id: (0, uuid_1.v4)(), timestamp: new Date().toISOString(), pedido_id: pedido.id };
            if (fila === 'pedidos.estoque_reservado') {
                novoStatus = 'confirmado';
                tipoEventoTerminal = 'PedidoConfirmado';
            }
            else if (fila === 'pedidos.pagamento_recusado' || fila === 'pedidos.estoque_indisponivel') {
                novoStatus = 'cancelado';
                tipoEventoTerminal = 'PedidoCancelado';
                payloadTerminal.motivo = fila === 'pedidos.pagamento_recusado' ? payload.motivo : 'Estoque indisponível após pagamento';
            }
            pedido.status = novoStatus;
            await queryRunner.manager.save(pedido);
            const outboxEvent = new outbox_event_entity_1.OutboxEvent();
            outboxEvent.event_id = payloadTerminal.event_id;
            outboxEvent.aggregate_type = 'pedido';
            outboxEvent.aggregate_id = pedido.id;
            outboxEvent.event_type = tipoEventoTerminal;
            outboxEvent.payload = payloadTerminal;
            await queryRunner.manager.save(outboxEvent);
            await queryRunner.manager.save(queryRunner.manager.create(processed_event_entity_1.ProcessedEvent, { event_id: eventId }));
            await queryRunner.commitTransaction();
            this.channel.ack(msg);
            this.logger.log(`Pedido ${pedido.id} atualizado para ${novoStatus}`);
        }
        catch (error) {
            this.logger.error(`Erro processando fechamento do evento ${eventId}`, error);
            await queryRunner.rollbackTransaction();
            this.channel.nack(msg, false, false);
        }
        finally {
            await queryRunner.release();
        }
    }
};
exports.SagaConsumerService = SagaConsumerService;
exports.SagaConsumerService = SagaConsumerService = SagaConsumerService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [typeorm_1.DataSource])
], SagaConsumerService);
//# sourceMappingURL=saga-consumer.service.js.map