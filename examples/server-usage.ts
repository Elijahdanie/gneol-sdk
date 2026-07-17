import { Module } from '../src/tool.js';
import { Server } from '../src/server/server.js';

const echoModule = new Module('Echo');

echoModule.tool({
  name: 'say',
  description: 'Echoes back the provided message.',
  parameters: '{ message: string }',
  output: '{ result: string }',
  func: async (args: { message: string }) => {
    return { result: `You said: ${args.message}` };
  },
});

async function main() {
  const server = new Server();

  const events = await server.serve(3456, [echoModule]);
  events.on('action_log', (data: any) => {
    console.log('Received event:', data);
  });
  events.setAgent('');
  events.chat('Bro what is up my guy')
  console.log('Server running on http://localhost:3456');
}


main().catch(console.error);
