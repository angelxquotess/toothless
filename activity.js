require('dotenv').config();
const { Client, GatewayIntentBits, ActivityType } = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildPresences,
  ],
});

// Validazioni
const validStatuses = ['online', 'idle', 'dnd'];
const validActivityTypes = {
  playing: ActivityType.Playing,
  listening: ActivityType.Listening,
  watching: ActivityType.Watching,
  competing: ActivityType.Competing,
};

client.once('ready', () => {
  console.log(`✅ Bot online come ${client.user.tag}`);
});

client.on('messageCreate', async (message) => {
  if (message.author.bot) return;

  // Comando: !activity status tipo attività nome_attività
  if (message.content.startsWith('!activity ')) {
    const args = message.content.slice(10).trim().split(' ');

    const statusArg = args.shift().toLowerCase(); // primo arg = status
    const typeArg = args.shift()?.toLowerCase();  // secondo arg = tipo attività
    const activityName = args.join(' ');          // resto = nome attività

    // Validazioni
    if (!validStatuses.includes(statusArg)) {
      return message.reply(`❌ Status non valido! Scegli tra: ${validStatuses.join(', ')}`);
    }
    if (!validActivityTypes[typeArg]) {
      return message.reply(`❌ Tipo attività non valido! Scegli tra: ${Object.keys(validActivityTypes).join(', ')}`);
    }
    if (!activityName) {
      return message.reply('❌ Devi scrivere il nome dell\'attività!');
    }

    // Imposta presenza
    try {
      await client.user.setPresence({
        status: statusArg,
        activities: [{ name: activityName, type: validActivityTypes[typeArg] }],
      });
      console.log(`📌 Presenza aggiornata: [${statusArg}] ${typeArg} ${activityName}`);
      message.reply(`✅ Presenza impostata su: [${statusArg}] ${typeArg} ${activityName}`);
    } catch (err) {
      console.error('❌ Errore nel settare la presenza:', err);
      message.reply('❌ Errore nel settare la presenza.');
    }
  }
});

client.login(process.env.TOKEN);
