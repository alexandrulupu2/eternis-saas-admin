import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Logger, ValidationPipe } from '@nestjs/common';
import { join } from 'path';
import { AppModule } from './app.module';
import { LoggingInterceptor } from './logging.interceptor';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.enableCors();

  // Interceptor global pentru logarea tuturor request-urilor HTTP si a timpului de raspuns
  app.useGlobalInterceptors(new LoggingInterceptor());

  // Validare și transformare automată pentru toate DTO-urile
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // Configurare MVC (Model-View-Controller) pentru panoul Admin
  app.setBaseViewsDir(join(__dirname, '..', 'views'));
  app.setViewEngine('hbs');

  await app.listen(3001);
  logger.log('Backend NestJS Eternis ruleaza pe http://localhost:3001 (MVC Admin pe /admin + REST API pe /api)');
}
bootstrap();

