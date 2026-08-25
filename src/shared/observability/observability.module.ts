import { Module } from '@nestjs/common';

import { AppLoggerService } from './application/app-logger.service';
import { LOG_TRANSPORTS } from './domain/ports/log-transport.port';
import { ConsoleTransport } from './infrastructure/transports/console.transport';

@Module({
  providers: [
    ConsoleTransport,
    {
      provide: LOG_TRANSPORTS,
      useFactory: (console: ConsoleTransport) => [console],
      inject: [ConsoleTransport],
    },
    AppLoggerService,
  ],
  exports: [AppLoggerService],
})
export class ObservabilityModule {}
