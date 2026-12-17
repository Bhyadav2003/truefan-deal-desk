/* npm run reset-db: wipe the database and re-seed with real data only: the default team and settings, plus suggested expansion plays for real accounts.
   TrueFan's accounts are static (shared/accounts.ts). Load the fictional demo pipeline from Setup if you want it. */
import './env';
import { seed, DB_PATH } from './db';

seed();
console.log(`Re-seeded ${DB_PATH}: 11 team members, default settings and 14 suggested expansion plays for real TrueFan accounts, plus the fictional demo pipeline (15 deals, 14 conversations; remove it in Setup).`);
