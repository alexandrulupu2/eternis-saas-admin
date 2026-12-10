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
var NivelServicii_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.NivelServicii = void 0;
const common_1 = require("@nestjs/common");
const cache_manager_1 = require("@nestjs/cache-manager");
const prisma_service_1 = require("./prisma.service");
const auth_guard_1 = require("./auth.guard");
let NivelServicii = NivelServicii_1 = class NivelServicii {
    prisma;
    cacheManager;
    logger = new common_1.Logger(NivelServicii_1.name);
    CACHE_KEY_PLANS = 'eternis_plans_all';
    CACHE_KEY_USERS = 'eternis_users_all';
    constructor(prisma, cacheManager) {
        this.prisma = prisma;
        this.cacheManager = cacheManager;
    }
    async login(email, parola) {
        this.logger.log(`Tentativa de autentificare pentru: ${email}`);
        if (!email || !parola) {
            this.logger.warn('Autentificare esuata: campuri incomplete.');
            return { success: false, message: 'Vă rugăm să completați toate câmpurile!' };
        }
        const user = await this.prisma.utilizatori.findFirst({
            where: { email_utilizator: email },
            include: { abonamente: true },
        });
        if (!user) {
            this.logger.warn(`Autentificare esuata: email inexistent (${email}).`);
            return { success: false, message: 'Nu există niciun cont cu acest email!' };
        }
        if (user.parola_hash !== parola) {
            this.logger.warn(`Autentificare esuata: parola gresita pentru ${email}.`);
            return { success: false, message: 'Parola introdusă este incorectă!' };
        }
        this.logger.log(`Autentificare reusita: ${email} (rol: ${user.rol_utilizator})`);
        const token = (0, auth_guard_1.signAuthToken)({
            userId: user.id_utilizator,
            role: user.rol_utilizator,
            email: user.email_utilizator,
        });
        return {
            success: true,
            role: user.rol_utilizator,
            userId: user.id_utilizator,
            email: user.email_utilizator,
            token,
        };
    }
    async register(email, parola) {
        this.logger.log(`Tentativa de inregistrare cont nou: ${email}`);
        if (!email || !parola) {
            return { success: false, message: 'Completați emailul și parola!' };
        }
        const existing = await this.prisma.utilizatori.findFirst({
            where: { email_utilizator: email },
        });
        if (existing) {
            return { success: false, message: 'Există deja un cont înregistrat cu acest email!' };
        }
        const created = await this.createUser({
            email_utilizator: email,
            parola_hash: parola,
            rol_utilizator: 'USER',
            credite_disponibile: 15,
        });
        const token = (0, auth_guard_1.signAuthToken)({
            userId: created.id_utilizator,
            role: created.rol_utilizator,
            email: created.email_utilizator,
        });
        return {
            success: true,
            role: created.rol_utilizator,
            userId: created.id_utilizator,
            email: created.email_utilizator,
            token,
        };
    }
    async getUsers() {
        const cachedUsers = await this.cacheManager.get(this.CACHE_KEY_USERS);
        if (cachedUsers) {
            this.logger.log(`[CACHE HIT] Utilizatorii au fost serviti din MemoryCache (${cachedUsers.length} inregistrari)`);
            return cachedUsers;
        }
        this.logger.log('[CACHE MISS] Interogare PostgreSQL pentru lista de utilizatori...');
        const users = await this.prisma.utilizatori.findMany({
            include: { abonamente: true },
            orderBy: { id_utilizator: 'asc' },
        });
        await this.cacheManager.set(this.CACHE_KEY_USERS, users, 60000);
        return users;
    }
    async getFormattedUsersForMvc() {
        const users = await this.getUsers();
        const formattedUsers = users.map((u) => ({
            ...u,
            planName: u.abonamente ? u.abonamente.nume_plan : 'Plan Free',
        }));
        return {
            users: formattedUsers,
            totalUsers: formattedUsers.length,
        };
    }
    async getCreditsForPlan(planId) {
        const allPlans = await this.prisma.abonamente.findMany({ orderBy: { id_abonament: 'asc' } });
        const idx = allPlans.findIndex((p) => p.id_abonament === Number(planId));
        const plan = idx >= 0 ? allPlans[idx] : null;
        if (plan && Number(plan.credite_lunare) > 0) {
            return Number(plan.credite_lunare);
        }
        const fallbacks = [15, 50, 150];
        return idx >= 0 && fallbacks[idx] !== undefined ? fallbacks[idx] : 15;
    }
    async createUser(data) {
        const defaultPlan = await this.prisma.abonamente.findFirst({ orderBy: { id_abonament: 'asc' } });
        const targetPlanId = data.id_abonament
            ? Number(data.id_abonament)
            : defaultPlan
                ? defaultPlan.id_abonament
                : 1;
        const planCredits = await this.getCreditsForPlan(targetPlanId);
        const initialCredits = data.credite_disponibile !== undefined && Number(data.credite_disponibile) !== 15
            ? Number(data.credite_disponibile)
            : planCredits;
        const created = await this.prisma.utilizatori.create({
            data: {
                email_utilizator: data.email_utilizator,
                parola_hash: data.parola_hash,
                rol_utilizator: data.rol_utilizator || 'USER',
                credite_disponibile: initialCredits,
                id_abonament: targetPlanId,
            },
        });
        await this.cacheManager.del(this.CACHE_KEY_USERS);
        this.logger.log(`Utilizator nou creat (${data.email_utilizator}, plan #${targetPlanId}, ${initialCredits} credite) -> [CACHE INVALIDATE] ${this.CACHE_KEY_USERS}`);
        return created;
    }
    async updateUser(id, data) {
        const existingUser = await this.prisma.utilizatori.findUnique({ where: { id_utilizator: id } });
        const dataToUpdate = {};
        if (data.email_utilizator)
            dataToUpdate.email_utilizator = data.email_utilizator;
        if (data.parola_hash && data.parola_hash.trim() !== '')
            dataToUpdate.parola_hash = data.parola_hash;
        if (data.rol_utilizator)
            dataToUpdate.rol_utilizator = data.rol_utilizator;
        if (data.credite_disponibile !== undefined)
            dataToUpdate.credite_disponibile = Number(data.credite_disponibile);
        if (data.id_abonament !== undefined) {
            const newPlanId = Number(data.id_abonament);
            dataToUpdate.id_abonament = newPlanId;
            const planChanged = !existingUser || existingUser.id_abonament !== newPlanId;
            const creditsNotManuallyChanged = data.credite_disponibile === undefined ||
                (existingUser && Number(data.credite_disponibile) === Number(existingUser.credite_disponibile));
            if (planChanged && creditsNotManuallyChanged) {
                dataToUpdate.credite_disponibile = await this.getCreditsForPlan(newPlanId);
            }
        }
        const updated = await this.prisma.utilizatori.update({
            where: { id_utilizator: id },
            data: dataToUpdate,
            include: { abonamente: true },
        });
        await this.cacheManager.del(this.CACHE_KEY_USERS);
        this.logger.log(`Utilizator #${id} actualizat -> [CACHE INVALIDATE] ${this.CACHE_KEY_USERS}`);
        return updated;
    }
    async addCredits(id, amount) {
        const amountToAdd = Number(amount) > 0 ? Number(amount) : 10;
        const updated = await this.prisma.utilizatori.update({
            where: { id_utilizator: id },
            data: { credite_disponibile: { increment: amountToAdd } },
        });
        await this.cacheManager.del(this.CACHE_KEY_USERS);
        this.logger.log(`Adaugate +${amountToAdd} credite pentru user #${id} -> [CACHE INVALIDATE] ${this.CACHE_KEY_USERS}`);
        return updated;
    }
    async deleteUserWithHistory(id) {
        await this.prisma.conversii_ai.deleteMany({ where: { id_utilizator: id } });
        await this.prisma.tranzactii_simulate.deleteMany({ where: { id_utilizator: id } });
        const deleted = await this.prisma.utilizatori.delete({
            where: { id_utilizator: id },
        });
        await this.cacheManager.del(this.CACHE_KEY_USERS);
        this.logger.warn(`Utilizator #${id} si istoricul sau au fost sterse -> [CACHE INVALIDATE] ${this.CACHE_KEY_USERS}`);
        return deleted;
    }
    async getPlans() {
        const cachedPlans = await this.cacheManager.get(this.CACHE_KEY_PLANS);
        if (cachedPlans) {
            this.logger.log(`[CACHE HIT] Planurile de abonament au fost servite din MemoryCache (${cachedPlans.length} planuri)`);
            return cachedPlans;
        }
        this.logger.log('[CACHE MISS] Interogare PostgreSQL pentru planurile de abonament...');
        const plans = await this.prisma.abonamente.findMany({
            orderBy: { id_abonament: 'asc' },
        });
        await this.cacheManager.set(this.CACHE_KEY_PLANS, plans, 60000);
        return plans;
    }
    async updatePlan(id, data) {
        const dataToUpdate = {};
        if (data.nume_plan !== undefined)
            dataToUpdate.nume_plan = data.nume_plan;
        if (data.pret_simulat !== undefined)
            dataToUpdate.pret_simulat = Number(data.pret_simulat);
        if (data.credite_lunare !== undefined)
            dataToUpdate.credite_lunare = Number(data.credite_lunare);
        const updated = await this.prisma.abonamente.update({
            where: { id_abonament: id },
            data: dataToUpdate,
        });
        await this.cacheManager.del(this.CACHE_KEY_PLANS);
        this.logger.log(`Plan abonament #${id} actualizat -> [CACHE INVALIDATE] ${this.CACHE_KEY_PLANS}`);
        return updated;
    }
    async getAdminConversii() {
        return await this.prisma.conversii_ai.findMany({
            include: {
                utilizatori: {
                    select: { email_utilizator: true },
                },
            },
            orderBy: { id_conversie: 'desc' },
            take: 50,
        });
    }
    async getAdminTranzactii() {
        return await this.prisma.tranzactii_simulate.findMany({
            include: {
                utilizatori: {
                    select: { email_utilizator: true },
                },
                abonamente: {
                    select: { nume_plan: true },
                },
            },
            orderBy: { id_tranzactie: 'desc' },
            take: 50,
        });
    }
    async getUserDashboard(id) {
        return await this.prisma.utilizatori.findUnique({
            where: { id_utilizator: id || 2 },
            include: { abonamente: true },
        });
    }
    async upgradeUser(userId, id_abonament, crediteExtra) {
        const extra = Number(crediteExtra) || 0;
        const dataToUpdate = {
            credite_disponibile: { increment: extra },
        };
        let planPret = 0;
        if (id_abonament) {
            dataToUpdate.id_abonament = Number(id_abonament);
            const plan = await this.prisma.abonamente.findUnique({
                where: { id_abonament: Number(id_abonament) },
            });
            if (plan && plan.pret_simulat) {
                planPret = Number(plan.pret_simulat);
            }
        }
        const updated = await this.prisma.utilizatori.update({
            where: { id_utilizator: userId },
            data: dataToUpdate,
            include: { abonamente: true },
        });
        await this.prisma.tranzactii_simulate.create({
            data: {
                id_utilizator: userId,
                id_abonament: id_abonament ? Number(id_abonament) : updated.id_abonament,
                suma_simulata: planPret > 0 ? planPret : 25,
                credite_adaugate: extra,
                status_tranzactie: 'FINALIZATA',
            },
        });
        await this.cacheManager.del(this.CACHE_KEY_USERS);
        this.logger.log(`Upgrade abonament pentru user #${userId} (+${extra} credite) -> [CACHE INVALIDATE] ${this.CACHE_KEY_USERS}`);
        return {
            success: true,
            user: updated,
        };
    }
    async generateAi(userId, tip_text, tema) {
        this.logger.log(`Cerere generare AI (tip: ${tip_text}, user: #${userId}, tema: "${tema}")`);
        const user = await this.prisma.utilizatori.findUnique({
            where: { id_utilizator: userId },
        });
        if (!user || user.credite_disponibile <= 0) {
            this.logger.warn(`Generare AI blocata pentru user #${userId}: credite insuficiente.`);
            return { success: false, message: 'Credite AI insuficiente!' };
        }
        const updated = await this.prisma.utilizatori.update({
            where: { id_utilizator: userId },
            data: { credite_disponibile: { decrement: 1 } },
        });
        const texte = {
            predica: `Iubiți credincioși,\n\nAstăzi medităm asupra temei „${tema}”. În lumina învățăturii creștine, fiecare zi este un prilej de apropiere de Dumnezeu și de aproapele nostru prin rugăciune, răbdare și fapte bune.\n\nAmin.`,
            rugaciune: `Doamne, Dumnezeul nostru, Primește rugăciunea noastră pentru „${tema}”. Dăruiește-ne pace, înțelepciune și întărire sufletească în toate zilele vieții noastre.\n\nAmin.`,
            anunt: `ANUNȚ PAROHIAL — ${tema.toUpperCase()}\n\nDragi credincioși, vă aducem la cunoștință programul și detaliile organizatorice privind: ${tema}. Vă așteptăm cu drag la sfânta biserică!`,
        };
        const rezultat = texte[tip_text] ||
            `Material pastoral generat pe tema „${tema}” (${tip_text}). Binecuvântare și pace în parohia dumneavoastră!`;
        await this.prisma.conversii_ai.create({
            data: {
                id_utilizator: userId,
                tip_conversie: tip_text || 'predica',
                prompt_input: tema,
                rezultat_output: rezultat,
                credite_consumate: 1,
            },
        });
        await this.cacheManager.del(this.CACHE_KEY_USERS);
        this.logger.log(`Text AI generat cu succes pentru user #${userId}. Credite ramase: ${updated.credite_disponibile}`);
        return {
            success: true,
            rezultat,
            crediteRamase: updated.credite_disponibile,
        };
    }
};
exports.NivelServicii = NivelServicii;
exports.NivelServicii = NivelServicii = NivelServicii_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(cache_manager_1.CACHE_MANAGER)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, Object])
], NivelServicii);
//# sourceMappingURL=nivel-servicii.service.js.map