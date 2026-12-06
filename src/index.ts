import { env } from './config/env.js';
import { buildApp } from './app.js';

async function main(): Promise<void> {
  const { app, closeResources } = await buildApp(env);

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, 'sarabang-mcp 서버 종료 중...');
    try {
      await app.close();
      await closeResources();
      process.exit(0);
    } catch (error) {
      app.log.error(error, '종료 중 오류 발생');
      process.exit(1);
    }
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ port: env.PORT, host: env.HOST });
  app.log.info(`sarabang-mcp listening on http://${env.HOST}:${env.PORT}`);
}

main().catch((error) => {
  console.error('sarabang-mcp 시작 실패:', error);
  process.exit(1);
});
