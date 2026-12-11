import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Delete,
  Inject,
  UseGuards,
  Req,
  ForbiddenException,
} from '@nestjs/common';
import { NIVEL_SERVICII_TOKEN } from './nivel-servicii.interface';
import type { INivelServicii } from './nivel-servicii.interface';
import { AuthGuard, Roles } from './auth.guard';
import {
  AddCreditsDto,
  CreateUserDto,
  GenerateAiDto,
  LoginDto,
  UpdatePlanDto,
  UpdateUserDto,
  UpgradeUserDto,
} from './dto';

@Controller('api')
export class AppController {
  constructor(@Inject(NIVEL_SERVICII_TOKEN) private readonly nivelServicii: INivelServicii) {}

    @Post('login')
  async login(@Body() body: LoginDto) {
    return this.nivelServicii.login(body.email, body.parola);
  }

  @Post('register')
  async register(@Body() body: LoginDto) {
    return this.nivelServicii.register(body.email, body.parola);
  }

  // ==================== ADMIN: UTILIZATORI (DOAR ADMIN) ====================
  @UseGuards(AuthGuard)
  @Roles('ADMIN')
  @Get('admin/users')
  async getUsers() {
    return this.nivelServicii.getUsers();
  }

  @UseGuards(AuthGuard)
  @Roles('ADMIN')
  @Post('admin/users')
  async createUser(@Body() body: CreateUserDto) {
    return this.nivelServicii.createUser(body);
  }

  @UseGuards(AuthGuard)
  @Roles('ADMIN')
  @Put('admin/users/:id')
  async updateUser(@Param('id') id: string, @Body() body: UpdateUserDto) {
    return this.nivelServicii.updateUser(Number(id), body);
  }

  @UseGuards(AuthGuard)
  @Roles('ADMIN')
  @Post('admin/users/:id/credits')
  async addCredits(@Param('id') id: string, @Body() body: AddCreditsDto) {
    return this.nivelServicii.addCredits(Number(id), body?.amount);
  }

  @UseGuards(AuthGuard)
  @Roles('ADMIN')
  @Delete('admin/users/:id')
  async deleteUser(@Param('id') id: string) {
    return this.nivelServicii.deleteUserWithHistory(Number(id));
  }

  // ==================== PLANURI ABONAMENT ====================
  @UseGuards(AuthGuard)
  @Get('plans')
  async getPlans() {
    return this.nivelServicii.getPlans();
  }

  @UseGuards(AuthGuard)
  @Roles('ADMIN')
  @Put('admin/plans/:id')
  async updatePlan(@Param('id') id: string, @Body() body: UpdatePlanDto) {
    return this.nivelServicii.updatePlan(Number(id), body);
  }

  // ==================== ADMIN: ISTORIC AI & TRANZACTII (DOAR ADMIN) ====================
  @UseGuards(AuthGuard)
  @Roles('ADMIN')
  @Get('admin/conversii')
  async getAdminConversii() {
    return this.nivelServicii.getAdminConversii();
  }

  @UseGuards(AuthGuard)
  @Roles('ADMIN')
  @Get('admin/tranzactii')
  async getAdminTranzactii() {
    return this.nivelServicii.getAdminTranzactii();
  }

  // ==================== USER DASHBOARD & AI (DOAR UTILIZATORUL LOGAT) ====================
  @UseGuards(AuthGuard)
  @Get('user/:id')
  async getUserDashboard(@Param('id') id: string, @Req() req: any) {
    const requestedId = Number(id);
    if (req.user.role !== 'ADMIN' && req.user.userId !== requestedId) {
      throw new ForbiddenException('Nu poți accesa datele altui utilizator.');
    }
    return this.nivelServicii.getUserDashboard(requestedId);
  }

  @UseGuards(AuthGuard)
  @Post('user/upgrade')
  async upgradeUser(@Body() body: UpgradeUserDto, @Req() req: any) {
    const targetUserId = req.user.role === 'ADMIN' ? body.userId : req.user.userId;
    return this.nivelServicii.upgradeUser(targetUserId, body.id_abonament, body.crediteExtra);
  }

  @UseGuards(AuthGuard)
  @Post('user/generate-ai')
  async generateAi(@Body() body: GenerateAiDto, @Req() req: any) {
    const targetUserId = req.user.role === 'ADMIN' ? body.userId : req.user.userId;
    return this.nivelServicii.generateAi(targetUserId, body.tip_text, body.tema);
  }
  @Get('funerare/catalog')
  getCatalogFunerar() {
    return this.nivelServicii.getCatalogFunerar();
  }

  @Post('user/programare')
  createProgramareUser(@Body() body: any) {
    return this.nivelServicii.createProgramareUser(body);
  }

  @Get('user/:id/programari')
  getProgramariUser(@Param('id') id: string) {
    return this.nivelServicii.getProgramariUser(Number(id));
  }

  @Get('admin/programari')
  getAllProgramariAdmin() {
    return this.nivelServicii.getAllProgramariAdmin();
  }

  @Put('admin/programari/:id/status')
  updateProgramareStatus(@Param('id') id: string, @Body() body: { status: string }) {
    return this.nivelServicii.updateProgramareStatus(Number(id), body.status);
  }

}
