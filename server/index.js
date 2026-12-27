import { connect, createApp } from './app.js';

const url = process.env.DATABASE_URL?.trim();
if (process.env.RENDER && !url) {
  console.error('DATABASE_URL is missing. Add it under Environment in Render.');
  process.exit(1);
}
console.log(url ? 'Using Postgres' : 'Using local database');
const port = process.env.PORT || 3000;
createApp(await connect(url)).listen(port, () => console.log(`http://localhost:${port}`));