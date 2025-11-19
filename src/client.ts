import { ItemFieldType, ItemCategory } from '@1password/sdk';

export interface VaultInfo {
  id: string;
  title: string;
  name?: string;
  description?: string;
}

export interface ItemInfo {
  id: string;
  title: string;
  category?: string;
}

export interface ItemFieldInfo {
  id?: string;
  label?: string;
  value?: string;
  fieldType?: ItemFieldType | string;
  purpose?: string;
  sectionId?: string;
}

export interface ItemSectionInfo {
  id?: string;
  label?: string;
}

export interface ItemUrlInfo {
  href?: string;
  label?: string;
}

export interface ItemDetail {
  id?: string;
  title?: string;
  category?: ItemCategory | string;
  urls?: ItemUrlInfo[];
  tags?: string[];
  fields: ItemFieldInfo[];
  sections: ItemSectionInfo[];
  createdAt?: Date;
  updatedAt?: Date;
}

/**
 * Unified interface for 1Password operations
 * Works with both Connect (self-hosted) and Cloud SDK
 */
export interface OnePasswordClient {
  readonly type: 'connect' | 'cloud';
  readonly description: string;
  
  /**
   * List all accessible vaults
   */
  listVaults(): Promise<VaultInfo[]>;

  /**
   * Find vault by name or ID
   */
  findVault(vaultQuery: string): Promise<VaultInfo | null>;

  /**
   * List all items in a specific vault
   */
  listItems(vaultId: string): Promise<ItemInfo[]>;

  /**
   * Find item by vault and item name/ID
   * Returns null if not found
   */
  findItem(vaultQuery: string, itemQuery: string): Promise<ItemDetail | null>;
}

/**
 * Parse an op:// URI into vault and item identifiers
 * Format: op://vault-name/item-name or op://vault-name/item-name/field-name
 */
export function parseOpUri(uri: string): { vault: string; item: string; field?: string } | null {
  if (!uri.startsWith('op://')) {
    return null;
  }
  
  const withoutScheme = uri.slice(5); // Remove 'op://'
  const parts = withoutScheme.split('/').filter(p => p.length > 0);
  
  if (parts.length < 2) {
    return null;
  }
  
  return {
    vault: parts[0],
    item: parts[1],
    field: parts[2] // Optional field name
  };
}

