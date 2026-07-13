# Import Data Service

Serviço de coleta de dados de marketplaces (eBay, Amazon, AliExpress) via APIs oficiais.

**Status:** Em desenvolvimento — Passo 1: Esqueleto

## Requisitos

- Node.js 20+
- npm

## Comandos disponíveis

```bash
npm run dev        # inicia em modo desenvolvimento (watch)
npm run build      # compila o TypeScript
npm start           # roda a versão compilada
npm test            # roda os testes
```

## Local Development

### Requisitos

- Node.js 20+
- npm
- Docker e Docker Compose

### Portas usadas por este projeto

- Postgres: 5432 (host) → 5432 (container)
- Redis: 6380 (host) → 6379 (container)

Redis usa a porta 6380 no host para evitar colisão com outros projetos que possam estar a usar a porta 6379 padrão.

### Setup inicial

1. Copiar as variáveis de ambiente:

   ```bash
   cp .env.example .env
   cp docker/.env.example docker/.env
   ```

2. Ajustar as senhas em `docker/.env` e `.env` (devem coincidir).

3. Subir a infraestrutura:

   ```bash
   npm run db:up
   ```

4. Verificar que os serviços estão saudáveis:

   ```bash
   docker ps
   ```

5. Instalar dependências e arrancar em modo dev:

   ```bash
   npm install
   npm run dev
   ```

### Comandos úteis

- `npm run db:up` — sobe Postgres e Redis em background
- `npm run db:down` — pára os containers (mantém os dados)
- `npm run db:reset` — destrói tudo e recomeça do zero
- `npm run db:logs` — segue os logs em tempo real
- `npm run db:psql` — abre shell psql
- `npm run db:redis-cli` — abre shell redis-cli

## Queue system

O projeto usa BullMQ (sobre Redis) para processar jobs em background.

### Bull Board (dashboard)

Após arrancar o servidor, acede a:

  http://localhost:3000/admin/queues?apiKey=<API_KEY>

Substitui <API_KEY> pelo valor em .env. Podes ver jobs waiting, active, completed, failed, ver payloads, retries, e forçar retry manual em jobs que falharam.

### Enfileirar um job de teste

  curl -X POST -H "X-API-Key: <API_KEY>" -H "Content-Type: application/json" \
    -d '{"message":"hello","delayMs":2000}' \
    http://localhost:3000/jobs/echo

E depois consultar o estado:

  curl -H "X-API-Key: <API_KEY>" http://localhost:3000/jobs/<jobId>
  curl -H "X-API-Key: <API_KEY>" http://localhost:3000/jobs/<jobId>/result

## Documentação

A documentação técnica completa está no PDF de arquitetura.
