import { createGameServer } from './app';

const port = Number(process.env.PORT ?? 2567);
await createGameServer().listen(port);
console.log(`Serveur de jeu prêt sur le port ${port}`);
