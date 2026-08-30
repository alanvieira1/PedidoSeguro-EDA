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
var ReconciliacaoService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReconciliacaoService = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const typeorm_1 = require("typeorm");
const pedido_entity_1 = require("./entities/pedido.entity");
let ReconciliacaoService = ReconciliacaoService_1 = class ReconciliacaoService {
    dataSource;
    logger = new common_1.Logger(ReconciliacaoService_1.name);
    constructor(dataSource) {
        this.dataSource = dataSource;
    }
    async verificarPedidosPresos() {
        const limiteTempo = new Date();
        limiteTempo.setMinutes(limiteTempo.getMinutes() - 15);
        const pedidosPresos = await this.dataSource.getRepository(pedido_entity_1.Pedido).find({
            where: {
                status: 'criado',
                criado_em: (0, typeorm_1.LessThan)(limiteTempo),
            },
        });
        if (pedidosPresos.length > 0) {
            this.logger.error(`ALERTA: ${pedidosPresos.length} pedidos estão parados no status 'criado' há mais de 15 minutos!`);
        }
    }
};
exports.ReconciliacaoService = ReconciliacaoService;
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_MINUTE),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ReconciliacaoService.prototype, "verificarPedidosPresos", null);
exports.ReconciliacaoService = ReconciliacaoService = ReconciliacaoService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [typeorm_1.DataSource])
], ReconciliacaoService);
//# sourceMappingURL=reconciliacao.service.js.map