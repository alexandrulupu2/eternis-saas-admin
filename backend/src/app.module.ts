import { Module } from '@nestjs/common';
import { CacheModule } from '@nestjs/cache-manager';
import { AppController } from './app.controller';
import { AdminMvcController } from './admin.mvc.controller';
import { PrismaService } from './prisma.service';
import { NivelServicii } from './nivel-servicii.service';
import { NIVEL_SERVICII_TOKEN } from './nivel-servicii.interface';

@Module({
  imports: [
    CacheModule.register({
      isGlobal: true,
      ttl: 60000, // 60 secunde în memorie (RAM)
      max: 100,   // maxim 100 de intrări în cache
    }),
  ],
  controllers: [AppController, AdminMvcController],
  providers: [
    PrismaService,
    {
      provide: NIVEL_SERVICII_TOKEN,
      useClass: NivelServicii,
    },
  ],
})
export class AppModule {}
