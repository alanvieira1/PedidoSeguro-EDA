"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PedidosService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("typeorm");
const uuid_1 = require("uuid");
const pedido_entity_1 = require("./entities/pedido.entity");
const outbox_event_entity_1 = require("./entities/outbox-event.entity");
let PedidosService = class PedidosService {
    dataSource;
    constructor(dataSource) {
        this.dataSource = dataSource;
    }
    async criarPedido(itens, valorTotal) {
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        try {
            const pedido = new pedido_entity_1.Pedido();
            pedido.itens = itens;
            pedido.valor_total = valorTotal;
            const pedidoSalvo = await queryRunner.manager.save(pedido);
            const outboxEvent = new outbox_event_entity_1.OutboxEvent();
            outboxEvent.event_id = (0, uuid_1.v4)();
            outboxEvent.aggregate_type = 'pedido';
            outboxEvent.aggregate_id = pedidoSalvo.id;
            outboxEvent.event_type = 'PedidoCriado';
            outboxEvent.payload = {
                event_id: outboxEvent.event_id,
                timestamp: new Date().toISOString(),
                pedido_id: pedidoSalvo.id,
                itens: pedidoSalvo.itens,
                valor_total: pedidoSalvo.valor_total,
            };
            await queryRunner.manager.save(outboxEvent);
            await queryRunner.commitTransaction();
            return pedidoSalvo;
        }
        catch (err) {
            await queryRunner.rollbackTransaction();
            throw err;
        }
        finally {
            await queryRunner.release();
        }
    }
    async buscarPedidoPorId(id) {
        const pedido = await this.dataSource.getRepository(pedido_entity_1.Pedido).findOneBy({ id });
        if (!pedido)
            throw new common_1.NotFoundException('Pedido não encontrado');
        return pedido;
    }
    async listarPedidos() {
        return this.dataSource.getRepository(pedido_entity_1.Pedido).find({
            order: { criado_em: 'DESC' }
        });
    }
};
exports.PedidosService = PedidosService;
exports.PedidosService = PedidosService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [typeorm_1.DataSource])
], PedidosService);
//# sourceMappingURL=pedidos.service.js.map