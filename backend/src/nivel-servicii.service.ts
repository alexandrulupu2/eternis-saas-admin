import { Injectable, Inject, Logger } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { PrismaService } from './prisma.service';
import { INivelServicii } from './nivel-servicii.interface';
import { signAuthToken } from './auth.guard';

@Injectable()
export class NivelServicii implements INivelServicii {
  private readonly logger = new Logger(NivelServicii.name);
  private readonly CACHE_KEY_PLANS = 'eternis_plans_all';
  private readonly CACHE_KEY_USERS = 'eternis_users_all';

  constructor(
    private readonly prisma: PrismaService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
  ) {}

  // ==================== AUTENTIFICARE ====================
  async login(email: string, parola: string) {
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
    const token = signAuthToken({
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

    async register(email: string, parola: string) {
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
    const token = signAuthToken({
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

  // ==================== UTILIZATORI (CU MEMORY CACHE) ====================
  async getUsers() {
    const cachedUsers = await this.cacheManager.get<any[]>(this.CACHE_KEY_USERS);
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

  private async getCreditsForPlan(planId: number): Promise<number> {
    const allPlans = await this.prisma.abonamente.findMany({ orderBy: { id_abonament: 'asc' } });
    const idx = allPlans.findIndex((p) => p.id_abonament === Number(planId));
    const plan = idx >= 0 ? allPlans[idx] : null;
    if (plan && Number(plan.credite_lunare) > 0) {
      return Number(plan.credite_lunare);
    }
    const fallbacks = [15, 50, 150];
    return idx >= 0 && fallbacks[idx] !== undefined ? fallbacks[idx] : 15;
  }

  async createUser(data: {
    email_utilizator: string;
    parola_hash: string;
    rol_utilizator?: string;
    credite_disponibile?: number | string;
    id_abonament?: number;
  }) {
    const defaultPlan = await this.prisma.abonamente.findFirst({ orderBy: { id_abonament: 'asc' } });
    const targetPlanId = data.id_abonament
      ? Number(data.id_abonament)
      : defaultPlan
      ? defaultPlan.id_abonament
      : 1;
    const planCredits = await this.getCreditsForPlan(targetPlanId);
    const initialCredits =
      data.credite_disponibile !== undefined && Number(data.credite_disponibile) !== 15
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

  async updateUser(
    id: number,
    data: {
      email_utilizator?: string;
      parola_hash?: string;
      rol_utilizator?: string;
      credite_disponibile?: number;
      id_abonament?: number;
    },
  ) {
    const existingUser = await this.prisma.utilizatori.findUnique({ where: { id_utilizator: id } });
    const dataToUpdate: any = {};
    if (data.email_utilizator) dataToUpdate.email_utilizator = data.email_utilizator;
    if (data.parola_hash && data.parola_hash.trim() !== '') dataToUpdate.parola_hash = data.parola_hash;
    if (data.rol_utilizator) dataToUpdate.rol_utilizator = data.rol_utilizator;
    if (data.credite_disponibile !== undefined) dataToUpdate.credite_disponibile = Number(data.credite_disponibile);

    if (data.id_abonament !== undefined) {
      const newPlanId = Number(data.id_abonament);
      dataToUpdate.id_abonament = newPlanId;
      const planChanged = !existingUser || existingUser.id_abonament !== newPlanId;
      const creditsNotManuallyChanged =
        data.credite_disponibile === undefined ||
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

  async addCredits(id: number, amount?: number | string) {
    const amountToAdd = Number(amount) > 0 ? Number(amount) : 10;
    const updated = await this.prisma.utilizatori.update({
      where: { id_utilizator: id },
      data: { credite_disponibile: { increment: amountToAdd } },
    });

    await this.cacheManager.del(this.CACHE_KEY_USERS);
    this.logger.log(`Adaugate +${amountToAdd} credite pentru user #${id} -> [CACHE INVALIDATE] ${this.CACHE_KEY_USERS}`);
    return updated;
  }

  async deleteUserWithHistory(id: number) {
    await this.prisma.conversii_ai.deleteMany({ where: { id_utilizator: id } });
    await this.prisma.tranzactii_simulate.deleteMany({ where: { id_utilizator: id } });
    const deleted = await this.prisma.utilizatori.delete({
      where: { id_utilizator: id },
    });

    await this.cacheManager.del(this.CACHE_KEY_USERS);
    this.logger.warn(`Utilizator #${id} si istoricul sau au fost sterse -> [CACHE INVALIDATE] ${this.CACHE_KEY_USERS}`);
    return deleted;
  }

  // ==================== PLANURI ABONAMENT (CU MEMORY CACHE) ====================
  async getPlans() {
    const cachedPlans = await this.cacheManager.get<any[]>(this.CACHE_KEY_PLANS);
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

  async updatePlan(
    id: number,
    data: { nume_plan?: string; pret_simulat?: number; credite_lunare?: number },
  ) {
    const dataToUpdate: any = {};
    if (data.nume_plan !== undefined) dataToUpdate.nume_plan = data.nume_plan;
    if (data.pret_simulat !== undefined) dataToUpdate.pret_simulat = Number(data.pret_simulat);
    if (data.credite_lunare !== undefined) dataToUpdate.credite_lunare = Number(data.credite_lunare);

    const updated = await this.prisma.abonamente.update({
      where: { id_abonament: id },
      data: dataToUpdate,
    });

    await this.cacheManager.del(this.CACHE_KEY_PLANS);
    this.logger.log(`Plan abonament #${id} actualizat -> [CACHE INVALIDATE] ${this.CACHE_KEY_PLANS}`);
    return updated;
  }

  // ==================== ISTORIC AI & TRANZACTII ====================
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

  // ==================== USER DASHBOARD & GENERARE AI ====================
  async getUserDashboard(id: number) {
    return await this.prisma.utilizatori.findUnique({
      where: { id_utilizator: id || 2 },
      include: { abonamente: true },
    });
  }

  async upgradeUser(userId: number, id_abonament: number | undefined, crediteExtra: number) {
    const extra = Number(crediteExtra) || 0;
    const dataToUpdate: any = {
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

  async generateAi(userId: number, tip_text: string, tema: string) {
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

    const texte: Record<string, string> = {
      predica: `Iubiți credincioși,\n\nAstăzi medităm asupra temei „${tema}”. În lumina învățăturii creștine, fiecare zi este un prilej de apropiere de Dumnezeu și de aproapele nostru prin rugăciune, răbdare și fapte bune.\n\nAmin.`,
      rugaciune: `Doamne, Dumnezeul nostru, Primește rugăciunea noastră pentru „${tema}”. Dăruiește-ne pace, înțelepciune și întărire sufletească în toate zilele vieții noastre.\n\nAmin.`,
      anunt: `ANUNȚ PAROHIAL — ${tema.toUpperCase()}\n\nDragi credincioși, vă aducem la cunoștință programul și detaliile organizatorice privind: ${tema}. Vă așteptăm cu drag la sfânta biserică!`,
    };

    const rezultat =
      texte[tip_text] ||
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
}


