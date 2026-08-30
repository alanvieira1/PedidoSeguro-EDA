"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const schedule_1 = require("@nestjs/schedule");
const pedidos_controller_1 = require("./pedidos/pedidos.controller");
const pedidos_service_1 = require("./pedidos/pedidos.service");
const outbox_relay_service_1 = require("./outbox-relay/outbox-relay.service");
const pedido_entity_1 = require("./pedidos/entities/pedido.entity");
const outbox_event_entity_1 = require("./pedidos/entities/outbox-event.entity");
const processed_event_entity_1 = require("./pedidos/entities/processed-event.entity");
const saga_consumer_service_1 = require("./pedidos/saga-consumer.service");
const reconciliacao_service_1 = require("./pedidos/reconciliacao.service");
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [
            typeorm_1.TypeOrmModule.forRoot({
                type: 'postgres',
                host: 'localhost',
                port: 5433,
                username: 'admin',
                password: 'adminpassword',
                database: 'pedidos_db',
                entities: [pedido_entity_1.Pedido, outbox_event_entity_1.OutboxEvent, processed_event_entity_1.ProcessedEvent],
                synchronize: true,
            }),
            schedule_1.ScheduleModule.forRoot(),
        ],
        controllers: [pedidos_controller_1.PedidosController],
        providers: [
            pedidos_service_1.PedidosService,
            outbox_relay_service_1.OutboxRelayService,
            saga_consumer_service_1.SagaConsumerService,
            reconciliacao_service_1.ReconciliacaoService
        ],
    })
], AppModule);
//# sourceMappingURL=app.module.js.map