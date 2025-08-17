// src/bot.ts
import { Telegraf, Context, Markup } from 'telegraf';
import { session } from 'telegraf/session';
import * as https from 'https';
import * as http from 'http';
import { config } from 'dotenv';

config();

interface SessionData {
  step?: 'waiting_template_input';
  templateMode?: boolean;
}

interface BotContext extends Context {
  session: SessionData;
}

const BOT_TOKEN = process.env.BOT_TOKEN;
const ALLOWED_USERS = process.env.ALLOWED_USERS?.split(',').map(id => parseInt(id.trim(), 10)) || [];
const USE_WEBHOOK = process.env.USE_WEBHOOK === 'true';
const PORT = parseInt(process.env.PORT || '3000', 10);
const WEBHOOK_URL = process.env.WEBHOOK_URL;
const EXTERNAL_WEBHOOK_URL = process.env.EXTERNAL_WEBHOOK_URL;

if (!BOT_TOKEN) {
  console.error('❌ BOT_TOKEN environment variable is required');
  process.exit(1);
}

if (ALLOWED_USERS.length === 0) {
  console.error('❌ ALLOWED_USERS environment variable is required (comma-separated user IDs)');
  process.exit(1);
}

const bot = new Telegraf<BotContext>(BOT_TOKEN);

// Session middleware
bot.use(session({ defaultSession: () => ({}) }));

// Helper function to create and send message data to external webhook
async function forwardToExternalWebhook(ctx: BotContext, messageType: 'image' | 'manual_entry', additionalData?: any) {
  if (!EXTERNAL_WEBHOOK_URL) return;

  const messageData = {
    message_id: ctx.message?.message_id,
    type: messageType,
    from: {
      id: ctx.from?.id,
      username: ctx.from?.username,
      first_name: ctx.from?.first_name,
      last_name: ctx.from?.last_name
    },
    chat: {
      id: ctx.chat?.id,
      type: ctx.chat?.type
    },
    date: ctx.message?.date || Math.floor(Date.now() / 1000),
    text: ctx.message && 'text' in ctx.message ? ctx.message.text : undefined,
    caption: ctx.message && 'caption' in ctx.message ? ctx.message.caption : undefined,
    photo: ctx.message && 'photo' in ctx.message ? ctx.message.photo?.map(p => ({ file_id: p.file_id, file_size: p.file_size })) : undefined,
    additional_data: additionalData
  };

  console.log(`🔄 Forwarding ${messageType} data from user ${ctx.from?.id} to external webhook...`);
  sendToExternalWebhook(messageData).catch(err => {
    console.error('❌ Failed to send to external webhook:', err);
  });
}

// Access control middleware
bot.use((ctx, next) => {
  if (!ctx.from || !ALLOWED_USERS.includes(ctx.from.id)) {
    return ctx.reply('❌ Access denied');
  }
  return next();
});

// Main keyboard
const mainKeyboard = Markup.keyboard([
  ['📸 Upload Receipt'],
  ['✍️ Manual Entry']
]).resize();

// Start command
bot.command('start', (ctx) => {
  const userName = ctx.from?.first_name || 'there';
  ctx.session = {};
  return ctx.reply(
    `Hello ${userName}! 👋\n\nWelcome to your Daily Expense Tracker! Choose an option below:`,
    mainKeyboard
  );
});

// Upload Receipt button
bot.hears('📸 Upload Receipt', (ctx) => {
  ctx.session = {};
  return ctx.reply('Please send me a photo of your receipt. 📷');
});

// Manual Entry button
bot.hears('✍️ Manual Entry', async (ctx) => {
  ctx.session = { step: 'waiting_template_input', templateMode: true };
  
  // Get today's date in YYYY-MM-DD format
  const today = new Date().toISOString().split('T')[0];
  
const templateHeader = `📋 **Template:**`
await ctx.reply(templateHeader);
const templateBody = `
Date: ${today}
Item: 
Cost: 
Tax: 
Notes: `;

  await ctx.reply(templateBody);

  // Send instructions separately
  const instructions = `**Instructions:**
1. Copy the template above
2. Fill in the empty fields with your expense information
3. Send the completed template back to me

**Example:**
Date: ${today}
Item: Lunch at restaurant
Cost: 15.50
Tax: 1.24
Notes: Business meeting with client`;

  return ctx.reply(instructions);
});

// Handle photo uploads
bot.on('photo', async (ctx) => {
  try {
    const photo = ctx.message.photo[ctx.message.photo.length - 1];
    const file = await ctx.telegram.getFile(photo.file_id);
    
    if (!file.file_path) {
      return ctx.reply('❌ Unable to process the photo. Please try again.');
    }

    const fileUrl = `https://api.telegram.org/file/bot${BOT_TOKEN}/${file.file_path}`;
    
    // Get caption text if present
    const caption = ctx.message.caption || '';
    
    // Forward image data to external webhook, including caption if present
    await forwardToExternalWebhook(ctx, 'image', {
      file_id: photo.file_id,
      file_url: fileUrl,
      file_size: photo.file_size,
      caption: caption
    });
    
    const replyMessage = caption 
      ? `✅ Receipt received with message: "${caption}". I'll process it later.`
      : '✅ Receipt received. I\'ll process it later.';
    
    return ctx.reply(replyMessage, mainKeyboard);
  } catch (error) {
    console.error('Error processing receipt:', error);
    return ctx.reply('❌ Error processing receipt. Please try again.');
  }
});

// Parse template input
function parseTemplateInput(text: string) {
  const lines = text.split('\n').map(line => line.trim());
  const data: any = {};
  
  for (const line of lines) {
    const colonIndex = line.indexOf(':');
    if (colonIndex === -1) continue;
    
    const key = line.substring(0, colonIndex).trim().toLowerCase();
    const value = line.substring(colonIndex + 1).trim();
    
    switch (key) {
      case 'date':
        data.date = value;
        break;
      case 'item':
        data.item = value;
        break;
      case 'cost':
        data.cost = value;
        break;
      case 'tax':
        data.tax = value;
        break;
      case 'notes':
        data.notes = value;
        break;
    }
  }
  
  return data;
}

// Handle manual entry template input
bot.on('text', (ctx) => {
  const text = ctx.message.text;
  
  // Skip if it's a button press we've already handled
  if (text === '📸 Upload Receipt' || text === '✍️ Manual Entry') {
    return;
  }

  if (ctx.session.step === 'waiting_template_input') {
    // Parse the template input
    const parsedData = parseTemplateInput(text);
    
    // Validate required fields
    const errors = [];
    
    if (!parsedData.date) {
      errors.push('Date is missing');
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(parsedData.date)) {
      errors.push('Date must be in YYYY-MM-DD format');
    }
    
    if (!parsedData.item || parsedData.item.trim() === '') {
      errors.push('Item description is missing');
    }
    
    if (!parsedData.cost || parsedData.cost.trim() === '') {
      errors.push('Cost is missing');
    } else {
      const cost = parseFloat(parsedData.cost);
      if (isNaN(cost) || cost <= 0) {
        errors.push('Cost must be a valid positive number');
      }
    }
    
    if (parsedData.tax !== undefined && parsedData.tax.trim() !== '') {
      const tax = parseFloat(parsedData.tax);
      if (isNaN(tax) || tax < 0) {
        errors.push('Tax must be a valid number (0 or positive)');
      }
    } else {
      parsedData.tax = '0'; // Default to 0 if not provided or empty
    }
    
    if (!parsedData.notes || parsedData.notes.trim() === '') {
      parsedData.notes = ''; // Default to empty if not provided
    }
    
    if (errors.length > 0) {
      const errorMessage = `❌ Please fix the following issues:\n\n${errors.map(err => `• ${err}`).join('\n')}\n\nPlease copy the template again and fill it in correctly.`;
      return ctx.reply(errorMessage);
    }
    
    // Process the valid data
    const cost = parseFloat(parsedData.cost);
    const tax = parseFloat(parsedData.tax);
    const total = (cost + tax).toFixed(2);
    
    const expenseData = {
      date: parsedData.date,
      item: parsedData.item,
      cost: cost.toFixed(2),
      tax: tax.toFixed(2),
      notes: parsedData.notes
    };
    
    const summary = `✅ I\'ll process it later.!\n\n` +
      `📅 Date: ${expenseData.date}\n` +
      `🛍️ Item: ${expenseData.item}\n` +
      `💰 Cost: $${expenseData.cost}\n` +
      `🏷️ Tax: $${expenseData.tax}\n` +
      `📝 Notes: ${expenseData.notes || 'None'}\n` +
      `💵 Total: $${total}`;
    
    // Forward manual entry data to external webhook
    forwardToExternalWebhook(ctx, 'manual_entry', expenseData);
    
    ctx.session = {};
    return ctx.reply(summary, mainKeyboard);
  } else {
    // User sent text without being in manual entry mode
    return ctx.reply('Please use the buttons below to get started:', mainKeyboard);
  }
});

// Error handling
bot.catch((err, ctx) => {
  console.error('Bot error:', err);
  ctx.reply('❌ An error occurred. Please try again.');
});

// Helper function to send message data to external webhook
async function sendToExternalWebhook(messageData: any): Promise<void> {
  if (!EXTERNAL_WEBHOOK_URL) {
    return; // Skip if no external webhook URL is configured
  }

  try {
    console.log(`📡 Sending message to external webhook: ${EXTERNAL_WEBHOOK_URL}`);
    
    const payload = JSON.stringify({
      timestamp: new Date().toISOString(),
      botId: BOT_TOKEN?.substring(0, 10) + '...', // Partial token for identification
      message: messageData
    });

    console.log(`📝 Payload size: ${Buffer.byteLength(payload)} bytes`);

    const url = new URL(EXTERNAL_WEBHOOK_URL);
    const options = {
      hostname: url.hostname,
      port: url.port || (url.protocol === 'https:' ? 443 : 80),
      path: url.pathname + url.search,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
        'User-Agent': 'TelegramBot/1.0'
      }
    };

    const client = url.protocol === 'https:' ? https : http;
    
    return new Promise((resolve) => {
      const startTime = Date.now();
      
      const req = client.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => data += chunk);
        res.on('end', () => {
          const duration = Date.now() - startTime;
          if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
            console.log(`✅ Message successfully sent to external webhook: ${res.statusCode} (${duration}ms)`);
            resolve();
          } else {
            console.warn(`⚠️ External webhook responded with status: ${res.statusCode} (${duration}ms)`);
            resolve(); // Don't reject to avoid breaking bot functionality
          }
        });
      });

      req.on('error', (err) => {
        const duration = Date.now() - startTime;
        console.error(`❌ Failed to send to external webhook: ${err.message} (${duration}ms)`);
        resolve(); // Don't reject to avoid breaking bot functionality
      });

      req.write(payload);
      req.end();

      // Set timeout
      req.setTimeout(5000, () => {
        req.destroy();
        const duration = Date.now() - startTime;
        console.warn(`⏰ External webhook request timed out after ${duration}ms`);
        resolve();
      });
    });
  } catch (error) {
    console.error('❌ Error preparing external webhook request:', error);
  }
}

// Start the bot
async function startBot() {
  try {
    if (USE_WEBHOOK && WEBHOOK_URL) {
      // Webhook mode for production (Railway deployment)
      console.log('🚀 Starting bot in webhook mode...');
      
      // Extract the webhook path if it exists in the URL
      const webhookPath = process.env.WEBHOOK_PATH || '/webhook';
      
      // Start the webhook server
      await bot.launch({
        webhook: {
          domain: WEBHOOK_URL,
          port: PORT,
          hookPath: webhookPath
        }
      });
      
      console.log(`✅ Bot started in webhook mode on port ${PORT}`);
      console.log(`📡 Webhook URL: ${WEBHOOK_URL}${webhookPath}`);
    } else {
      // Polling mode for development
      console.log('🚀 Starting bot in polling mode...');
      
      // Remove webhook if it exists
      await bot.telegram.deleteWebhook();
      
      // Start polling
      await bot.launch();
      
      console.log('✅ Bot started in polling mode');
    }
    
    console.log(`👥 Allowed users: ${ALLOWED_USERS.join(', ')}`);
    
    if (EXTERNAL_WEBHOOK_URL) {
      console.log(`🔗 External webhook enabled: ${EXTERNAL_WEBHOOK_URL}`);
      console.log(`📨 Image uploads and manual entry confirmations will be forwarded to external webhook`);
    } else {
      console.log(`📭 External webhook disabled - no EXTERNAL_WEBHOOK_URL provided`);
    }
    
    // Graceful shutdown
    process.once('SIGINT', () => bot.stop('SIGINT'));
    process.once('SIGTERM', () => bot.stop('SIGTERM'));
    
  } catch (error) {
    console.error('❌ Failed to start bot:', error);
    process.exit(1);
  }
}

startBot();

/*
DEPLOYMENT TO RAILWAY:

1. Create a new Railway project and connect your GitHub repository

2. Set the following environment variables in Railway dashboard:
   - BOT_TOKEN=your_telegram_bot_token_here
   - ALLOWED_USERS=123456789,987654321 (comma-separated user IDs)
   - USE_WEBHOOK=true
   - WEBHOOK_URL=https://your-railway-app.railway.app
   - WEBHOOK_PATH=/webhook (optional, defaults to /webhook)
   - EXTERNAL_WEBHOOK_URL=https://your-external-service.com/webhook (optional, for message forwarding)
   - PORT=3000 (Railway will set this automatically)

3. Railway will automatically:
   - Install dependencies (npm install)
   - Build the project (npm run build)  
   - Start the app (npm run start)

4. Your bot will run in webhook mode, which is more efficient for production

Note: If Railway provides a specific webhook path (like /webhook-test/uuid/webhook),
set it in the WEBHOOK_PATH environment variable.

External Webhook Integration:
- Set EXTERNAL_WEBHOOK_URL to receive expense data via POST requests
- Data is sent only for: image uploads and completed manual entries
- Not sent for every message (reduces noise)

DEVELOPMENT (Local):

1. Create a .env file:
   BOT_TOKEN=your_telegram_bot_token_here
   ALLOWED_USERS=your_user_id
   USE_WEBHOOK=false
   EXTERNAL_WEBHOOK_URL=https://your-external-service.com/webhook (optional)

2. Run: npm run dev

The bot will use polling mode locally and webhook mode when deployed.

FEATURES:
- ✅ Access control for allowed users only
- ✅ /start command with custom keyboard
- ✅ Receipt photo upload and forwarding (no local storage)
- ✅ Manual entry with clean template-based input (separate template & instructions)
- ✅ Auto-filled date with empty fields for quick completion
- ✅ Template parsing and validation with smart defaults
- ✅ Input validation for dates, costs, and tax amounts
- ✅ Automatic total calculation (cost + tax)
- ✅ Formatted expense summary display
- ✅ Error handling and user feedback
- ✅ Webhook support for production deployment
- ✅ Polling support for development
- ✅ External webhook integration (images & manual entry confirmations only)
*/