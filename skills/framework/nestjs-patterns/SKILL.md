---
name: nestjs-patterns
description: NestJS enterprise patterns covering module organization, custom providers, guards and interceptors, event-driven architecture, and microservices transport.
domain: framework
subdomain: nestjs
origin: agentix
tags: [nestjs, modules, providers, guards, interceptors, microservices, event-driven]
tools:
  - file_search
  - file_read
  - file_edit
  - file_write
  - shell
---

# NestJS Enterprise Patterns

## When to Activate

Activate this skill when building or maintaining a NestJS application. Specifically when:

- Organizing feature modules and shared modules
- Creating custom providers (factory, value, async)
- Implementing guards, interceptors, and pipes
- Designing event-driven or microservices architectures
- Managing dependency injection and module boundaries
- Resolving circular dependencies

## Workflow

1. **Define module boundaries** — Group related controllers, services, and entities into feature modules.
2. **Configure providers** — Register services with appropriate scope and injection tokens.
3. **Add cross-cutting concerns** — Implement guards for auth, interceptors for logging/transform, pipes for validation.
4. **Choose communication pattern** — HTTP for synchronous, events for async decoupling, microservices for inter-service.
5. **Verify** — Run the application; check module resolution; test guards and interceptors in isolation.

## Decision Matrix

### Feature Scope → Module Type

| Feature Scope               | Module Type         | Pattern                                               |
|----------------------------|---------------------|-------------------------------------------------------|
| Single domain (users)       | Feature module      | Self-contained: controller + service + repository + entities |
| Shared across features      | Shared module       | Export common providers; import where needed           |
| Global config / logging     | Global module       | `@Global()` + `@Module()`; available everywhere       |
| Dynamic configuration       | Dynamic module      | `forRoot()` / `forFeature()` pattern (TypeORM-style)  |
| Cross-module communication  | Event module        | `EventEmitter2` or custom pub/sub                     |
| External service client     | Client module       | Custom provider wrapping HTTP/gRPC client             |

### Provider Registration

| Use Case                        | Provider Type           | Example                                  |
|--------------------------------|-------------------------|------------------------------------------|
| Singleton service               | Class provider           | `{ provide: UserService, useClass: UserServiceImpl }` |
| Interface-based injection       | Token + class            | `{ provide: 'IUserRepo', useClass: PostgresUserRepo }` |
| Configuration object            | Value provider           | `{ provide: 'CONFIG', useValue: config }` |
| Async initialization            | Factory provider         | `{ provide: 'DB', useFactory: async () => ... }` |
| Conditional implementation      | Factory + env check      | `{ useFactory: () => env.test ? MockRepo : RealRepo }` |

### Cross-Cutting Concern → Construct

| Concern                         | Construct       | Scope          |
|--------------------------------|-----------------|----------------|
| Authentication / authorization | Guard           | Controller / route |
| Response transformation        | Interceptor     | Controller / route |
| Logging / timing               | Interceptor     | Controller / global |
| Input validation               | Pipe            | Param / route   |
| Exception mapping              | Exception filter| Controller / global |
| Rate limiting                  | Guard / Throttler | Global        |
| Caching                        | Interceptor     | Route / global  |

## Examples

### Module Organization

```ts
// src/users/users.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { User } from './entities/user.entity';
import { USER_REPOSITORY } from './tokens';
import { TypeOrmUserRepository } from './repositories/typeorm-user.repository';

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  controllers: [UsersController],
  providers: [
    UsersService,
    {
      provide: USER_REPOSITORY,
      useClass: TypeOrmUserRepository,
    },
  ],
  exports: [UsersService, USER_REPOSITORY],
})
export class UsersModule {}
```

### Custom Providers

```ts
// src/database/database.module.ts
import { Module, Global } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

@Global()
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get('DB_HOST'),
        port: config.get('DB_PORT'),
        username: config.get('DB_USER'),
        password: config.get('DB_PASSWORD'),
        database: config.get('DB_NAME'),
        autoLoadEntities: true,
        synchronize: config.get('NODE_ENV') !== 'production',
      }),
    }),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
```

### Guard

```ts
// src/auth/guards/jwt-auth.guard.ts
import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractToken(request);

    if (!token) {
      throw new UnauthorizedException();
    }

    try {
      const payload = await this.jwtService.verifyAsync(token);
      (request as any).user = payload;
    } catch {
      throw new UnauthorizedException();
    }

    return true;
  }

  private extractToken(request: Request): string | undefined {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined;
  }
}
```

### Interceptor

```ts
// src/common/interceptors/transform.interceptor.ts
import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, map } from 'rxjs';

interface Response<T> {
  data: T;
  timestamp: string;
}

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, Response<T>> {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<Response<T>> {
    return next.handle().pipe(
      map((data) => ({
        data,
        timestamp: new Date().toISOString(),
      })),
    );
  }
}
```

```ts
// src/common/interceptors/logging.interceptor.ts
import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();
    const method = request.method;
    const url = request.url;
    const now = Date.now();

    return next.handle().pipe(
      tap(() => this.logger.log(`${method} ${url} - ${Date.now() - now}ms`)),
    );
  }
}
```

### Event-Driven Architecture

```ts
// src/events/events.module.ts
import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';

@Module({
  imports: [
    EventEmitterModule.forRoot({
      wildcard: true,
      delimiter: '.',
    }),
  ],
  exports: [EventEmitterModule],
})
export class EventsModule {}
```

```ts
// src/users/listeners/user-event.listener.ts
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';

interface UserCreatedEvent {
  userId: number;
  email: string;
}

@Injectable()
export class UserEventListener {
  private readonly logger = new Logger(UserEventListener.name);

  @OnEvent('user.created')
  handleUserCreated(event: UserCreatedEvent) {
    this.logger.log(`User created: ${event.userId}`);
  }

  @OnEvent('user.created')
  async sendWelcomeEmail(event: UserCreatedEvent) {
    await this.emailService.sendWelcome(event.email);
  }
}
```

### Microservices Transport

```ts
// src/main.ts
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    AppModule,
    {
      transport: Transport.RMQ,
      options: {
        urls: [process.env.RMQ_URL],
        queue: 'orders_queue',
        queueOptions: { durable: true },
      },
    },
  );
  await app.listen();
}
bootstrap();
```

```ts
// src/orders/orders.controller.ts
import { Controller } from '@nestjs/common';
import { EventPattern, MessagePattern, Payload } from '@nestjs/microservices';

@Controller()
export class OrdersController {
  @MessagePattern({ cmd: 'get_order' })
  getOrder(@Payload() data: { id: number }) {
    return this.ordersService.findById(data.id);
  }

  @EventPattern('order_created')
  async handleOrderCreated(@Payload() data: { orderId: number }) {
    await this.ordersService.processOrder(data.orderId);
  }
}
```

## Anti-Patterns

| Anti-Pattern                                | Why It's Harmful                                        | Correct Approach                                         |
|--------------------------------------------|---------------------------------------------------------|----------------------------------------------------------|
| God modules (everything in one module)     | Tight coupling; impossible to test independently        | Split by domain; each module owns its boundary           |
| Circular dependencies between modules      | Runtime errors; unpredictable initialization            | Extract shared logic to a third module; use forwardRef   |
| Skipping dependency injection              | Hard-coded imports; impossible to mock in tests         | Use DI tokens and `@Injectable()` for all services       |
| Business logic in controllers              | Not reusable; hard to test; violates SRP                | Keep controllers thin; delegate to services              |
| Not exporting providers from modules        | Other modules can't use shared functionality            | Explicitly `exports: [SharedService]`                    |
| Global modules for everything              | Implicit dependencies; hard to trace; lazy architecture | Use global only for truly universal concerns (logging)   |
| Synchronous initialization in `onModuleInit` | Blocks startup; degrades boot time                     | Use `async` lifecycle hooks                              |
