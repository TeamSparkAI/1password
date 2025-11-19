import { Client, ItemFieldType, ItemCategory, Item } from '@1password/sdk';
import { OnePasswordClient, VaultInfo, ItemInfo, ItemDetail, ItemFieldInfo, ItemSectionInfo } from './client.js';

/**
 * 1Password Cloud SDK client
 */
export class OnePasswordCloudClient implements OnePasswordClient {
  readonly type = 'cloud';
  readonly description = '1Password Cloud (service account)';
  private client: Client;

  constructor(client: Client) {
    this.client = client;
  }

  async listVaults(): Promise<VaultInfo[]> {
    const vaults = await this.client.vaults.list();
    return vaults.map(vault => ({
      id: vault.id,
      title: vault.title,
      name: vault.title,
      description: undefined // Cloud SDK doesn't provide description in VaultOverview
    }));
  }

  async findVault(vaultQuery: string): Promise<VaultInfo | null> {
    try {
      // Try to get vault by ID first
      const vaults = await this.client.vaults.list();
      const vault = vaults.find(v => v.id === vaultQuery || v.title === vaultQuery);
      
      if (vault) {
        return {
          id: vault.id,
          title: vault.title,
          name: vault.title,
          description: undefined
        };
      }
      return null;
    } catch (error) {
      return null;
    }
  }

  async listItems(vaultId: string): Promise<ItemInfo[]> {
    const items = await this.client.items.list(vaultId);
    return items.map(item => ({
      id: item.id,
      title: item.title,
      category: item.category?.toString()
    }));
  }

  async findItem(vaultQuery: string, itemQuery: string): Promise<ItemDetail | null> {
    // First resolve vault name to ID if needed
    const vault = await this.findVault(vaultQuery);
    if (!vault) {
      return null;
    }

    // Try to get item by ID first, then by title
    try {
      const item = await this.client.items.get(vault.id, itemQuery);
      return this.convertItemToCanonical(item);
    } catch (error) {
      // If get by ID fails, try to find by title
      try {
        const items = await this.client.items.list(vault.id);
        const foundItem = items.find(i => i.title === itemQuery);
        
        if (foundItem) {
          const item = await this.client.items.get(vault.id, foundItem.id);
          return this.convertItemToCanonical(item);
        }
      } catch (error) {
        // Ignore errors from listing/searching
      }
      
      return null;
    }
  }

  private convertItemToCanonical(item: Item): ItemDetail {
    const fields: ItemFieldInfo[] = (item.fields || []).map(field => ({
      id: field.id,
      label: field.title,
      value: field.value,
      fieldType: field.fieldType,
      sectionId: field.sectionId,
      purpose: this.inferPurpose(field.title)
    }));

    const sections: ItemSectionInfo[] = (item.sections || []).map(section => ({
      id: section.id,
      label: section.title
    }));

    const urls = (item.websites || []).map(website => ({
      href: website.url,
      label: website.label
    }));

    return {
      id: item.id,
      title: item.title,
      category: item.category,
      urls,
      tags: item.tags,
      fields,
      sections,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt
    };
  }

  private inferPurpose(title?: string): string | undefined {
    if (!title) return undefined;
    const lower = title.toLowerCase();
    if (lower.includes('password')) return 'Password';
    if (lower.includes('username')) return 'Username';
    if (lower.includes('note')) return 'Notes';
    return undefined;
  }
}

