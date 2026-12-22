# Serveur de jeu. Le client est un site statique, publié à part.
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json .npmrc ./
RUN npm ci --omit=dev
COPY tsconfig.json ./
COPY server ./server
COPY shared ./shared
USER node
EXPOSE 2567
CMD ["npm", "run", "start:server"]
