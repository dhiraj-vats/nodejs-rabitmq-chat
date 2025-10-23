import amqp from 'amqplib';

let channel;
const queue = 'chat_queue';

async function connectRabbit() {
  try {
    const connection = await amqp.connect('amqp://localhost');
    channel = await connection.createChannel();
    await channel.assertQueue(queue);
    console.log('✅ RabbitMQ connected');
  } catch (err) {
    console.error('❌ RabbitMQ connection failed:', err.message);
  }
}

function sendMessage(data) {
  if (!channel) {
    console.log('❌ RabbitMQ channel not ready yet.');
    return;
  }
  channel.sendToQueue(queue, Buffer.from(JSON.stringify(data)));
}

async function consumeMessages(callback) {
  if (!channel) {
    console.log('⏳ Waiting for RabbitMQ channel to be ready...');
    // Wait a bit and retry
    setTimeout(() => consumeMessages(callback), 2000);
    return;
  }

  await channel.consume(queue, (msg) => {
    if (msg !== null) {
      const data = JSON.parse(msg.content.toString());
      callback(data);
      channel.ack(msg);
    }
  });
  console.log('✅ RabbitMQ consumer started');
}

export { connectRabbit, sendMessage, consumeMessages };
