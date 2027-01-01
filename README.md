# Easy Ticket

Venda de ingressos com estoque limitado. Projeto de estudo, em construção.

## Como rodar com Docker

É preciso ter Docker.

1. Copie `.env.example` para `.env` e defina a senha do banco e o segredo do webhook.
2. Suba o PostgreSQL, o Redis e a API. As tabelas são criadas antes de a API iniciar:

```sh
docker compose up -d --build
```

3. Insira o evento de exemplo:

```sh
docker compose exec api node dist/database/seed.js
```

## Como desenvolver a API

É preciso ter também o Node.js. Com o `.env` criado, suba só o PostgreSQL, na porta 5433 do computador, e o Redis, na 6379. A API roda fora do Docker:

```sh
docker compose stop api
docker compose up -d postgres redis
cd api
npm install
npm run migration:run
npm run seed
npm run start:dev
```

## Rotas

- `GET /events/:id`: dados do evento. Exemplo: http://localhost:3000/events/3f0c8a52-6d1e-4b7a-9c35-2e8f1a7b4d60
- `POST /events/:id/reservations`: reserva um ingresso por 10 minutos. Devolve 409 se estiver esgotado.
- `GET /reservations/:id`: mostra se a reserva ainda vale, até quando, e o ID do pedido, se existir.
- `POST /orders`: cria o pedido de uma reserva. Recebe `{ "reservationId": "..." }` no corpo e um UUID no cabeçalho `Idempotency-Key`. Repetir a chamada com a mesma chave devolve o mesmo pedido.
- `GET /orders/:id`: mostra o valor e a situação do pedido.
- `POST /webhooks/payments`: recebe o resultado do pagamento, com `{ "notificationId": "...", "orderId": "...", "status": "approved" }` no corpo (ou `refused`) e o segredo no cabeçalho `X-Webhook-Secret`. Um aviso repetido não tem efeito.
- `GET /health`: informa se a API, o PostgreSQL e o Redis estão respondendo.

A cada 5 segundos, a API devolve ao estoque os ingressos das reservas vencidas.

Fora do Docker, a porta da API pode ser alterada pela variável de ambiente `PORT`.

## Estudo

Decisões técnicas e anotações sobre a arquitetura do sistema.

### 1. O ciclo de requisição do Nest

Toda requisição passa por uma cadeia de estágios antes de chegar ao método do controller:

```
middleware → guards → interceptors → pipes → handler → interceptors → exception filters
```

O encadeamento em si não é do Nest: é o mesmo padrão dos filtros do Spring, dos filtros do ASP.NET Core e do middleware do Django. O Express também o tem, mas em uma cadeia única, onde autenticação, log e validação são todos `(req, res, next)` e parecem iguais. O que o Nest acrescenta é nome e contrato para cada papel:

- **middleware**: recebe `(req, res, next)` cru, ainda no nível do Express.
- **guard**: devolve `boolean` — a requisição entra ou não. Ex.: `WebhookSecretGuard`.
- **interceptor**: envolve a chamada e enxerga antes e depois dela.
- **pipe**: age em um argumento só; o que ele retorna vira o argumento. Ex.: `ParseUUIDPipe`.
- **exception filter**: trata o erro que subiu.

Por baixo, middleware no Nest é middleware do Express mesmo; o resto roda dentro de um handler que o Nest registra. É por isso que guards, pipes e interceptors continuariam funcionando se a plataforma trocasse para o Fastify.

### 2. `IdempotencyKey` e custom decorator na API

Em `POST /orders` a integridade é crítica: um pedido duplicado é um problema não deve ser tolerado. Por isso cada chamada precisa trazer um UUID no cabeçalho `Idempotency-Key` — repetir a chamada com a mesma chave devolve o mesmo pedido, em vez de criar outro.

Essa chave precisa ser validada logo na entrada, antes de chegar ao serviço e ao banco, uma boa pratica que evita expor a arquitetura do servidor. O natural seria usar o `ParseUUIDPipe`, como é feito nos outros parâmetros:

```ts
@Param('id', ParseUUIDPipe) id: string
```

Só que o `@Headers()` do Nest não aceita pipe: a assinatura dele é apenas `(property?: string)`, não há onde encaixar um. E mesmo que houvesse, o tipo `HEADERS` não está na lista de parâmetros "pipeáveis" do Nest, então o pipe seria descartado.

A saída foi criar o decorator com `createParamDecorator`, que aceita pipes:

```ts
@IdempotencyKey(requiredUuid('Idempotency-Key')) idempotencyKey: string
```

O decorator apenas extrai o cabeçalho cru; quem valida continua sendo o pipe. Cabeçalho ausente vira `undefined`, que o `ParseUUIDPipe` também rejeita — então não foi preciso checar obrigatoriedade à mão.
