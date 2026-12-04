import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { RequestError } from '../invoices/domain/errors';

/**
 * Global validation. Input DTOs use class-validator; unknown properties are rejected so the
 * contract stays strict. Validation failures surface as a classified RequestError, preserving
 * the API's `{ error: { category, code, message } }` shape.
 */
function setupValidation(app: INestApplication): void {
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) => {
        const detail = errors
          .map(
            (error) => `${error.property}: ${Object.values(error.constraints ?? {}).join(', ')}`,
          )
          .join('; ');
        return new RequestError(`Invalid request payload (${detail})`, 'invalid_request', 400);
      },
    }),
  );
}

/**
 * OpenAPI is generated from the controllers and DTO decorators. The Swagger UI is served at
 * /docs and the generated document at /openapi.json.
 */
function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Cognivra Invoice Intake API')
    .setDescription(
      'AI-native invoice intake. An LLM extracts fields from plain-text invoices; deterministic ' +
        'application code validates and decides. Business rejections are returned as normal ' +
        'results (status "rejected"); technical failures are classified errors.',
    )
    .setVersion('0.1.0')
    .addTag('Invoices')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document, { jsonDocumentUrl: '/openapi.json' });
}

export function configureApp(app: INestApplication): void {
  setupValidation(app);
  setupSwagger(app);
}
