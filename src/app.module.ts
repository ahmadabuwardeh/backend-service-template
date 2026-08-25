import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';

import { ExampleContextModule } from './example-context/example-context.module';
import { ObservabilityModule } from './shared/observability/observability.module';

/**
 * One import per bounded context. Cross-BC dependencies are module imports plus an
 * exported port token — never a deep import into another BC's folders.
 */
@Module({
  imports: [
    ObservabilityModule,
    SequelizeModule.forRoot({
      dialect: 'postgres',
      host: process.env.DB_HOST ?? 'localhost',
      port: Number(process.env.DB_PORT ?? 5432),
      username: process.env.DB_USER ?? 'postgres',
      password: process.env.DB_PASS ?? 'postgres',
      database: process.env.DB_NAME ?? 'service_local',
      autoLoadModels: true,
      // Schema management belongs to migrations, never to sync — see
      // docs/new-bounded-context.md for the migration step.
      synchronize: false,
      logging: false,
      pool: {
        max: Number(process.env.DB_POOL_SIZE ?? 5),
        acquire: Number(process.env.DB_ACQUIRE ?? 15000),
        idle: Number(process.env.DB_IDLE_TIME ?? 2000),
      },
    }),
    ExampleContextModule,
  ],
})
export class AppModule {}
