import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import { ValidationPipe } from '@nestjs/common';
import * as bodyParser from 'body-parser';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    rawBody: true,
  });

  app.enableCors({
    origin: true,
    credentials: true,
  });

  // Configure body parser with raw body for Stripe webhooks
  app.use(
    '/stripe/webhooks',
    bodyParser.raw({ type: 'application/json' })
  );

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  const configService = app.get(ConfigService);
  await app.listen(configService.get<number>('app.port', 3000));
}
bootstrap();
