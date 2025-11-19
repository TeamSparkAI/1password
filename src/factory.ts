import { createClient } from '@1password/sdk';
import { OnePasswordClient } from './client.js';
import { OnePasswordConnectClient } from './connect-client.js';
import { OnePasswordCloudClient } from './cloud-client.js';

export interface OnePasswordClientOptions {
  connectToken?: string;
  connectHost?: string;
  serviceAccountToken?: string;
}

export async function createOnePasswordClient(options: OnePasswordClientOptions): Promise<OnePasswordClient> {
  const { connectToken, connectHost, serviceAccountToken } = options;

  if (connectToken || connectHost) {
    if (!connectToken) {
      throw new Error(
        'OP_CONNECT_TOKEN is required to use 1Password Connect (set OP_CONNECT_TOKEN, and optionally OP_CONNECT_HOST).'
      );
    }

    const host = connectHost ?? 'http://localhost:8080';
    return new OnePasswordConnectClient(host, connectToken);
  }

  if (serviceAccountToken) {
    const client = await createClient({
      auth: serviceAccountToken,
      integrationName: '1Password Client',
      integrationVersion: '1.0.0',
    });
    return new OnePasswordCloudClient(client);
  }

  throw new Error(
    'No 1Password authentication token found.\n' +
    'Please set one of the following environment variables:\n' +
    '  - OP_CONNECT_TOKEN (for 1Password Connect - self-hosted)\n' +
    '    Optionally set OP_CONNECT_HOST (defaults to http://localhost:8080)\n' +
    '  - OP_SERVICE_ACCOUNT_TOKEN (for 1Password Cloud SDK)'
  );
}

