import basicAuth from 'express-basic-auth';

import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/**
 * Swagger UI at `/api`, Basic-Auth protected so a deployed environment never exposes
 * its API surface unauthenticated. Add security schemes (cookies, bearer tokens, API
 * keys) here as the service gains auth mechanisms.
 */
export function setupSwagger(app: INestApplication): void {
  const userName = process.env.BASIC_AUTH_USER_FOR_SWAGGER;
  const password = process.env.BASIC_AUTH_PASS_FOR_SWAGGER;

  if (!userName || !password)
    throw new Error('BASIC_AUTH_USER_FOR_SWAGGER and BASIC_AUTH_PASS_FOR_SWAGGER must be set');

  app.use(
    '/api',
    basicAuth({
      users: { [userName]: password },
      challenge: true,
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('Backend Service API')
    .setDescription('Backend service — rename this in setup-swagger.ts')
    .setVersion('1.0')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document);
}
