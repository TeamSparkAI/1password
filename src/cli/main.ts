#!/usr/bin/env node

import 'dotenv/config';
import chalk from 'chalk';
import { createInterface } from 'readline';
import { createOnePasswordClient, type OnePasswordClient, type ItemDetail, type ItemFieldInfo, parseOpUri } from '../index.js';
import { ItemFieldType } from '@1password/sdk';

const PRODUCT_NAME = '1Password CLI';

// Initialize client once at startup
let client: OnePasswordClient | null = null;

async function ensureClient() {
  if (!client) {
    const options = {
      connectToken: process.env.OP_CONNECT_TOKEN,
      connectHost: process.env.OP_CONNECT_HOST,
      serviceAccountToken: process.env.OP_SERVICE_ACCOUNT_TOKEN,
    };
    client = await createOnePasswordClient(options);
  }
  return client;
}

function showHelp() {
  console.log(chalk.cyan('\nAvailable commands:'));
  console.log(chalk.yellow('  /vaults') + ' - List all accessible vaults');
  console.log(chalk.yellow('  /vault <vaultName|vaultId>') + ' - List items in a specific vault');
  console.log(chalk.yellow('  /item <vaultName|vaultId> <itemName|itemId> [-s|--show]') + ' - Show item details with values');
  console.log(chalk.dim('    Use -s or --show to reveal password values'));
  console.log(chalk.yellow('  /read <op://uri> [-s|--show]') + ' - Read item from op:// URI');
  console.log(chalk.dim('    Use -s or --show to reveal password values'));
  console.log(chalk.yellow('  /help') + ' - Show this help menu');
  console.log(chalk.yellow('  /info') + ' - Show connection information');
  console.log(chalk.yellow('  /quit') + ' or ' + chalk.yellow('/exit') + ' - Exit the application');
  console.log('');
}

function displayItems(items: Array<{ id: string; title: string; category?: string }>) {
  if (items.length === 0) {
    console.log(chalk.yellow('No items found.'));
    return;
  }
  
  items.forEach((item, index) => {
    console.log(chalk.white(`   ${index + 1}. ${item.title}`));
    console.log(chalk.dim(`      ID: ${item.id}`));
    if (item.category) {
      console.log(chalk.dim(`      Category: ${item.category}`));
    }
  });
}

function displayItemDetails(item: ItemDetail, showPasswords: boolean = false) {
  console.log(chalk.cyan(`\n📋 Item: ${chalk.bold(item.title || 'Untitled')}\n`));
  
  if (item.id) {
    console.log(chalk.dim(`ID: ${item.id}`));
  }
  if (item.category) {
    console.log(chalk.dim(`Category: ${item.category}`));
  }
  if (item.urls && item.urls.length > 0) {
    console.log(chalk.dim(`URLs: ${item.urls.map(u => u.href).join(', ')}`));
  }
  if (item.tags && item.tags.length > 0) {
    console.log(chalk.dim(`Tags: ${item.tags.join(', ')}`));
  }
  if (item.createdAt) {
    console.log(chalk.dim(`Created: ${item.createdAt}`));
  }
  if (item.updatedAt) {
    console.log(chalk.dim(`Updated: ${item.updatedAt}`));
  }
  
  // Display fields with values
  if (item.fields && item.fields.length > 0) {
    console.log(chalk.cyan('\nFields:'));
    console.log(chalk.dim('─'.repeat(60)));
    
    for (const field of item.fields) {
      displayField(field, showPasswords);
    }
  } else {
    console.log(chalk.yellow('\nNo fields found.'));
  }
      
  // Display sections if any
  if (item.sections && item.sections.length > 0) {
    console.log(chalk.cyan('\nSections:'));
    for (const section of item.sections) {
      console.log(chalk.white(`  ${section.label || 'Unlabeled Section'}`));
    }
  }
  
  console.log('');
}

function displayField(field: ItemFieldInfo, showPasswords: boolean) {
  const label = field.label || field.purpose || 'Unlabeled';
  const rawValue = field.value ?? '[Empty]';
  
  const isConcealed = field.fieldType === ItemFieldType.Concealed ||
                      field.purpose?.toLowerCase() === 'password';
  const maskedValue = (rawValue === '[Empty]' || rawValue === '[Generated]')
    ? rawValue
    : '*'.repeat(Math.min(rawValue.length, 20));
  const displayValue = (isConcealed && !showPasswords) ? maskedValue : rawValue;

  console.log(chalk.white(`  ${label}:`));
  console.log(chalk.green(`    ${displayValue}`));
  if (field.purpose) {
    console.log(chalk.dim(`    (Purpose: ${field.purpose})`));
  }
  if (field.fieldType && field.fieldType !== ItemFieldType.Text) {
    console.log(chalk.dim(`    (Type: ${field.fieldType})`));
  }
  console.log('');
}

async function handleVaultsCommand() {
  try {
    const opClient = await ensureClient();
    const vaults = await opClient.listVaults();
    
    console.log(chalk.cyan('\n📦 Accessible Vaults:\n'));
    if (vaults.length === 0) {
      console.log(chalk.yellow('No vaults found.'));
      return;
    }
    
    vaults.forEach((vault, index) => {
      console.log(chalk.green(`${index + 1}. ${vault.title}`));
      console.log(chalk.dim(`   ID: ${vault.id}`));
      if (vault.description) {
        console.log(chalk.dim(`   Description: ${vault.description}`));
      }
      console.log('');
    });
  } catch (error) {
    console.error(chalk.red('Error listing vaults:'), error instanceof Error ? error.message : error);
  }
}

async function handleVaultCommand(vaultQuery: string) {
  try {
    const opClient = await ensureClient();
    
    if (!vaultQuery) {
      console.log(chalk.red('Error: Vault name or ID is required.'));
      console.log(chalk.dim('Usage: /vault <vaultName|vaultId>'));
      return;
    }
    
    // Try to find the vault by name or ID
    const vault = await opClient.findVault(vaultQuery);
    
    if (!vault) {
      console.log(chalk.red(`Vault "${vaultQuery}" not found.`));
      return;
    }
    
    console.log(chalk.cyan(`\n📦 Vault: ${chalk.bold(vault.title)} (${vault.id})\n`));
    
    const items = await opClient.listItems(vault.id);
    if (items.length === 0) {
      console.log(chalk.yellow('No items in this vault.'));
    } else {
      console.log(chalk.cyan(`Items (${items.length}):`));
      displayItems(items);
    }
    console.log('');
  } catch (error) {
    console.error(chalk.red('Error listing vault items:'), error instanceof Error ? error.message : error);
  }
}

async function handleItemCommand(args: string[]) {
  try {
    const opClient = await ensureClient();
    
    // Parse arguments - look for -s or --show flag
    let vaultQuery: string | undefined;
    let itemQuery: string | undefined;
    let showPasswords = false;
    
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (arg === '-s' || arg === '--show') {
        showPasswords = true;
      } else if (!vaultQuery) {
        vaultQuery = arg;
      } else if (!itemQuery) {
        itemQuery = arg;
      }
    }
    
    if (!vaultQuery || !itemQuery) {
      console.log(chalk.red('Error: Both vault and item name/ID are required.'));
      console.log(chalk.dim('Usage: /item <vaultName|vaultId> <itemName|itemId> [-s|--show]'));
      return;
    }
    
    // First, resolve the vault name to ID if needed
    const vault = await opClient.findVault(vaultQuery);
    if (!vault) {
      console.log(chalk.red(`Vault "${vaultQuery}" not found.`));
      return;
    }
    
    // Use the vault ID (not the name) to find the item
    const item = await opClient.findItem(vault.id, itemQuery);
    if (!item) {
      console.log(chalk.red(`Item "${itemQuery}" not found in vault "${vaultQuery}".`));
      return;
    }
    displayItemDetails(item, showPasswords);
  } catch (error) {
    console.error(chalk.red('Error getting item:'), error instanceof Error ? error.message : error);
  }
}

async function handleInfoCommand() {
  const opClient = await ensureClient();
  if (opClient.description) {
    console.log(chalk.cyan('\nConnection Info:'));
    console.log(chalk.white(`  ${opClient.description}`));
  } else {
    console.log(chalk.yellow('Connection information not available.'));
  }
}

async function handleReadCommand(args: string[]) {
  try {
    const opClient = await ensureClient();
    
    // Parse arguments - look for -s or --show flag and URI
    let uri: string | undefined;
    let showPasswords = false;
    
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (arg === '-s' || arg === '--show') {
        showPasswords = true;
      } else if (!uri) {
        uri = arg;
      }
    }
    
    if (!uri) {
      console.log(chalk.red('Error: op:// URI is required.'));
      console.log(chalk.dim('Usage: /read <op://vault/item> [-s|--show]'));
      return;
    }
    
    const parsed = parseOpUri(uri);
    if (!parsed) {
      console.log(chalk.red(`Error: Invalid op:// URI format: ${uri}`));
      console.log(chalk.dim('Expected format: op://vault-name/item-name'));
      return;
    }
    
    // Resolve vault name to ID if needed
    const vault = await opClient.findVault(parsed.vault);
    if (!vault) {
      console.log(chalk.red(`Vault "${parsed.vault}" not found.`));
      return;
    }
    
    // Find the item
    const item = await opClient.findItem(vault.id, parsed.item);
    if (!item) {
      console.log(chalk.red(`Item "${parsed.item}" not found in vault "${parsed.vault}".`));
      return;
    }
    
    // If a field was specified, filter to just that field
    if (parsed.field) {
      const field = item.fields.find(f => 
        f.label?.toLowerCase() === parsed.field?.toLowerCase() ||
        f.id === parsed.field
      );
      
      if (field) {
        console.log(chalk.cyan(`\n📋 Field: ${chalk.bold(field.label || parsed.field)}\n`));
        displayField(field, showPasswords);
      } else {
        console.log(chalk.red(`Field "${parsed.field}" not found in item "${item.title}".`));
      }
    } else {
      displayItemDetails(item, showPasswords);
    }
  } catch (error) {
    console.error(chalk.red('Error reading item:'), error instanceof Error ? error.message : error);
  }
}

async function processInput(input: string): Promise<boolean> {
  const command = input.trim();
  
  // If just / is typed, show help
  if (command === '/') {
    showHelp();
    return true;
  }

  // Check if the input is a command
  if (command.startsWith('/')) {
    const commandParts = command.split(' ');
    const commandName = commandParts[0].toLowerCase();
    const args = commandParts.slice(1);

    switch (commandName) {
      case '/help':
        showHelp();
        break;

      case '/vaults':
        await handleVaultsCommand();
        break;

      case '/vault':
        await handleVaultCommand(args[0]);
        break;

      case '/info':
        await handleInfoCommand();
        break;

      case '/item':
        await handleItemCommand(args);
        break;

      case '/read':
        await handleReadCommand(args);
        break;

      case '/quit':
      case '/exit':
        console.log(chalk.green('Goodbye!'));
        return false; // Signal to stop the loop

      default:
        console.log(chalk.red(`Unknown command: ${commandName}`));
        console.log(chalk.dim('Type /help for available commands.'));
    }
  } else if (command.length > 0) {
    // If it's not a command and not empty, treat it as unknown
    console.log(chalk.red(`Unknown command: ${command}`));
    console.log(chalk.dim('Type /help for available commands.'));
  }

  return true; // Continue the loop
}

async function main() {
  console.log(chalk.green(`Welcome to ${PRODUCT_NAME}!`));
  const opClient = await ensureClient();
  if (opClient.description) {
    console.log(chalk.dim(`Connected via ${opClient.description}`));
  } else {
    console.log(chalk.yellow('Connection information not available.'));
  }
  showHelp();

  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: chalk.cyan('1password> '),
  });

  rl.prompt();

  rl.on('line', async (input: string) => {
    const shouldContinue = await processInput(input);
    if (!shouldContinue) {
      rl.close();
      return;
    }
    rl.prompt();
  });

  rl.on('close', () => {
    console.log(chalk.yellow('\nGoodbye!'));
    process.exit(0);
  });

  // Handle SIGINT (Ctrl+C) gracefully
  process.on('SIGINT', () => {
    console.log(chalk.yellow('\n\nReceived SIGINT, shutting down gracefully...'));
    rl.close();
  });
}

main().catch((error) => {
  console.error(chalk.red('Fatal error:'), error);
  process.exit(1);
});

