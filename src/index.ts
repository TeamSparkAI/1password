/**
 * 1Password Client Library
 * 
 * A unified client library for accessing 1Password via either:
 * - 1Password Connect (self-hosted)
 * - 1Password Cloud SDK
 * 
 * @example
 * ```ts
 * import { createOnePasswordClient } from '@teamsparkai/1password';
 * 
 * const client = await createOnePasswordClient({
 *   serviceAccountToken: process.env.OP_SERVICE_ACCOUNT_TOKEN
 * });
 * 
 * const vaults = await client.listVaults();
 * const item = await client.findItem('vault-id', 'item-id');
 * ```
 */

// Main factory function
export { createOnePasswordClient, type OnePasswordClientOptions } from './factory.js';

// Client interface and types
export type {
  OnePasswordClient,
  VaultInfo,
  ItemInfo,
  ItemDetail,
  ItemFieldInfo,
  ItemSectionInfo,
  ItemUrlInfo
} from './client.js';

// Utility functions
export { parseOpUri } from './client.js';

// Implementation classes (exported for advanced usage)
export { OnePasswordConnectClient } from './connect-client.js';
export { OnePasswordCloudClient } from './cloud-client.js';

