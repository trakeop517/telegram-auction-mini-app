import { config } from './config.js';

function getAdminChatIds() {
  return String(config.adminChatId || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)}
export async function sendAdminMessage(text) {
  const chatIds = getAdminChatIds();
  if (!config.adminBotToken || chatIds.length === 0) {
    console.log('[telegram] ADMIN_BOT_TOKEN or ADMIN_CHAT_ID is empty. Message was not sent.');
    console.log(text);
    return}
  const url = `https://api.telegram.org/bot${config.adminBotToken}/sendMessage`;
  await Promise.all(
    chatIds.map(async (chatId) => {
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text,
            parse_mode: 'HTML',
            disable_web_page_preview: true})})
        if (!response.ok) {
          const body = await response.text();
          console.error(`[telegram] Failed to send message to ${chatId}:`, body);}
      } catch (error) {
        console.error(`[telegram] Failed to send message to ${chatId}:`, error?.message || error)}}))}