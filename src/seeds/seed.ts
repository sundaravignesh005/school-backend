import { NestFactory } from '@nestjs/core';
import { SeedModule } from './seed.module';
import { SeedService } from './seed.service';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(SeedModule);
  const seeder = app.get(SeedService);
  
  try {
    await seeder.run();
    await app.close();
    process.exit(0);
  } catch (error) {
    console.error('❌ Seed failed:', error);
    await app.close();
    process.exit(1);
  }
}

bootstrap();
