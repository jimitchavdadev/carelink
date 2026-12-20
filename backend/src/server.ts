import { app } from './app';
import { seedDatabase } from './seed';

const port = Number(process.env.API_PORT ?? 8105);

seedDatabase()
  .then(() => {
    app.listen(port, () => {
      console.log(`CareLink API listening on http://localhost:${port}/api`);
    });
  })
  .catch((err) => {
    console.error('Failed to start CareLink API:', err);
    process.exit(1);
  });
