FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
ENV NODE_ENV=production

COPY --chown=node:node src ./src
RUN mkdir -p /app/logs && chown node:node /app/logs

USER node

EXPOSE 3000 5173

CMD ["npm", "start"]
