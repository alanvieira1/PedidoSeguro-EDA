const amqp = require('amqplib');

async function run() {
  const connection = await amqp.connect('amqp://guest:guest@localhost:5672');
  const channel = await connection.createChannel();

  const exchange = 'pedidos.exchange';
  const routingKey = 'pedido.criado';

  // Payload inválido: simulando a falta de campos obrigatórios que farão o worker falhar
  const payloadInvalido = {
    event_id: "uuid-invalido-para-quebrar-o-banco",
    // Faltam pedido_id, itens, valor_total... o worker vai estourar erro ao processar.
    demo_mode: "forcar_falha" 
  };

  console.log("Enviando mensagem malformada para disparar erro no Serviço de Pagamento...");
  
  channel.publish(
    exchange,
    routingKey,
    Buffer.from(JSON.stringify(payloadInvalido)),
    { persistent: true }
  );

  console.log("Mensagem publicada! Observe os logs do pagamento-service.");
  console.log("Ela deve falhar 3 vezes (com intervalos de 10s) e depois parar na fila 'pagamento.dlq'.");

  setTimeout(() => {
    connection.close();
    process.exit(0);
  }, 2000);
}

run();