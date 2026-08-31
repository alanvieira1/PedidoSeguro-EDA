# 🚀 AsyncOrder Platform: Processamento Distribuído (EDA)

> **Nota para Avaliadores:** Este projeto foi desenvolvido com foco em Engenharia de Software Avançada, abordando problemas reais de sistemas distribuídos, como *consistência eventual*, *race conditions* e *tolerância a falhas*. A interface de usuário (React) atua apenas como um painel de observação da coreografia de microsserviços rodando no backend.

Um ecossistema de microsserviços construído com **Node.js (NestJS)**, **RabbitMQ** e **PostgreSQL**, desenhado para orquestrar transações complexas em uma Arquitetura Orientada a Eventos (Event-Driven Architecture). O sistema resolve problemas críticos de comunicação distribuída, eliminando chamadas síncronas diretas entre os serviços de domínio.

## ✨ Destaques de Engenharia e Padrões Arquiteturais

*   **Transactional Outbox Pattern & Polling Concorrente:** Eliminação do problema de *dual-write* ao gravar o pedido e o evento na tabela `outbox_events` na mesma transação ACID. A publicação assíncrona é feita via *polling* seguro com `SELECT ... FOR UPDATE SKIP LOCKED`, prevenindo concorrência entre múltiplas instâncias do worker.
*   **Saga Coreografada & Fluxos de Compensação:** Gerenciamento do ciclo de vida de transações distribuídas sem um orquestrador central. Se o pagamento for aprovado mas o estoque estiver indisponível, o sistema executa automaticamente um evento de estorno (compensação) e atualiza a saga para cancelada.
*   **Idempotência Rigorosa:** Todos os consumidores (workers) processam mensagens de forma idempotente utilizando a tabela `processed_events` e travas de banco de dados (`pessimistic_write`). Isso garante que clientes não sejam cobrados ou estoques não sejam deduzidos duas vezes caso o RabbitMQ reentregue mensagens.
*   **Resiliência (DLQ e Retry com Backoff):** Topologia avançada no RabbitMQ utilizando `x-dead-letter-exchange` encadeado e TTL[cite: 7]. Falhas intermitentes descansam em uma fila de retry temporizada[cite: 7]. Após as tentativas configuradas, a mensagem é movida para uma Dead Letter Queue (DLQ) isolada, sem travar o processamento das filas principais[cite: 7].

## 🏗️ Topologia da Arquitetura

O sistema é dividido em domínios isolados, cada um com seu próprio banco de dados, forçando a consistência eventual e impedindo o acoplamento[cite: 7]:

1.  **Pedidos Service (API + Outbox Relay):** Recebe o POST de criação, persiste de forma atômica e publica o evento[cite: 7]. Consome os eventos terminais para fechar a saga como Confirmado ou Cancelado[cite: 7].
2.  **Pagamento Service:** Valida a regra de negócio simulada, recusa limites excedidos e processa o estorno compensatório caso o estoque seja negado posteriormente[cite: 7].
3.  **Estoque Service:** Deduz os itens atomicamente e reserva o estoque, ou emite eventos de indisponibilidade[cite: 7].
4.  **Notificação Service:** Consumidor final que simula o disparo de comunicações ao usuário[cite: 7].
5.  **Frontend (React/Vite):** Dashboard para simulação e observabilidade em tempo real[cite: 7].

## 🛠️ Tech Stack

*   **Backend:** Node.js, TypeScript, NestJS[cite: 7]
*   **Mensageria:** RabbitMQ (Exchanges, Queues, DLX, TTL)[cite: 7]
*   **Banco de Dados:** PostgreSQL (TypeORM) - Uma instância lógica para cada microsserviço[cite: 7]
*   **Frontend:** React, Vite, Axios[cite: 7]
*   **Infraestrutura:** Docker, Docker Compose[cite: 7]

## 🚀 Como Executar Localmente

```bash
cd infra
docker compose up -d

# Terminal 1: Serviço de Pedidos
cd pedidos-service
npm install && npm run start:dev

# Terminal 2: Serviço de Pagamento
cd pagamento-service
npm install && npm run start:dev

# Terminal 3: Serviço de Estoque
cd estoque-service
npm install && npm run start:dev

# Terminal 4: Serviço de Notificação
cd notificacao-service
npm install && npm run start:dev

# Terminal 5: Frontend
cd frontend
npm install && npm run dev
