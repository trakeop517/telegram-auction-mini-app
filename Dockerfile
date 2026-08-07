FROM node:22-slim
WORKDIR /app
COPY package*.json ./
COPY backend/package*.json ./backend/
COPY mini-app/package*.json ./mini-app/
COPY user-bot/package*.json ./user-bot/
COPY admin-bot/package*.json ./admin-bot/
RUN npm ci
COPY . .
ENV NODE_ENV=production
ENV VITE_BACKEND_URL=""
RUN npm run build -w mini-app
EXPOSE 80
CMD ["node", "start-production.js"]