FROM node:26-slim

WORKDIR /app

# As dependências só são reinstaladas quando estes arquivos mudam.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

USER node

EXPOSE 3000

CMD ["node", "dist/main.js"]
