# Easy Ticket

Venda de ingressos com estoque limitado. Em construção.

## Como rodar a API

É preciso ter Node.js e Docker.

1. Copie `.env.example` para `.env` e defina a senha do banco.
2. Suba o PostgreSQL, que usa a porta 5433 do computador:

```sh
docker compose up -d
```

3. Crie as tabelas, insira o evento de exemplo e inicie a API:

```sh
cd api
npm install
npm run migration:run
npm run seed
npm run start:dev
```

## Rotas

- `GET /events/:id`: dados do evento. Exemplo: http://localhost:3000/events/3f0c8a52-6d1e-4b7a-9c35-2e8f1a7b4d60
- `GET /health`: informa se a API e o banco estão respondendo.

A porta da API pode ser alterada pela variável de ambiente `PORT`.
