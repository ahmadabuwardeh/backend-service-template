import 'dotenv/config';

import type { Request, Response } from 'express';
import helmet from 'helmet';

import { ValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';

import { AppModule } from './app.module';
import { getCorsConfig } from './shared/cors/cors.config';
import { AppLoggerService } from './shared/observability/application/app-logger.service';
import { requestIdMiddleware } from './shared/request-context/request-id.middleware';
import { setupSwagger } from './shared/swagger/setup-swagger';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true });

  const appLogger = app.get(AppLoggerService);
  app.useLogger(appLogger);

  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  // First, so every response carries the request's ID (errors and CORS preflights
  // included) and everything after it runs inside the request's context.
  app.use(requestIdMiddleware);
  app.use(helmet());
  app.enableCors(getCorsConfig());

  // whitelist + forbidNonWhitelisted: unknown body keys are a 400, never silently
  // dropped; transform: true is what makes @Type(() => Date/Number) DTOs work.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  app.getHttpAdapter().get('/health', (_req: Request, res: Response) => {
    res.status(200).send('OK');
  });

  setupSwagger(app);

  const port = process.env.APP_PORT ?? 3000;
  await app.listen(port);
  appLogger.log(`Application running on: ${await app.getUrl()}`, 'Bootstrap');
  appLogger.log(`Swagger docs at: ${await app.getUrl()}/api`, 'Bootstrap');
}

void bootstrap();
