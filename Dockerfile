FROM node:20-slim

ENV NODE_ENV=production
ENV PORT=7860

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

COPY --chown=node:node . .

USER node

EXPOSE 7860

CMD ["node", "server.js"]
