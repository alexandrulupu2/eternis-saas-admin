import type { Cache } from 'cache-manager';
import { PrismaService } from './prisma.service';
import { INivelServicii } from './nivel-servicii.interface';
export declare class NivelServicii implements INivelServicii {
    private readonly prisma;
    private readonly cacheManager;
    private readonly logger;
    private readonly CACHE_KEY_PLANS;
    private readonly CACHE_KEY_USERS;
    constructor(prisma: PrismaService, cacheManager: Cache);
    login(email: string, parola: string): Promise<{
        success: boolean;
        message: string;
        role?: undefined;
        userId?: undefined;
        email?: undefined;
        token?: undefined;
    } | {
        success: boolean;
        role: string;
        userId: number;
        email: string;
        token: string;
        message?: undefined;
    }>;
    register(email: string, parola: string): Promise<{
        success: boolean;
        message: string;
        role?: undefined;
        userId?: undefined;
        email?: undefined;
        token?: undefined;
    } | {
        success: boolean;
        role: string;
        userId: number;
        email: string;
        token: string;
        message?: undefined;
    }>;
    getUsers(): Promise<any[]>;
    getFormattedUsersForMvc(): Promise<{
        users: any[];
        totalUsers: number;
    }>;
    private getCreditsForPlan;
    createUser(data: {
        email_utilizator: string;
        parola_hash: string;
        rol_utilizator?: string;
        credite_disponibile?: number | string;
        id_abonament?: number;
    }): Promise<{
        email_utilizator: string;
        parola_hash: string;
        rol_utilizator: string;
        credite_disponibile: number;
        id_abonament: number;
        id_utilizator: number;
        id_client: number | null;
        data_creare: Date;
    }>;
    updateUser(id: number, data: {
        email_utilizator?: string;
        parola_hash?: string;
        rol_utilizator?: string;
        credite_disponibile?: number;
        id_abonament?: number;
    }): Promise<{
        abonamente: {
            id_abonament: number;
            nume_plan: string;
            pret_simulat: import("@prisma/client/runtime/library").Decimal;
            credite_lunare: number;
        };
    } & {
        email_utilizator: string;
        parola_hash: string;
        rol_utilizator: string;
        credite_disponibile: number;
        id_abonament: number;
        id_utilizator: number;
        id_client: number | null;
        data_creare: Date;
    }>;
    addCredits(id: number, amount?: number | string): Promise<{
        email_utilizator: string;
        parola_hash: string;
        rol_utilizator: string;
        credite_disponibile: number;
        id_abonament: number;
        id_utilizator: number;
        id_client: number | null;
        data_creare: Date;
    }>;
    deleteUserWithHistory(id: number): Promise<{
        email_utilizator: string;
        parola_hash: string;
        rol_utilizator: string;
        credite_disponibile: number;
        id_abonament: number;
        id_utilizator: number;
        id_client: number | null;
        data_creare: Date;
    }>;
    getPlans(): Promise<any[]>;
    updatePlan(id: number, data: {
        nume_plan?: string;
        pret_simulat?: number;
        credite_lunare?: number;
    }): Promise<{
        id_abonament: number;
        nume_plan: string;
        pret_simulat: import("@prisma/client/runtime/library").Decimal;
        credite_lunare: number;
    }>;
    getAdminConversii(): Promise<({
        utilizatori: {
            email_utilizator: string;
        };
    } & {
        id_utilizator: number;
        id_conversie: number;
        id_decedat: number | null;
        tip_conversie: string;
        prompt_input: string;
        rezultat_output: string;
        credite_consumate: number;
        data_conversie: Date;
    })[]>;
    getAdminTranzactii(): Promise<({
        abonamente: {
            nume_plan: string;
        };
        utilizatori: {
            email_utilizator: string;
        };
    } & {
        id_abonament: number;
        id_utilizator: number;
        id_tranzactie: number;
        suma_simulata: import("@prisma/client/runtime/library").Decimal;
        credite_adaugate: number;
        status_tranzactie: string;
        data_tranzactie: Date;
    })[]>;
    getUserDashboard(id: number): Promise<({
        abonamente: {
            id_abonament: number;
            nume_plan: string;
            pret_simulat: import("@prisma/client/runtime/library").Decimal;
            credite_lunare: number;
        };
    } & {
        email_utilizator: string;
        parola_hash: string;
        rol_utilizator: string;
        credite_disponibile: number;
        id_abonament: number;
        id_utilizator: number;
        id_client: number | null;
        data_creare: Date;
    }) | null>;
    upgradeUser(userId: number, id_abonament: number | undefined, crediteExtra: number): Promise<{
        success: boolean;
        user: {
            abonamente: {
                id_abonament: number;
                nume_plan: string;
                pret_simulat: import("@prisma/client/runtime/library").Decimal;
                credite_lunare: number;
            };
        } & {
            email_utilizator: string;
            parola_hash: string;
            rol_utilizator: string;
            credite_disponibile: number;
            id_abonament: number;
            id_utilizator: number;
            id_client: number | null;
            data_creare: Date;
        };
    }>;
    generateAi(userId: number, tip_text: string, tema: string): Promise<{
        success: boolean;
        message: string;
        type?: undefined;
        rezultat?: undefined;
        imageUrl?: undefined;
        crediteRamase?: undefined;
    } | {
        success: boolean;
        type: string;
        rezultat: string;
        imageUrl: string | null;
        crediteRamase: number;
        message?: undefined;
    }>;
}
