# PedidoSeguro (EDA)

A microservices ecosystem built with **Node.js (NestJS)**, **RabbitMQ**, and **PostgreSQL**, designed to orchestrate complex transactions using an Event-Driven Architecture (EDA). The system solves critical distributed communication problems by eliminating direct synchronous calls between domain services.

## Engineering Highlights and Architectural Patterns

* **Transactional Outbox Pattern & Concurrent Polling:** Elimination of the *dual-write* problem by writing the order and event to the `outbox_events` table within the same ACID transaction. Asynchronous publishing is handled through safe polling using `SELECT ... FOR UPDATE SKIP LOCKED`, preventing concurrency between multiple worker instances.
* **Choreographed Saga & Compensation Flows:** Management of the lifecycle of distributed transactions without a centralized orchestrator. If payment is approved but inventory is subsequently unavailable, the system automatically executes a refund event (compensation) and updates the saga status to cancelled.
* **Strict Idempotency:** All consumers (workers) process messages idempotently using the `processed_events` table and database locks (`pessimistic_write`). This ensures that customers are not charged or inventory deducted twice if RabbitMQ redelivers messages.
* **Resilience (DLQ and Retry with Backoff):** Advanced RabbitMQ topology using chained `x-dead-letter-exchange` and TTL. Intermittent failures are held in a timed retry queue. After the configured number of attempts, the message is moved to an isolated Dead Letter Queue (DLQ), without blocking the processing of the main queues.

## Architecture Model

The system is divided into isolated domains, each with its own database, enforcing eventual consistency and preventing coupling:

1. **Orders Service (API + Outbox Relay):** Receives the order creation POST request, persists it atomically, and publishes the event. Consumes terminal events to close the saga as Confirmed or Cancelled.
2. **Payment Service:** Validates the simulated business rules, rejects transactions exceeding predefined limits, and processes the compensating refund if inventory is subsequently denied.
3. **Inventory Service:** Atomically deducts items and reserves inventory, or emits inventory-unavailable events.
4. **Notification Service:** Final consumer that simulates sending communications to the user.
5. **Frontend (React/Vite):** Dashboard for simulation and real-time observability.

## Tech Stack

* **Backend:** Node.js, TypeScript, NestJS
* **Messaging:** RabbitMQ (Exchanges, Queues, DLX, TTL)
* **Database:** PostgreSQL (TypeORM) - One logical instance for each microservice
* **Frontend:** React, Vite, Axios
* **Infrastructure:** Docker, Docker Compose

## Running

```bash
cd infra
docker compose up -d

# Terminal 1: Orders Service
cd pedidos-service
npm install && npm run start:dev

# Terminal 2: Payment Service
cd pagamento-service
npm install && npm run start:dev

# Terminal 3: Inventory Service
cd estoque-service
npm install && npm run start:dev

# Terminal 4: Notification Service
cd notificacao-service
npm install && npm run start:dev

# Terminal 5: Frontend
cd frontend
npm install && npm run dev
```
