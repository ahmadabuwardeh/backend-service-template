/**
 * E2E for request IDs, through what the unit specs cannot see: Nest's body parsing, its
 * exception handling and 404s, the real cors middleware, and Nest's loggers writing
 * through AppLoggerService, whose output this spec captures with a transport of its own.
 *
 * Request IDs are shared infrastructure, not a BC, so this spec brings its own probe
 * controller, which stands in for any route: it logs while handling a request and
 * reports the request ID it sees.
 */
import { Body, Controller, Get, Logger, Post } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';

import { getCorsConfig } from 'src/shared/cors/cors.config';
import { AppLoggerService } from 'src/shared/observability/application/app-logger.service';
import {
  LOG_TRANSPORTS,
  LogTransport,
} from 'src/shared/observability/domain/ports/log-transport.port';
import { LogEntry } from 'src/shared/observability/domain/value-objects/log-entry.interface';
import { LogLevel } from 'src/shared/observability/domain/value-objects/log-level.enum';
import { ObservabilityModule } from 'src/shared/observability/observability.module';
import { currentRequestId } from 'src/shared/request-context/request-context.util';
import {
  REQUEST_ID_HEADER,
  requestIdMiddleware,
} from 'src/shared/request-context/request-id.middleware';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ALLOWED_ORIGIN = 'http://localhost:3000';

// Resolves on a later turn of the event loop, as a database call would.
const nextTurn = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

interface ProbeBody {
  note: string;
}

interface ProbeResponse {
  requestId: string | undefined;
  note?: string;
}

@Controller('probe')
class ProbeController {
  private readonly logger = new Logger(ProbeController.name);

  @Get()
  async read(): Promise<ProbeResponse> {
    this.logger.log('probe received');
    await nextTurn();
    this.logger.log('probe answered');
    return { requestId: currentRequestId() };
  }

  @Post()
  async write(@Body() body: ProbeBody): Promise<ProbeResponse> {
    await nextTurn();
    return { requestId: currentRequestId(), note: body.note };
  }

  @Get('fail')
  fail(): never {
    throw new Error('probe failure');
  }
}

describe('Request IDs (e2e)', () => {
  const entries: LogEntry[] = [];
  const capture: LogTransport = {
    send: (entry) => {
      entries.push(entry);
    },
  };
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ObservabilityModule],
      controllers: [ProbeController],
    })
      .overrideProvider(LOG_TRANSPORTS)
      .useValue([capture])
      .compile();

    app = moduleRef.createNestApplication();

    // As in src/main.ts: AppLoggerService is Nest's logger, and the middleware comes
    // first, before CORS and Nest's body parsing.
    app.useLogger(app.get(AppLoggerService));
    app.use(requestIdMiddleware);
    app.enableCors(getCorsConfig());

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    entries.length = 0;
  });

  it('GET should return a generated x-request-id when the request carries none', async () => {
    // Act
    const response = await request(app.getHttpServer()).get('/probe').expect(200);

    // Assert
    expect(response.headers[REQUEST_ID_HEADER]).toMatch(UUID_V4);
    expect(response.body).toEqual({ requestId: response.headers[REQUEST_ID_HEADER] });
  });

  it('GET should return the incoming x-request-id when it is usable', async () => {
    // Act
    const response = await request(app.getHttpServer())
      .get('/probe')
      .set(REQUEST_ID_HEADER, 'trace-0001')
      .expect(200);

    // Assert
    expect(response.headers[REQUEST_ID_HEADER]).toBe('trace-0001');
    expect(response.body).toEqual({ requestId: 'trace-0001' });
  });

  it('GET should return a generated x-request-id when the incoming one is not usable', async () => {
    // Act
    const response = await request(app.getHttpServer())
      .get('/probe')
      .set(REQUEST_ID_HEADER, 'trace 0001')
      .expect(200);

    // Assert
    expect(response.headers[REQUEST_ID_HEADER]).toMatch(UUID_V4);
    expect(response.body).toEqual({ requestId: response.headers[REQUEST_ID_HEADER] });
  });

  it('POST should keep the request ID when the handler runs after body parsing', async () => {
    // Act
    const response = await request(app.getHttpServer())
      .post('/probe')
      .set(REQUEST_ID_HEADER, 'trace-0002')
      .send({ note: 'parsed' })
      .expect(201);

    // Assert
    expect(response.body).toEqual({ requestId: 'trace-0002', note: 'parsed' });
  });

  it('GET should keep each request ID to its own request when requests overlap', async () => {
    // Act
    const [first, second, third] = await Promise.all(
      ['trace-a', 'trace-b', 'trace-c'].map((requestId) =>
        request(app.getHttpServer()).get('/probe').set(REQUEST_ID_HEADER, requestId),
      ),
    );

    // Assert
    expect([first.body, second.body, third.body]).toEqual([
      { requestId: 'trace-a' },
      { requestId: 'trace-b' },
      { requestId: 'trace-c' },
    ]);
  });

  it('GET should stamp the request ID on every line the handler logs', async () => {
    // Act
    await request(app.getHttpServer())
      .get('/probe')
      .set(REQUEST_ID_HEADER, 'trace-0003')
      .expect(200);

    // Assert
    expect(entries.filter((entry) => entry.context === ProbeController.name)).toEqual([
      expect.objectContaining({ message: 'probe received', requestId: 'trace-0003' }),
      expect.objectContaining({ message: 'probe answered', requestId: 'trace-0003' }),
    ]);
  });

  it('GET should return an x-request-id when the handler throws', async () => {
    // Act
    const response = await request(app.getHttpServer()).get('/probe/fail').expect(500);

    // Assert
    expect(response.headers[REQUEST_ID_HEADER]).toMatch(UUID_V4);
  });

  it('GET should stamp the request ID on the error Nest logs when the handler throws', async () => {
    // Act
    const response = await request(app.getHttpServer()).get('/probe/fail').expect(500);

    // Assert
    expect(entries).toContainEqual(
      expect.objectContaining({
        level: LogLevel.ERROR,
        message: 'probe failure',
        requestId: response.headers[REQUEST_ID_HEADER],
      }),
    );
  });

  it('GET should return an x-request-id when no route matches', async () => {
    // Act
    const response = await request(app.getHttpServer()).get('/nowhere').expect(404);

    // Assert
    expect(response.headers[REQUEST_ID_HEADER]).toMatch(UUID_V4);
  });

  it('GET should let browser code read x-request-id when the origin is allowed', async () => {
    // Act
    const response = await request(app.getHttpServer())
      .get('/probe')
      .set('Origin', ALLOWED_ORIGIN)
      .expect(200);

    // Assert
    expect(response.headers['access-control-expose-headers']).toBe(REQUEST_ID_HEADER);
  });

  it('OPTIONS should let browser code send x-request-id when the origin is allowed', async () => {
    // Act
    const response = await request(app.getHttpServer())
      .options('/probe')
      .set('Origin', ALLOWED_ORIGIN)
      .set('Access-Control-Request-Method', 'GET')
      .set('Access-Control-Request-Headers', REQUEST_ID_HEADER)
      .expect(204);

    // Assert
    expect(response.headers['access-control-allow-headers']).toBe(REQUEST_ID_HEADER);
    expect(response.headers[REQUEST_ID_HEADER]).toMatch(UUID_V4);
  });
});
