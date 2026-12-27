import { connect, createApp } from './app.js';
const port = process.env.PORT || 3000;
createApp(await connect(process.env.DATABASE_URL)).listen(port, () => console.log(`http://localhost:${port}`));
