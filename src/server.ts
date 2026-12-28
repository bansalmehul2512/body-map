// Starts Body Map: on this computer only, or on the internet when PUBLIC_URL is set.
import { createApp, example, exampleOnly } from './app.ts';
import { hevyCredentials, publicSettings } from './config.ts';
import { file } from './files.ts';
import { createGateway } from './gateway.ts';
import { budget, hevyClient, sharedLibrary } from './hevy.ts';
import { httpServer } from './http.ts';

const port = Number(process.env.PORT ?? 4190);
const live = publicSettings();

function build() {
  const credentials = hevyCredentials(port);
  if (credentials) {
    console.log('Hevy sign-in is on');
    return createGateway({ credentials, contact: process.env.CONTACT, hosting: process.env.HOSTING });
  }
  // Never the API key here: every visitor would be seeing the owner's account.
  if (live) {
    console.log('Hevy sign-in is not set up, so only the example is shown');
    return exampleOnly({ contact: process.env.CONTACT, hosting: process.env.HOSTING });
  }
  const apiKey = process.env.HEVY_API_KEY;
  if (!apiKey) throw new Error('Set HEVY_API_KEY, or HEVY_CLIENT_ID and HEVY_CLIENT_SECRET (see .env.example)');
  const app = createApp(hevyClient({ apiKey }, budget()), sharedLibrary(), { who: 'local' });
  return async (request: Request) => {
    const url = new URL(request.url);
    return (request.method === 'GET' && (file(request, url.pathname) ?? example(url))) || app(request);
  };
}

const local = [`http://localhost:${port}`, `http://127.0.0.1:${port}`];
const server = httpServer(build(), live ? [live.origin] : local);
server.listen(port, live ? '0.0.0.0' : '127.0.0.1', () => console.log(`Body Map running at ${live?.origin ?? local[0]}`));

// Finish what is in progress before stopping: a renewed Hevy sign-in must reach the browser.
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => server.close());
