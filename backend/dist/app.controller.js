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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppController = void 0;
const common_1 = require("@nestjs/common");
const nivel_servicii_interface_1 = require("./nivel-servicii.interface");
const auth_guard_1 = require("./auth.guard");
const dto_1 = require("./dto");
let AppController = class AppController {
    nivelServicii;
    constructor(nivelServicii) {
        this.nivelServicii = nivelServicii;
    }
    async login(body) {
        return this.nivelServicii.login(body.email, body.parola);
    }
    async register(body) {
        return this.nivelServicii.register(body.email, body.parola);
    }
    async getUsers() {
        return this.nivelServicii.getUsers();
    }
    async createUser(body) {
        return this.nivelServicii.createUser(body);
    }
    async updateUser(id, body) {
        return this.nivelServicii.updateUser(Number(id), body);
    }
    async addCredits(id, body) {
        return this.nivelServicii.addCredits(Number(id), body?.amount);
    }
    async deleteUser(id) {
        return this.nivelServicii.deleteUserWithHistory(Number(id));
    }
    async getPlans() {
        return this.nivelServicii.getPlans();
    }
    async updatePlan(id, body) {
        return this.nivelServicii.updatePlan(Number(id), body);
    }
    async getAdminConversii() {
        return this.nivelServicii.getAdminConversii();
    }
    async getAdminTranzactii() {
        return this.nivelServicii.getAdminTranzactii();
    }
    async getUserDashboard(id, req) {
        const requestedId = Number(id);
        if (req.user.role !== 'ADMIN' && req.user.userId !== requestedId) {
            throw new common_1.ForbiddenException('Nu poți accesa datele altui utilizator.');
        }
        return this.nivelServicii.getUserDashboard(requestedId);
    }
    async upgradeUser(body, req) {
        const targetUserId = req.user.role === 'ADMIN' ? body.userId : req.user.userId;
        return this.nivelServicii.upgradeUser(targetUserId, body.id_abonament, body.crediteExtra);
    }
    async generateAi(body, req) {
        const targetUserId = req.user.role === 'ADMIN' ? body.userId : req.user.userId;
        return this.nivelServicii.generateAi(targetUserId, body.tip_text, body.tema);
    }
    getCatalogFunerar() {
        return this.nivelServicii.getCatalogFunerar();
    }
    createProgramareUser(body) {
        return this.nivelServicii.createProgramareUser(body);
    }
    getProgramariUser(id) {
        return this.nivelServicii.getProgramariUser(Number(id));
    }
    getAllProgramariAdmin() {
        return this.nivelServicii.getAllProgramariAdmin();
    }
    updateProgramareStatus(id, body) {
        return this.nivelServicii.updateProgramareStatus(Number(id), body.status);
    }
};
exports.AppController = AppController;
__decorate([
    (0, common_1.Post)('login'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [dto_1.LoginDto]),
    __metadata("design:returntype", Promise)
], AppController.prototype, "login", null);
__decorate([
    (0, common_1.Post)('register'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [dto_1.LoginDto]),
    __metadata("design:returntype", Promise)
], AppController.prototype, "register", null);
__decorate([
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    (0, auth_guard_1.Roles)('ADMIN'),
    (0, common_1.Get)('admin/users'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AppController.prototype, "getUsers", null);
__decorate([
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    (0, auth_guard_1.Roles)('ADMIN'),
    (0, common_1.Post)('admin/users'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [dto_1.CreateUserDto]),
    __metadata("design:returntype", Promise)
], AppController.prototype, "createUser", null);
__decorate([
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    (0, auth_guard_1.Roles)('ADMIN'),
    (0, common_1.Put)('admin/users/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, dto_1.UpdateUserDto]),
    __metadata("design:returntype", Promise)
], AppController.prototype, "updateUser", null);
__decorate([
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    (0, auth_guard_1.Roles)('ADMIN'),
    (0, common_1.Post)('admin/users/:id/credits'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, dto_1.AddCreditsDto]),
    __metadata("design:returntype", Promise)
], AppController.prototype, "addCredits", null);
__decorate([
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    (0, auth_guard_1.Roles)('ADMIN'),
    (0, common_1.Delete)('admin/users/:id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AppController.prototype, "deleteUser", null);
__decorate([
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    (0, common_1.Get)('plans'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AppController.prototype, "getPlans", null);
__decorate([
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    (0, auth_guard_1.Roles)('ADMIN'),
    (0, common_1.Put)('admin/plans/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, dto_1.UpdatePlanDto]),
    __metadata("design:returntype", Promise)
], AppController.prototype, "updatePlan", null);
__decorate([
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    (0, auth_guard_1.Roles)('ADMIN'),
    (0, common_1.Get)('admin/conversii'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AppController.prototype, "getAdminConversii", null);
__decorate([
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    (0, auth_guard_1.Roles)('ADMIN'),
    (0, common_1.Get)('admin/tranzactii'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AppController.prototype, "getAdminTranzactii", null);
__decorate([
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    (0, common_1.Get)('user/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], AppController.prototype, "getUserDashboard", null);
__decorate([
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    (0, common_1.Post)('user/upgrade'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [dto_1.UpgradeUserDto, Object]),
    __metadata("design:returntype", Promise)
], AppController.prototype, "upgradeUser", null);
__decorate([
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    (0, common_1.Post)('user/generate-ai'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [dto_1.GenerateAiDto, Object]),
    __metadata("design:returntype", Promise)
], AppController.prototype, "generateAi", null);
__decorate([
    (0, common_1.Get)('funerare/catalog'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AppController.prototype, "getCatalogFunerar", null);
__decorate([
    (0, common_1.Post)('user/programare'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AppController.prototype, "createProgramareUser", null);
__decorate([
    (0, common_1.Get)('user/:id/programari'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AppController.prototype, "getProgramariUser", null);
__decorate([
    (0, common_1.Get)('admin/programari'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AppController.prototype, "getAllProgramariAdmin", null);
__decorate([
    (0, common_1.Put)('admin/programari/:id/status'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], AppController.prototype, "updateProgramareStatus", null);
exports.AppController = AppController = __decorate([
    (0, common_1.Controller)('api'),
    __param(0, (0, common_1.Inject)(nivel_servicii_interface_1.NIVEL_SERVICII_TOKEN)),
    __metadata("design:paramtypes", [Object])
], AppController);
//# sourceMappingURL=app.controller.js.map