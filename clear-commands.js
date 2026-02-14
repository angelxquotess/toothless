
const { REST, Routes } = require('discord.js');
require('dotenv').config();

const TOKEN = process.env.TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;

if (!TOKEN || !CLIENT_ID) {
  console.error('❌ TOKEN o CLIENT_ID mancanti nel file .env');
  process.exit(1);
}

const rest = new REST({ version: '10' }).setToken(TOKEN);

async function clearAllCommands() {
  try {
    console.log('🔄 Iniziando cancellazione di tutti i comandi...');

    // Cancella comandi globali
    console.log('🗑️ Cancellando comandi globali...');
    await rest.put(Routes.applicationCommands(CLIENT_ID), { body: [] });
    console.log('✅ Comandi globali cancellati!');

    // Lista delle guild dove cancellare i comandi
    const guildIds = [
      '1001812966724870144', // Gianlu's House
      '1180841371641331712', // From Profile
      '1189545103396720661', // Test-ata BotTesting
      '1192234527217701004', // FatalityMc 💀🔥
      '1289551239927038063', // FataLoyerEsports
      '1370070872634822708', // Chxcco's community
      '1379793883713503282', // The Ones
      '1396116623437594636'  // The SuperNatural
    ];

    // Cancella comandi per ogni guild
    for (const guildId of guildIds) {
      try {
        console.log(`🗑️ Cancellando comandi per guild ${guildId}...`);
        await rest.put(Routes.applicationGuildCommands(CLIENT_ID, guildId), { body: [] });
        console.log(`✅ Comandi cancellati per guild ${guildId}`);
        
        // Pausa per evitare rate limiting
        await new Promise(resolve => setTimeout(resolve, 1000));
      } catch (error) {
        console.error(`❌ Errore cancellando comandi per guild ${guildId}:`, error.message);
      }
    }

    console.log('✅ Processo di cancellazione completato!');
    console.log('ℹ️ Ora puoi riavviare il bot per ri-registrare i comandi aggiornati.');
    
  } catch (error) {
    console.error('❌ Errore durante la cancellazione:', error.message);
  }
}

// Esegui la cancellazione
clearAllCommands();
