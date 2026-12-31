import { expireReservations } from './modules/order/reservation.js';
import { readConfig } from './config/env.js';
import { buildApp } from './app.js';
import { scheduleNotification } from './cron/notification.cron.js';
import { scheduleSubscription } from './cron/subscription.cron.js';
import { assertDatabaseReady, closeDatabase } from './db/index.js';

export async function startServer() {
  const config = readConfig();
  await assertDatabaseReady();
  const app = await buildApp(config);
  app.addHook('onClose', closeDatabase);
  const jobs: ReturnType<typeof scheduleSubscription>[] = [];
  let running: Promise<void> | undefined;
  const sweep = () => {
    running ??= expireReservations().then(() => {}).catch(() => {
      app.log.error('Reservation cleanup failed');
    }).finally(() => { running = undefined; });
    return running;
  };
  await sweep();
  const cleanup = setInterval(sweep, 5000);
  cleanup.unref();
  app.addHook('onClose', async () => { clearInterval(cleanup); await running; });
  app.addHook('onClose', async () => {
    await Promise.all(jobs.map(job => job.destroy()));
  });
  const address = await app.listen({ port: config.port, host: config.host });
  jobs.push(scheduleSubscription(), scheduleNotification());
  app.log.info({ docs: `${address}/docs` }, 'API documentation');

  const stop = async () => {
    process.off('SIGINT', stop);
    process.off('SIGTERM', stop);
    try {
      await app.close();
    } catch (error) {
      app.log.error(error);
      process.exitCode = 1;
    }
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
