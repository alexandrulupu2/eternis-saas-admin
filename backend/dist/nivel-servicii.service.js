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
        const isImage = tip_text === 'imagine';
        const cost = isImage ? 2 : 1;
        this.logger.log(`Cerere generare AI (${isImage ? 'IMAGINE' : 'TEXT'}, tip: ${tip_text}, user: #${userId}, tema: "${tema}")`);
        const user = await this.prisma.utilizatori.findUnique({
            where: { id_utilizator: userId },
        });
        if (!user || user.credite_disponibile < cost) {
            this.logger.warn(`Generare AI blocata pentru user #${userId}: credite insuficiente (necesar ${cost}).`);
            return { success: false, message: `Credite AI insuficiente! Ai nevoie de minim ${cost} ${cost === 1 ? 'credit' : 'credite'}.` };
        }
        const geminiKey = process.env.GEMINI_API_KEY;
        const openaiKey = process.env.OPENAI_API_KEY;
        let rezultat = '';
        let imageUrl = null;
        if (isImage) {
            const hfToken = process.env.HF_TOKEN;
            if (hfToken && hfToken.startsWith('hf_')) {
                try {
                    const resp = await fetch('https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell', {
                        method: 'POST',
                        headers: {
                            Authorization: `Bearer ${hfToken}`,
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            inputs: `Orthodox Christian sacred art, golden light, dignified serene atmosphere, ${tema}, masterpiece, 4k`,
                        }),
                    });
                    if (resp.ok) {
                        const arrayBuf = await resp.arrayBuffer();
                        const base64 = Buffer.from(arrayBuf).toString('base64');
                        const mime = resp.headers.get('content-type') || 'image/jpeg';
                        imageUrl = `data:${mime};base64,${base64}`;
                        rezultat = imageUrl;
                    }
                    else {
                        this.logger.warn(`HF Image status: ${resp.status}`);
                    }
                }
                catch (err) {
                    this.logger.warn(`HF Image API fallback: ${err}`);
                }
            }
            if (!imageUrl && geminiKey && geminiKey.startsWith('AIza')) {
                try {
                    const svgPrompt = `Creeaza un cod SVG artistic, detaliat si solemn (width="1024" height="640" viewBox="0 0 1024 640") pe fundal inchis (#09090b) cu accente aurii (#d4af37, #fef08a) si elemente grafice specifice temei: "${tema}". Foloseste gradiente, raze de lumina, elemente simbolice desenate din forme SVG (biserica, lumanari, cruce, porumbei, flori, vitralii sau ce cere tema) si un titlu scurt fara diacritice. Returneaza STRICT doar codul <svg ...>...</svg>, fara markdown.`;
                    const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            contents: [{ parts: [{ text: svgPrompt }] }],
                        }),
                    });
                    const data = await resp.json();
                    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
                    const svgMatch = rawText.match(/<svg[\s\S]*?<\/svg>/i);
                    if (svgMatch) {
                        imageUrl = `data:image/svg+xml;base64,${Buffer.from(svgMatch[0], 'utf8').toString('base64')}`;
                        rezultat = imageUrl;
                    }
                }
                catch (err) {
                    this.logger.warn(`Gemini SVG fallback: ${err}`);
                }
            }
            if (!imageUrl) {
                const safeTitle = (tema || 'Ilustratie Parohiala')
                    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
                    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                    .slice(0, 60);
                const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="640" viewBox="0 0 1024 640">
  <defs>
    <radialGradient id="glow" cx="50%" cy="38%" r="55%">
      <stop offset="0%" stop-color="#fef08a" stop-opacity="0.45"/>
      <stop offset="55%" stop-color="#d4af37" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="#09090b" stop-opacity="1"/>
    </radialGradient>
    <linearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fef08a"/>
      <stop offset="50%" stop-color="#d4af37"/>
      <stop offset="100%" stop-color="#aa7c11"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="640" fill="#09090b"/>
  <rect width="1024" height="640" fill="url(#glow)"/>
  <rect x="28" y="28" width="968" height="584" rx="24" fill="none" stroke="url(#gold)" stroke-width="3"/>
  <g transform="translate(512, 225)">
    <circle cx="0" cy="0" r="95" fill="none" stroke="#d4af37" stroke-opacity="0.35" stroke-width="2"/>
    <rect x="-10" y="-75" width="20" height="150" rx="4" fill="url(#gold)"/>
    <rect x="-48" y="-32" width="96" height="18" rx="4" fill="url(#gold)"/>
    <rect x="-26" y="-54" width="52" height="10" rx="3" fill="url(#gold)"/>
  </g>
  <text x="512" y="385" text-anchor="middle" fill="#d4af37" font-family="Georgia, serif" font-size="16" letter-spacing="6" font-weight="bold">ETERNIS - ARTA SACRA SI PAROHIALA</text>
  <text x="512" y="445" text-anchor="middle" fill="#fef08a" font-family="Georgia, serif" font-size="34" font-weight="bold">${safeTitle}</text>
  <text x="512" y="515" text-anchor="middle" fill="#a1a1aa" font-family="Arial, sans-serif" font-size="15">Generat automat prin Eternis AI Studio</text>
</svg>`;
                imageUrl = `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
                rezultat = imageUrl;
            }
        }
        else {
            const promptRo = tip_text === 'necrolog'
                ? `Scrie un cuv?nt de r?mas bun / necrolog cre?tin ortodox profund, respectuos ?i plin de m?ng?iere ?n limba rom?n? despre: ${tema}.`
                : tip_text === 'anunt'
                    ? `Scrie un anun? parohial clar, cald ?i bine structurat ?n limba rom?n? pentru credincio?i despre: ${tema}.`
                    : `Scrie o predic? duminical? / cuv?nt de ?nv???tur? cre?tin ortodox ?n limba rom?n?, cald? ?i profund?, pe tema: ${tema}.`;
            if (geminiKey && geminiKey.startsWith('AIza')) {
                try {
                    const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            contents: [{ parts: [{ text: promptRo }] }],
                        }),
                    });
                    const data = await resp.json();
                    const aiText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
                    if (aiText)
                        rezultat = aiText.trim();
                }
                catch (err) {
                    this.logger.warn(`Gemini Text API fallback: ${err}`);
                }
            }
            if (!rezultat && openaiKey && openaiKey.startsWith('sk-')) {
                try {
                    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${openaiKey}`,
                        },
                        body: JSON.stringify({
                            model: 'gpt-4o-mini',
                            messages: [{ role: 'user', content: promptRo }],
                        }),
                    });
                    const data = await resp.json();
                    const aiText = data?.choices?.[0]?.message?.content;
                    if (aiText)
                        rezultat = aiText.trim();
                }
                catch (err) {
                    this.logger.warn(`OpenAI Text API fallback: ${err}`);
                }
            }
            if (!rezultat) {
                const texte = {
                    predica: `Iubi?i credincio?i,\n\nAst?zi ne oprim cu luare-aminte asupra cuv?ntului ?i ?nv???turii despre ?${tema}?. ?n lumina Sfintei Evanghelii, fiecare ?ncercare ?i fiecare bucurie a vie?ii devin trepte de apropiere de Dumnezeu prin rug?ciune, r?bdare ?i dragoste fa?? de aproapele.\n\nS? p?str?m ?n inimile noastre aceast? lumin? ?i s? o m?rturisim prin fapte bune ?n fiecare zi.\n\nAmin.`,
                    necrolog: `CUV?NT DE R?MAS BUN ?I M?NG?IERE\n\nCu ad?nc? durere ?n suflet, dar cu n?dejdea ?nvierii ?i a vie?ii ve?nice, ne lu?m r?mas bun de la cel/cea ce a fost ?${tema}?. R?m?ne ?n amintirea familiei ?i a comunit??ii noastre ca un chip al bl?nde?ii, al credin?ei ?i al jertfelniciei.\n\nDumnezeu s?-l/s?-o odihneasc? ?n pace, ?n lumina ?mp?r??iei Sale! Ve?nic? pomenire!`,
                    anunt: `ANUN? PAROHIAL ? ${tema.toUpperCase()}\n\nDragi credincio?i, v? aducem la cuno?tin?? programul ?i detaliile privind: ${tema}. V? a?tept?m cu drag la sf?nta biseric? pentru a fi ?mpreun? ?n rug?ciune ?i comuniune parohial?!\n\nBinecuv?ntare ?i pace tuturor!`,
                };
                rezultat = texte[tip_text] || `Material pastoral generat pe tema ?${tema}?. Binecuv?ntare ?i pace!`;
            }
        }
        const updated = await this.prisma.utilizatori.update({
            where: { id_utilizator: userId },
            data: { credite_disponibile: { decrement: cost } },
        });
        await this.prisma.conversii_ai.create({
            data: {
                id_utilizator: userId,
                tip_conversie: isImage ? 'imagine_ai' : (tip_text || 'predica'),
                prompt_input: tema,
                rezultat_output: isImage ? '[Imagine AI Generat?]' : rezultat,
                credite_consumate: cost,
            },
        });
        await this.cacheManager.del(this.CACHE_KEY_USERS);
        this.logger.log(`Continut AI generat cu succes pentru user #${userId}. Credite ramase: ${updated.credite_disponibile}`);
        return {
            success: true,
            type: isImage ? 'image' : 'text',
            rezultat,
            imageUrl,
            crediteRamase: updated.credite_disponibile,
        };
    }
    async getCatalogFunerar() {
        let orase = await this.prisma.oras.findMany({
            include: { cimitir: { include: { parcele: true } } },
        });
        const existingCimitire = await this.prisma.cimitir.count();
        if (existingCimitire === 0) {
            const orasNou = await this.prisma.oras.create({
                data: {
                    nume_oras: 'Suceava',
                    judet: 'Suceava',
                    cimitir: {
                        create: [
                            {
                                locuri_vacante: 45,
                                adresa: 'Cimitirul Pacea — Str. Parcului nr. 12',
                                parcele: {
                                    create: [
                                        { numar_parcela: 'Parcela A - Centrală', capacitate: 20 },
                                        { numar_parcela: 'Parcela B - Nord', capacitate: 25 },
                                    ],
                                },
                            },
                            {
                                locuri_vacante: 30,
                                adresa: 'Cimitirul Sf. Dumitru — Str. Cetății nr. 4',
                                parcele: {
                                    create: [{ numar_parcela: 'Parcela S1', capacitate: 30 }],
                                },
                            },
                        ],
                    },
                },
                include: { cimitir: { include: { parcele: true } } },
            });
            orase = [orasNou];
        }
        let servicii = await this.prisma.servicii.findMany();
        if (servicii.length === 0) {
            await this.prisma.servicii.createMany({
                data: [
                    { nume_serviciu: 'Slujbă de înmormântare și rânduială bisericească', pret_serviciu: 500 },
                    { nume_serviciu: 'Pregătire loc de veci și săpat groapă', pret_serviciu: 750 },
                    { nume_serviciu: 'Transport funerar și coroană comemorativă', pret_serviciu: 450 },
                    { nume_serviciu: 'Pomenire (Parastas la 40 de zile)', pret_serviciu: 350 },
                ],
            });
            servicii = await this.prisma.servicii.findMany();
        }
        const cimitire = await this.prisma.cimitir.findMany({
            include: { oras: true, parcele: true },
        });
        return { orase, cimitire, servicii };
    }
    async createProgramareUser(body) {
        const userId = Number(body.userId);
        const user = await this.prisma.utilizatori.findUnique({
            where: { id_utilizator: userId },
        });
        if (!user)
            return { success: false, message: 'Utilizator negăsit.' };
        let clientId = user.id_client;
        if (clientId) {
            await this.prisma.clienti.update({
                where: { id_client: clientId },
                data: {
                    nume_client: body.nume_client || 'Aparținător',
                    prenume_client: body.prenume_client || '',
                    telefon_client: body.telefon_client || null,
                    email_client: user.email_utilizator,
                    adresa_client: body.adresa_client || null,
                },
            });
        }
        else {
            const clientNou = await this.prisma.clienti.create({
                data: {
                    nume_client: body.nume_client || 'Aparținător',
                    prenume_client: body.prenume_client || '',
                    telefon_client: body.telefon_client || null,
                    email_client: user.email_utilizator,
                    adresa_client: body.adresa_client || null,
                },
            });
            clientId = clientNou.id_client;
            await this.prisma.utilizatori.update({
                where: { id_utilizator: userId },
                data: { id_client: clientId },
            });
        }
        const decedat = await this.prisma.decedati.create({
            data: {
                nume_decedat: body.nume_decedat,
                prenume_decedat: body.prenume_decedat,
                data_nastere_decedat: body.data_nastere_decedat ? new Date(body.data_nastere_decedat) : null,
                data_deces: new Date(body.data_deces),
                id_client: clientId,
            },
        });
        const serviciiIds = Array.isArray(body.serviciiIds)
            ? body.serviciiIds.map((id) => Number(id))
            : [];
        const programare = await this.prisma.programari.create({
            data: {
                id_client: clientId,
                id_decedat: decedat.id_decedat,
                id_cimitir: Number(body.id_cimitir),
                data_programare: new Date(),
                data_inmormantare: new Date(body.data_inmormantare),
                observatii: body.observatii || null,
                programari_servicii: serviciiIds.length
                    ? {
                        create: serviciiIds.map((id_serviciu) => ({ id_serviciu })),
                    }
                    : undefined,
            },
            include: {
                decedati: true,
                cimitir: { include: { oras: true } },
                programari_servicii: { include: { servicii: true } },
            },
        });
        return { success: true, programare };
    }
    async getProgramariUser(userId) {
        const user = await this.prisma.utilizatori.findUnique({
            where: { id_utilizator: userId },
        });
        if (!user?.id_client)
            return [];
        return this.prisma.programari.findMany({
            where: { id_client: user.id_client },
            orderBy: { id_programare: 'desc' },
            include: {
                decedati: true,
                cimitir: { include: { oras: true } },
                programari_servicii: { include: { servicii: true } },
            },
        });
    }
    async getAllProgramariAdmin() {
        return this.prisma.programari.findMany({
            orderBy: { id_programare: 'desc' },
            include: {
                clienti: true,
                decedati: true,
                cimitir: { include: { oras: true, parcele: true } },
                programari_servicii: { include: { servicii: true } },
            },
        });
    }
    async updateProgramareStatus(idProgramare, status) {
        return this.prisma.programari.update({
            where: { id_programare: idProgramare },
            data: { status },
        });
    }
};
exports.NivelServicii = NivelServicii;
exports.NivelServicii = NivelServicii = NivelServicii_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(cache_manager_1.CACHE_MANAGER)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, Object])
], NivelServicii);
//# sourceMappingURL=nivel-servicii.service.js.map