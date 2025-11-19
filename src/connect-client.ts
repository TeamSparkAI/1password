import { OnePasswordConnect, Vault } from '@1password/connect';
import { Item } from '@1password/connect/dist/model/item.js';
import { FullItem } from '@1password/connect/dist/model/fullItem.js';
import { FullItemAllOfFields } from '@1password/connect/dist/model/fullItemAllOfFields.js';
import { OnePasswordClient, VaultInfo, ItemInfo, ItemDetail, ItemFieldInfo, ItemSectionInfo } from './client.js';
import { ItemCategory, ItemFieldType } from '@1password/sdk';

/**
 * 1Password Connect (self-hosted) client
 */
export class OnePasswordConnectClient implements OnePasswordClient {
  readonly type = 'connect';
  readonly description: string;
  private client: ReturnType<typeof OnePasswordConnect>;

  constructor(serverURL: string, token: string) {
    this.client = OnePasswordConnect({
      serverURL,
      token,
    });
    this.description = `1Password Connect (${serverURL})`;
  }

  async listVaults(): Promise<VaultInfo[]> {
    const vaults = await this.client.listVaults();
    return vaults.map((vault: Vault) => ({
      id: vault.id || '',
      title: vault.name || '',
      name: vault.name,
      description: vault.description
    }));
  }

  async findVault(vaultQuery: string): Promise<VaultInfo | null> {
    try {
      const vault = await this.client.getVault(vaultQuery);
      return {
        id: vault.id || '',
        title: vault.name || '',
        name: vault.name,
        description: vault.description
      };
    } catch (error) {
      return null;
    }
  }

  async listItems(vaultId: string): Promise<ItemInfo[]> {
    const items = await this.client.listItems(vaultId);
    return items.map((item: Item) => ({
      id: item.id || '',
      title: item.title || '',
      category: this.mapCategoryToCloud(item.category as any).toString()
    }));
  }

  async findItem(vaultQuery: string, itemQuery: string): Promise<ItemDetail | null> {
    try {
      const item = await this.client.getItem(vaultQuery, itemQuery);
      return this.convertFullItemToCanonical(item);
    } catch (error) {
      return null;
    }
  }

  private convertFullItemToCanonical(item: FullItem): ItemDetail {
    const fields: ItemFieldInfo[] = (item.fields || []).map(field => ({
      id: field.id,
      label: field.label,
      value: field.value,
      fieldType: this.mapFieldType(field.type),
      purpose: field.purpose ? field.purpose.toString() : undefined,
      sectionId: field.section?.id
    }));

    const sections: ItemSectionInfo[] = (item.sections || []).map(section => ({
      id: section.id,
      label: section.label
    }));

    const urls = (item.urls || []).map(url => ({
      href: url.href,
      label: url.label
    }));

    return {
      id: item.id,
      title: item.title,
      category: this.mapCategoryToCloud(item.category),
      urls,
      tags: item.tags,
      fields,
      sections,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt
    };
  }

  private mapFieldType(type?: FullItemAllOfFields.TypeEnum): ItemFieldType | string {
    switch (type) {
      case FullItemAllOfFields.TypeEnum.Concealed:
        return ItemFieldType.Concealed;
      case FullItemAllOfFields.TypeEnum.Email:
        return ItemFieldType.Email;
      case FullItemAllOfFields.TypeEnum.Url:
        return ItemFieldType.Url;
      case FullItemAllOfFields.TypeEnum.Otp:
      case FullItemAllOfFields.TypeEnum.Totp:
        return ItemFieldType.Totp;
      case FullItemAllOfFields.TypeEnum.Date:
        return ItemFieldType.Date;
      case FullItemAllOfFields.TypeEnum.MonthYear:
        return ItemFieldType.MonthYear;
      case FullItemAllOfFields.TypeEnum.Menu:
        return ItemFieldType.Menu;
      default:
        return ItemFieldType.Text;
    }
  }

  private mapCategoryToCloud(category?: FullItem.CategoryEnum): ItemCategory | string {
    const map: Record<FullItem.CategoryEnum, ItemCategory> = {
      [FullItem.CategoryEnum.Login]: ItemCategory.Login,
      [FullItem.CategoryEnum.Password]: ItemCategory.Password,
      [FullItem.CategoryEnum.Server]: ItemCategory.Server,
      [FullItem.CategoryEnum.Database]: ItemCategory.Database,
      [FullItem.CategoryEnum.CreditCard]: ItemCategory.CreditCard,
      [FullItem.CategoryEnum.Membership]: ItemCategory.Membership,
      [FullItem.CategoryEnum.Passport]: ItemCategory.Passport,
      [FullItem.CategoryEnum.SoftwareLicense]: ItemCategory.SoftwareLicense,
      [FullItem.CategoryEnum.OutdoorLicense]: ItemCategory.OutdoorLicense,
      [FullItem.CategoryEnum.SecureNote]: ItemCategory.SecureNote,
      [FullItem.CategoryEnum.WirelessRouter]: ItemCategory.Router,
      [FullItem.CategoryEnum.BankAccount]: ItemCategory.BankAccount,
      [FullItem.CategoryEnum.DriverLicense]: ItemCategory.DriverLicense,
      [FullItem.CategoryEnum.Identity]: ItemCategory.Identity,
      [FullItem.CategoryEnum.RewardProgram]: ItemCategory.Rewards,
      [FullItem.CategoryEnum.Document]: ItemCategory.Document,
      [FullItem.CategoryEnum.EmailAccount]: ItemCategory.Email,
      [FullItem.CategoryEnum.SocialSecurityNumber]: ItemCategory.SocialSecurityNumber,
      [FullItem.CategoryEnum.APICredential]: ItemCategory.ApiCredentials,
      [FullItem.CategoryEnum.Custom]: ItemCategory.Unsupported
    } as Record<string, ItemCategory>;

    if (category && map[category]) {
      return map[category];
    }
    return ItemCategory.Unsupported;
  }
}

