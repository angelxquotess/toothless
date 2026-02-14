const { 
  Client, 
  GatewayIntentBits, 
  Partials, 
  REST, 
  Routes, 
  EmbedBuilder,
  ChannelType,
  PermissionsBitField,
  Events,
  ActivityType,
  Collection,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} = require('discord.js');
const { joinVoiceChannel, createAudioPlayer, createAudioResource, AudioPlayerStatus, VoiceConnectionStatus } = require('@discordjs/voice');
const gtts = require('node-gtts')('it');
const fs = require('fs');
const path = require('path');
const fetch = (() => {
  try {
    // Prova prima fetch nativo (Node.js 18+)
    return globalThis.fetch;
  } catch {
    // Fallback a node-fetch
    return require('node-fetch');
  }
})();
require('dotenv').config();

// Client configuration
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.GuildInvites
  ],
  partials: [Partials.Message, Partials.Channel, Partials.GuildMember]
});

// Environment variables
const TOKEN = process.env.TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID;
const CHANNEL_ID = process.env.CHANNEL_ID;
const KEEP_MESSAGE_ID = process.env.KEEP_MESSAGE_ID;
const MODERATION_CHANNEL_ID = process.env.MODERATION_CHANNEL_ID;
const MUTE_CHANNEL_ID = process.env.MUTE_CHANNEL_ID;

// Verifica che il token sia presente
if (!TOKEN || !CLIENT_ID) {
  console.error('❌ TOKEN o CLIENT_ID mancanti nel file .env');
  process.exit(1);
}

// File paths
const ROLES_FILE = './roles.json';
const CUSTOMIZE = './customize.json';
const CONFIG_FILE = './config.json';
const RUOLI_SOTTO_FILE = './ruolisotto.json';
const MESSAGGI_FILE = './messaggi.json';
const REACTION_ROLES_FILE = './reactionRoles.json';
const INVITES_FILE = './inviti.json';
const MODERAZIONE_FILE = './moderazione.json';
const LOG_IMMUNI_FILE = './logImmuni.json';

// Global variables
let userRoles = {};
let bannedWords = [];
let config = {};
let messaggi = {};
let reactionRolesDB = {};
let storedInvites = {};
let moderazione = {};
let logImmuni = {};
let spamDetection = new Map();
let userMessages = new Map();

// TTS variables
let tts_channels = {};
const TTS_CONFIG_FILE = './tts_config.json';
const ttsConnections = new Map();

// Commands collection
client.commands = new Collection();

// Excluded user IDs for autoroles
const excludedUserIDs = [
    '1398771965266759770', 
    '1397853634309656616', 
    '1175509923094863932', 
    '1370096270957351145', 
    '1123340423751008299', 
    '510016054391734273', 
    '513423712582762502',
    '451379187031343104'
];




const EXCLUDED_GUILD_ID = '1396116623437594636';
const MEMBER_COUNT_CHANNEL_ID = '1397878869133889596';

client.invitesCache = new Map();

// Load data from files
function loadData() {
  if (fs.existsSync(ROLES_FILE)) {
    userRoles = JSON.parse(fs.readFileSync(ROLES_FILE));
  }

  if (fs.existsSync(CUSTOMIZE)) {
    bannedWords = JSON.parse(fs.readFileSync(CUSTOMIZE)).map(w => w.toLowerCase());
  }

  if (fs.existsSync(CONFIG_FILE)) {
    config = JSON.parse(fs.readFileSync(CONFIG_FILE));
  }

  if (fs.existsSync(MESSAGGI_FILE)) {
    messaggi = JSON.parse(fs.readFileSync(MESSAGGI_FILE));
  }

  if (fs.existsSync(REACTION_ROLES_FILE)) {
    reactionRolesDB = JSON.parse(fs.readFileSync(REACTION_ROLES_FILE));
  }

  if (fs.existsSync(INVITES_FILE)) {
    storedInvites = JSON.parse(fs.readFileSync(INVITES_FILE));
  }

  if (fs.existsSync(MODERAZIONE_FILE)) {
    moderazione = JSON.parse(fs.readFileSync(MODERAZIONE_FILE));
  } else {
    moderazione = { whitelist: [], spamDetection: {}, muteHistory: {} };
  }

  if (fs.existsSync(LOG_IMMUNI_FILE)) {
    logImmuni = JSON.parse(fs.readFileSync(LOG_IMMUNI_FILE));
  } else {
    logImmuni = { immuneUsers: [] };
  }
}

// Save functions
function saveRoles() {
  fs.writeFileSync(ROLES_FILE, JSON.stringify(userRoles, null, 2));
}

function saveConfig() {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
}

function saveMessaggi() {
  fs.writeFileSync(MESSAGGI_FILE, JSON.stringify(messaggi, null, 2));
}

function saveReactionRoles() {
  fs.writeFileSync(REACTION_ROLES_FILE, JSON.stringify(reactionRolesDB, null, 2));
}

function saveInvites() {
  fs.writeFileSync(INVITES_FILE, JSON.stringify(storedInvites, null, 2));
}

function saveModerazione() {
  fs.writeFileSync(MODERAZIONE_FILE, JSON.stringify(moderazione, null, 2));
}

function saveLogImmuni() {
  fs.writeFileSync(LOG_IMMUNI_FILE, JSON.stringify(logImmuni, null, 2));
}

function caricaRuoliSotto() {
  try {
    const raw = fs.readFileSync(RUOLI_SOTTO_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('❌ Errore leggendo ruolisotto.json:', err);
    return [];
  }
}

// TTS support functions
function saveTTSConfig() {
  try {
    const config_data = {};
    for (const [channel_id, data] of Object.entries(tts_channels)) {
      config_data[channel_id] = {
        guild_id: data.guild_id,
        enabled: true
      };
    }
    
    fs.writeFileSync(TTS_CONFIG_FILE, JSON.stringify(config_data, null, 2));
    console.log(`Configurazione TTS salvata: ${Object.keys(config_data).length} canali`);
  } catch (error) {
    console.error(`Errore nel salvare la configurazione TTS: ${error}`);
  }
}

async function loadTTSConfig() {
  try {
    if (fs.existsSync(TTS_CONFIG_FILE)) {
      const config_data = JSON.parse(fs.readFileSync(TTS_CONFIG_FILE, 'utf8'));
      const originalCount = Object.keys(config_data).length;
      
      let loaded_count = 0;
      let cleaned_channels = [];
      
      for (const [channel_id_str, data] of Object.entries(config_data)) {
        const channel_id = parseInt(channel_id_str);
        const text_channel = client.channels.cache.get(channel_id.toString());
        
        if (text_channel && data.enabled) {
          tts_channels[channel_id] = {
            guild_id: data.guild_id
          };
          loaded_count++;
          console.log(`✅ Caricato canale TTS: #${text_channel.name}`);
        } else {
          console.log(`🗑️ Rimosso canale TTS non valido: ${channel_id}`);
          cleaned_channels.push(channel_id_str);
        }
      }
      
      // Pulisci automaticamente i canali non validi dal file di configurazione
      if (cleaned_channels.length > 0) {
        for (const channelId of cleaned_channels) {
          delete config_data[channelId];
        }
        fs.writeFileSync(TTS_CONFIG_FILE, JSON.stringify(config_data, null, 2));
        console.log(`🧹 Puliti ${cleaned_channels.length} canali non validi dalla configurazione`);
      }
      
      console.log(`🔄 Configurazione TTS caricata: ${loaded_count}/${originalCount} canali attivi`);
    }
  } catch (error) {
    console.error(`❌ Errore nel caricare la configurazione TTS: ${error}`);
  }
}

async function playTTS(text, voiceChannel, guild) {
  try {
    console.log(`🎵 Tentativo di riproduzione TTS: "${text}" nel canale ${voiceChannel.name}`);
    
    let connection = ttsConnections.get(guild.id);
    
    // Verifica se la connessione esistente è ancora valida
    if (connection) {
      if (connection.state.status === VoiceConnectionStatus.Destroyed || 
          connection.state.status === VoiceConnectionStatus.Disconnected) {
        console.log(`🔄 Connessione vocale non valida, rimuovo dalla cache`);
        ttsConnections.delete(guild.id);
        connection = null;
      }
    }
    
    if (!connection) {
      console.log(`🔌 Creando nuova connessione vocale per ${guild.name}`);
      connection = joinVoiceChannel({
        channelId: voiceChannel.id,
        guildId: guild.id,
        adapterCreator: guild.voiceAdapterCreator,
      });
      
      // Aggiungi gestori degli errori alla connessione
      connection.on('error', (error) => {
        console.error(`❌ Errore connessione vocale TTS: ${error.message}`);
        ttsConnections.delete(guild.id);
      });
      
      connection.on(VoiceConnectionStatus.Disconnected, () => {
        console.log(`🔌 Connessione vocale TTS disconnessa per ${guild.name}`);
        ttsConnections.delete(guild.id);
      });
      
      ttsConnections.set(guild.id, connection);
    }

    // Aspetta che la connessione sia pronta con timeout
    console.log(`⏳ Aspettando connessione vocale...`);
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Timeout connessione vocale'));
      }, 15000);

      if (connection.state.status === VoiceConnectionStatus.Ready) {
        clearTimeout(timeout);
        resolve();
        return;
      }

      const onReady = () => {
        clearTimeout(timeout);
        connection.off(VoiceConnectionStatus.Ready, onReady);
        connection.off(VoiceConnectionStatus.Disconnected, onDisconnected);
        resolve();
      };

      const onDisconnected = () => {
        clearTimeout(timeout);
        connection.off(VoiceConnectionStatus.Ready, onReady);
        connection.off(VoiceConnectionStatus.Disconnected, onDisconnected);
        reject(new Error('Connessione vocale disconnessa'));
      };

      connection.on(VoiceConnectionStatus.Ready, onReady);
      connection.on(VoiceConnectionStatus.Disconnected, onDisconnected);
    });

    console.log(`✅ Connessione vocale stabilita`);

    // Genera il file audio TTS
    const filename = `tts_${Date.now()}_${Math.random().toString(36).substr(2, 9)}.wav`;
    const filepath = path.join(__dirname, filename);
    
    console.log(`🎙️ Generando audio TTS: ${filename}`);
    await new Promise((resolve, reject) => {
      gtts.save(filepath, text, (err) => {
        if (err) {
          console.error('❌ Errore generazione TTS:', err);
          reject(err);
        } else {
          console.log(`✅ File TTS generato: ${filepath}`);
          resolve();
        }
      });
    });

    // Verifica che il file esista
    if (!fs.existsSync(filepath)) {
      throw new Error('File TTS non trovato dopo la generazione');
    }

    // Crea il player audio
    const player = createAudioPlayer();
    const resource = createAudioResource(filepath, {
      inputType: 'opus',
      inlineVolume: true
    });
    
    console.log(`🔊 Avviando riproduzione audio...`);
    connection.subscribe(player);
    player.play(resource);

    // Aspetta che l'audio finisca
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        console.log('⏰ Timeout riproduzione audio');
        resolve();
      }, 30000);

      player.on(AudioPlayerStatus.Idle, () => {
        clearTimeout(timeout);
        console.log(`✅ Riproduzione TTS completata`);
        resolve();
      });

      player.on(AudioPlayerStatus.Error, (error) => {
        clearTimeout(timeout);
        console.error('❌ Errore riproduzione audio:', error);
        resolve();
      });
    });

    // Pulisci il file temporaneo
    try {
      if (fs.existsSync(filepath)) {
        fs.unlinkSync(filepath);
        console.log(`🗑️ File TTS temporaneo eliminato: ${filename}`);
      }
    } catch (err) {
      console.error('❌ Errore nella pulizia del file TTS:', err);
    }

  } catch (error) {
    console.error(`❌ Errore nel riprodurre il TTS automatico: ${error.message}`);
  }
}

// Load commands from commands folder
function loadCommands() {
  const commandsPath = path.join(__dirname, 'commands');
  if (!fs.existsSync(commandsPath)) {
    console.log('❌ Cartella commands non trovata');
    return [];
  }

  const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));
  const commands = [];

  for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const command = require(filePath);

    if (Array.isArray(command.data)) {
      // Multiple commands in one file
      for (const cmd of command.data) {
        client.commands.set(cmd.name, { ...command, data: cmd });
        commands.push(cmd.toJSON());
      }
    } else if (command.data) {
      // Single command
      client.commands.set(command.data.name, command);
      commands.push(command.data.toJSON());
    }
  }

  return commands;
}

// Register commands for all guilds
async function registerCommands() {
  try {
    const commands = loadCommands();
    const commandRest = new REST({ version: '10' }).setToken(TOKEN);

    console.log(`🔄 Registrando ${commands.length} comandi per ${client.guilds.cache.size} server...`);

    for (const [guildId, guild] of client.guilds.cache) {
      try {
        await commandRest.put(
          Routes.applicationGuildCommands(CLIENT_ID, guildId),
          { body: commands }
        );
        console.log(`✅ Comandi registrati per ${guild.name} (${guildId})`);

        // Piccola pausa per evitare rate limiting
        await new Promise(resolve => setTimeout(resolve, 100));
      } catch (error) {
        console.error(`❌ Errore registrando comandi per ${guild.name}:`, error.message);
      }
    }

    console.log('✅ Registrazione comandi completata!');
  } catch (error) {
    console.error('❌ Errore durante la registrazione dei comandi:', error.message);
  }
}

// Custom role functions
async function getOrCreateCustomRole(guild, member) {
  // Controlla se l'utente ha già un ruolo registrato
  if (userRoles[member.id]) {
    const role = guild.roles.cache.get(userRoles[member.id]);
    if (role && member.roles.cache.has(role.id)) {
      console.log(`✅ Ruolo esistente trovato per ${member.user.tag}: ${role.name}`);
      return role;
    } else {
      // Ruolo non esiste più o non è assegnato, pulisci il database
      delete userRoles[member.id];
      saveRoles();
      console.log(`🔄 Ruolo obsoleto rimosso dal database per ${member.user.tag}`);
    }
  }

  // Controlla se esiste già un ruolo con il nome dell'utente
  const existingRole = guild.roles.cache.find(role => 
    role.name === member.user.username && !role.managed
  );

  if (existingRole) {
    // Se il ruolo esiste ma non è assegnato all'utente, assegnalo
    if (!member.roles.cache.has(existingRole.id)) {
      await member.roles.add(existingRole);
      console.log(`✅ Ruolo esistente riassegnato a ${member.user.tag}: ${existingRole.name}`);
    }

    userRoles[member.id] = existingRole.id;
    saveRoles();
    return existingRole;
  }

  // Crea un nuovo ruolo solo se non ne esiste uno
  console.log(`🔄 Creando nuovo ruolo per ${member.user.tag}...`);
  const role = await guild.roles.create({
    name: `${member.user.username}`,
    reason: `Ruolo personalizzato per ${member.user.tag}`,
    permissions: [],
  });

  await member.roles.add(role);
  userRoles[member.id] = role.id;
  saveRoles();

  console.log(`✅ Ruolo ${role.name} creato e registrato per ${member.user.tag}`);

  // Send notification
  const notificationChannelId = '1407727598456541294';
  const notificationChannel = guild.channels.cache.get(notificationChannelId);
  if (notificationChannel) {
    try {
      await notificationChannel.send(`ruolo <@&${role.id}> creato per ${member}`);
      console.log(`✅ Notifica inviata per nuovo ruolo: ${role.name} per ${member.user.tag}`);
    } catch (error) {
      console.error('❌ Errore invio notifica nuovo ruolo:', error);
    }
  } else {
    console.error(`❌ Canale notifiche non trovato: ${notificationChannelId}`);
  }

  return role;
}

async function createRolesForAllMembers(guild) {
  if (!guild || guild.id !== GUILD_ID) return;

  await guild.members.fetch();
  console.log(`🔄 Inizio creazione ruoli per ${guild.members.cache.size} membri...`);

  let processedCount = 0;
  const totalMembers = guild.members.cache.filter(member => !member.user.bot).size;

  for (const member of guild.members.cache.values()) {
    if (member.user.bot) continue;

    try {
      // Controlla se l'utente ha già un ruolo personalizzato
      if (userRoles[member.id]) {
        const existingRoleId = userRoles[member.id];
        const existingRole = guild.roles.cache.get(existingRoleId);

        if (existingRole && member.roles.cache.has(existingRoleId)) {
          console.log(`✅ ${member.user.tag} ha già un ruolo personalizzato: ${existingRole.name}`);
          processedCount++;
          continue;
        } else {
          // Ruolo non esiste più o non è assegnato, rimuovi dal database
          delete userRoles[member.id];
          saveRoles();
          console.log(`🔄 Ruolo obsoleto rimosso per ${member.user.tag}`);
        }
      }

      // Controlla se l'utente ha già un ruolo con il suo nome
      const existingCustomRole = guild.roles.cache.find(role => 
        role.name === member.user.username && 
        !role.managed && 
        member.roles.cache.has(role.id)
      );

      if (existingCustomRole) {
        console.log(`✅ ${member.user.tag} ha già un ruolo personalizzato esistente: ${existingCustomRole.name}`);
        userRoles[member.id] = existingCustomRole.id;
        saveRoles();
        processedCount++;
        continue;
      }

      console.log(`🔄 Creando ruolo per ${member.user.tag}... (${processedCount + 1}/${totalMembers})`);
      await getOrCreateCustomRole(guild, member);
      processedCount++;

      // Pausa di 1 secondo tra ogni creazione per evitare rate limiting
      await new Promise(resolve => setTimeout(resolve, 1000));

    } catch (e) {
      console.error(`❌ Errore creando ruolo per ${member.user.tag}:`, e);
      processedCount++;

      // Pausa più lunga in caso di errore
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }

  console.log(`✅ Processo completato! Processati ${processedCount}/${totalMembers} membri`);
}

// Member count update function
async function aggiornaCanaleMembri() {
  try {
    const channel = await client.channels.fetch(MEMBER_COUNT_CHANNEL_ID);
    if (!channel || channel.type !== ChannelType.GuildVoice) {
      return;
    }

    await channel.guild.members.fetch();
    const numeroMembri = channel.guild.members.cache.filter(member => !member.user.bot).size;
    const nuovoNome = `Naturals: ${numeroMembri}`;

    if (channel.name !== nuovoNome) {
      await channel.setName(nuovoNome);
    }
  } catch (err) {
    console.error('❌ Errore aggiornando il voice channel:', err.message);
  }
}

// Funzione per aggiornare la leaderboard automatica
async function aggiornaLeaderboardAutomatica() {
  try {
    // Controlla tutte le guild configurate per la leaderboard
    for (const [guildId, guild] of client.guilds.cache) {
      const leaderboardConfig = config.leaderboard?.[guildId];
      if (!leaderboardConfig || !leaderboardConfig.enabled) continue;

      const leaderboardChannel = guild.channels.cache.get(leaderboardConfig.channelId);
      if (!leaderboardChannel) continue;

    try {
        // Fetch membri del server
        await guild.members.fetch();
        const membriServer = guild.members.cache;
        const leaderboardData = [];

        // Prepara i dati della leaderboard
        for (const [userId, messageCount] of Object.entries(messaggi)) {
          const member = membriServer.get(userId);
          if (member && !member.user.bot && messageCount > 0) {
            leaderboardData.push({
              userId,
              username: member.user.username,
              displayName: member.displayName,
              messageCount: messageCount
            });
          }
        }

        // Ordina per numero di messaggi
        leaderboardData.sort((a, b) => b.messageCount - a.messageCount);

        if (leaderboardData.length === 0) continue;

        // Crea l'embed
        const embed = new EmbedBuilder()
          .setTitle('🏆 Leaderboard Messaggi - Live (Completa)')
          .setColor('#FFD700')
          .setFooter({ 
            text: `${guild.name} • Aggiornato ogni 10 minuti • Tutti gli utenti`,
            iconURL: guild.iconURL()
          })
          .setTimestamp();

        let description = '';

        // Mostra TUTTI gli utenti invece di limitarsi ai top 15
        for (let i = 0; i < leaderboardData.length; i++) {
          const userData = leaderboardData[i];
          let medal = '';

          switch (i) {
            case 0:
              medal = '🥇';
              break;
            case 1:
              medal = '🥈';
              break;
            case 2:
              medal = '🥉';
              break;
            default:
              medal = `**${i + 1}.**`;
          }

          description += `${medal} **${userData.displayName}** - ${userData.messageCount.toLocaleString()} messaggi\n`;
        }

        // Se la descrizione è troppo lunga per Discord (max 4096 caratteri), dividi in più embed
        if (description.length > 4000) {
          const lines = description.split('\n');
          const chunks = [];
          let currentChunk = '';

          for (const line of lines) {
            if ((currentChunk + line + '\n').length > 4000) {
              chunks.push(currentChunk);
              currentChunk = line + '\n';
            } else {
              currentChunk += line + '\n';
            }
          }
          if (currentChunk) chunks.push(currentChunk);

          // Invia il primo embed con le statistiche
          embed.setDescription(chunks[0]);

          // Aggiungi statistiche totali solo al primo embed
          const totalMessages = leaderboardData.reduce((sum, user) => sum + user.messageCount, 0);
          embed.addFields({
            name: '📊 Statistiche Totali',
            value: `👥 **Utenti attivi:** ${leaderboardData.length}\n💬 **Messaggi totali:** ${totalMessages.toLocaleString()}\n⏰ **Prossimo aggiornamento:** <t:${Math.floor((Date.now() + 600000) / 1000)}:R>`,
            inline: false
          });

          // Cerca il messaggio della leaderboard esistente
          const messages = await leaderboardChannel.messages.fetch({ limit: 50 });
          const existingLeaderboards = messages.filter(msg => 
            msg.author.id === client.user.id && 
            msg.embeds.length > 0 && 
            msg.embeds[0].title && 
            msg.embeds[0].title.includes('Leaderboard Messaggi - Live')
          );

          // Elimina i vecchi messaggi della leaderboard
          for (const oldMsg of existingLeaderboards.values()) {
            try {
              await oldMsg.delete();
            } catch (e) {
              console.log('Impossibile eliminare vecchio messaggio leaderboard');
            }
          }

          // Invia tutti i chunk
          await leaderboardChannel.send({ embeds: [embed] });

          // Invia gli embed aggiuntivi se necessario
          for (let i = 1; i < chunks.length; i++) {
            const additionalEmbed = new EmbedBuilder()
              .setTitle(`🏆 Leaderboard Messaggi - Live (Parte ${i + 1})`)
              .setColor('#FFD700')
              .setDescription(chunks[i]);

            await leaderboardChannel.send({ embeds: [additionalEmbed] });
          }

          console.log(`✅ Leaderboard automatica completa aggiornata per ${guild.name} (${chunks.length} parti)`);
          continue;
        }

        embed.setDescription(description);

        // Aggiungi statistiche totali
        const totalMessages = leaderboardData.reduce((sum, user) => sum + user.messageCount, 0);
        embed.addFields({
          name: '📊 Statistiche Totali',
          value: `👥 **Utenti attivi:** ${leaderboardData.length}\n💬 **Messaggi totali:** ${totalMessages.toLocaleString()}\n⏰ **Prossimo aggiornamento:** <t:${Math.floor((Date.now() + 600000) / 1000)}:R>`,
          inline: false
        });

        // Cerca il messaggio della leaderboard esistente
        const messages = await leaderboardChannel.messages.fetch({ limit: 50 });
        const existingLeaderboard = messages.find(msg => 
          msg.author.id === client.user.id && 
          msg.embeds.length > 0 && 
          msg.embeds[0].title && 
          msg.embeds[0].title.includes('Leaderboard Messaggi - Live')
        );

        if (existingLeaderboard) {
          // Aggiorna il messaggio esistente
          await existingLeaderboard.edit({ embeds: [embed] });
          console.log(`✅ Leaderboard automatica aggiornata per ${guild.name}`);
        } else {
          // Invia nuovo messaggio
          await leaderboardChannel.send({ embeds: [embed] });
          console.log(`✅ Nuova leaderboard automatica creata per ${guild.name}`);
        }

      } catch (guildError) {
        console.error(`❌ Errore aggiornando leaderboard per ${guild.name}:`, guildError);
      }
    }

  } catch (error) {
    console.error('❌ Errore generale leaderboard automatica:', error);
  }
}



// Ready event
client.once('ready', async () => {
  console.log(`🤖 Bot avviato come ${client.user.tag}!`);

  // Load all data
  loadData();

  // Load TTS configuration
  await loadTTSConfig();

  // Initialize invite cache properly
  client.invites = new Map();
  for (const guild of client.guilds.cache.values()) {
    try {
      const invites = await guild.invites.fetch();
      client.invites.set(guild.id, new Map(invites.map(inv => [inv.code, inv.uses])));
      client.invitesCache.set(guild.id, new Map(invites.map(inv => [inv.code, inv.uses])));
      console.log(`✅ Cache inviti caricata per ${guild.name}: ${invites.size} inviti`);
    } catch (error) {
      console.error(`❌ Errore caricamento inviti per ${guild.name}:`, error.message);
    }
  }

  // Register commands for all guilds
  await registerCommands();

  // Create roles for specific guild
  if (GUILD_ID) {
    const guild = client.guilds.cache.get(GUILD_ID);
    if (guild) {
      await createRolesForAllMembers(guild);
    }
  }

  // Start member count updater
  setInterval(aggiornaCanaleMembri, 10000);

  // Start role reordering for specific guild every 30 seconds
  if (GUILD_ID) {
    setInterval(async () => {
      const ruoliSotto = caricaRuoliSotto();
      const guild = client.guilds.cache.get(GUILD_ID);
      if (!guild || ruoliSotto.length === 0) return;

      try {
        // Controlla se il bot ha il permesso "Manage Roles"
        const botMember = guild.members.cache.get(client.user.id);
        if (!botMember || !botMember.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
          return;
        }

        await guild.roles.fetch();
        const everyoneRole = guild.roles.everyone;
        const botHighestRole = botMember.roles.highest;

        // Trova SOLO i ruoli specificati in ruolisotto.json
        const ruoliSpeciali = [];
        for (const roleId of ruoliSotto) {
          const role = guild.roles.cache.get(roleId);
          if (role && 
              role.id !== everyoneRole.id && 
              role.position < botHighestRole.position && 
              !role.managed) {
            ruoliSpeciali.push(role);
          }
        }

        if (ruoliSpeciali.length === 0) return;

        // Ottieni tutti i ruoli del server (esclusi everyone e managed)
        const allRoles = Array.from(guild.roles.cache.values())
          .filter(r => r.id !== everyoneRole.id && !r.managed && r.position < botHighestRole.position)
          .sort((a, b) => a.position - b.position); // Ordina per posizione crescente

        const ruoliSpecialiIds = new Set(ruoliSotto);
        const ruoliNormali = allRoles.filter(role => !ruoliSpecialiIds.has(role.id));

        // Verifica se i ruoli speciali sono già tutti in fondo
        const maxPosSpeciali = Math.max(...ruoliSpeciali.map(r => r.position));
        const minPosNormali = ruoliNormali.length > 0 ? Math.min(...ruoliNormali.map(r => r.position)) : 999;

        // Se tutti i ruoli speciali sono già sotto tutti i ruoli normali, non fare nulla
        if (maxPosSpeciali < minPosNormali) {
          return; // Già ordinati correttamente
        }

        console.log(`🔄 Riordinando ${ruoliSpeciali.length} ruoli speciali al fondo...`);

        // Crea array di aggiornamenti posizioni
        const updates = [];

        // Prima sposta tutti i ruoli normali nelle posizioni più alte
        ruoliNormali.forEach((role, index) => {
          const newPosition = ruoliSpeciali.length + index + 1;
          updates.push({ role: role.id, position: newPosition });
        });

        // Poi sposta i ruoli speciali nelle posizioni più basse (1, 2, 3...)
        ruoliSpeciali.forEach((role, index) => {
          updates.push({ role: role.id, position: index + 1 });
        });

        // Applica le modifiche
        await guild.roles.setPositions(updates);
        console.log(`✅ ${ruoliSpeciali.length} ruoli speciali spostati al fondo della lista`);

      } catch (error) {
        if (error.code === 50013) {
          console.error(`❌ Permessi insufficienti per riordinare i ruoli.`);
        } else if (error.code === 50028) {
          console.error(`❌ Rate limit raggiunto nel riordinare i ruoli.`);
        } else {
          console.error(`❌ Errore nel riordinare i ruoli:`, error.message);
        }
      }
    }, 30000); // Ogni 30 secondi
  }

  // Sistema leaderboard automatica - aggiorna ogni 10 minuti
  setInterval(async () => {
    await aggiornaLeaderboardAutomatica();
  }, 600000); // Ogni 10 minuti

  // Aggiorna subito la leaderboard all'avvio
  setTimeout(async () => {
    await aggiornaLeaderboardAutomatica();
  }, 10000); // 10 secondi dopo l'avvio
});

// Interaction handlers
client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand() && !interaction.isButton()) return;

  // Button interactions for reaction roles
  if (interaction.isButton() && interaction.customId.startsWith('rr_')) {
    const roleId = interaction.customId.slice(3);
    const member = interaction.member;

    if (!member) {
      return interaction.reply({ content: '❌ Errore: membro non trovato.', ephemeral: true });
    }

    const hasRole = member.roles.cache.has(roleId);

    try {
      if (hasRole) {
        await member.roles.remove(roleId);
        return interaction.reply({ content: `🗑️ Ruolo rimosso.`, ephemeral: true });
      } else {
        await member.roles.add(roleId);
        return interaction.reply({ content: `✅ Ruolo aggiunto.`, ephemeral: true });
      }
    } catch (error) {
      console.error('Errore gestione ruolo:', error);
      if (!interaction.replied && !interaction.deferred) {
        return interaction.reply({ content: '❌ Non posso modificare i tuoi ruoli.', ephemeral: true });
      }
    }
    return;
  }

  // Button interactions for tickets
  if (interaction.isButton()) {
    if (interaction.customId === 'create_ticket') {
      // Defer la risposta per evitare timeout
      await interaction.deferReply({ ephemeral: true });
      const ticketConfig = config.ticket?.[interaction.guild.id];
      if (!ticketConfig) {
        return interaction.reply({ content: '❌ Sistema ticket non configurato.', ephemeral: true });
      }

      const categoria = interaction.guild.channels.cache.get(ticketConfig.categoryId);
      const staffRole = interaction.guild.roles.cache.get(ticketConfig.staffRoleId);

      if (!categoria || !staffRole) {
        return interaction.reply({ content: '❌ Configurazione ticket non valida.', ephemeral: true });
      }

      const existingTicket = interaction.guild.channels.cache.find(ch => 
        ch.name === `ticket-${interaction.user.username.toLowerCase()}` && 
        ch.parent && ch.parent.id === categoria.id
      );

      if (existingTicket) {
        return interaction.reply({ content: `❌ Hai già un ticket aperto: ${existingTicket}`, ephemeral: true });
      }

      try {
        const ticketChannel = await interaction.guild.channels.create({
          name: `ticket-${interaction.user.username.toLowerCase()}`,
          type: ChannelType.GuildText,
          parent: categoria,
          permissionOverwrites: [
            {
              id: interaction.guild.roles.everyone.id,
              deny: [PermissionsBitField.Flags.ViewChannel]
            },
            {
              id: interaction.user.id,
              allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory]
            },
            {
              id: staffRole.id,
              allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory]
            }
          ]
        });

        const welcomeEmbed = new EmbedBuilder()
          .setColor('#00ff00')
          .setTitle('🎫 Ticket Creato')
          .setDescription(`Ciao ${interaction.user}, il tuo ticket è stato creato!\nLo staff ti risponderà il prima possibile.`)
          .setFooter({ text: 'Clicca il bottone rosso per chiudere il ticket' });

        const closeButton = new ActionRowBuilder()
          .addComponents(
            new ButtonBuilder()
              .setCustomId('close_ticket')
              .setLabel('Chiudi Ticket')
              .setStyle(ButtonStyle.Danger)
              .setEmoji('🔒')
          );

        await ticketChannel.send({ content: `${interaction.user} ${staffRole}`, embeds: [welcomeEmbed], components: [closeButton] });

        await interaction.editReply({ content: `✅ Ticket creato: ${ticketChannel}` });

      } catch (error) {
        console.error('Errore creazione ticket:', error);
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: '❌ Errore durante la creazione del ticket.', ephemeral: true });
        } else {
          await interaction.editReply({ content: '❌ Errore durante la creazione del ticket.' });
        }
      }
      return;
    }

    if (interaction.customId === 'confirm_close') {
      if (!interaction.channel.name.startsWith('ticket-')) {
        return interaction.reply({ content: '❌ Errore: questo non è un canale ticket.', ephemeral: true });
      }

      await interaction.deferReply();

      try {
        // Create transcript before deleting
        const messages = await interaction.channel.messages.fetch({ limit: 100 });
        const transcript = messages.reverse().map(msg => 
          `[${msg.createdAt.toLocaleString()}] ${msg.author.tag}: ${msg.content}`
        ).join('\n');

        // Send to log channel
        const logChannelId = '1405130173799464961';
        const logChannel = interaction.guild.channels.cache.get(logChannelId);

        if (logChannel) {
          try {
            await logChannel.send({
              content: `📄 **Log Ticket Chiuso:** ${interaction.channel.name}`,
              files: [{
                attachment: Buffer.from(transcript, 'utf-8'),
                name: `ticket-${interaction.channel.name}-${Date.now()}.txt`
              }]
            });
          } catch (logError) {
            console.error('Errore invio log al canale:', logError);
          }
        }

        // Try to send transcript to user
        const ticketCreator = interaction.guild.members.cache.find(m => 
          interaction.channel.name.includes(m.user.username.toLowerCase())
        );

        if (ticketCreator) {
          try {
            await ticketCreator.send({
              content: `📄 Trascrizione del tuo ticket **${interaction.channel.name}**:`,
              files: [{
                attachment: Buffer.from(transcript, 'utf-8'),
                name: `ticket-${interaction.channel.name}-${Date.now()}.txt`
              }]
            });
          } catch (dmError) {
            console.log('Impossibile inviare trascrizione in DM');
          }
        }

        await interaction.editReply('✅ Ticket chiuso!');
        setTimeout(() => interaction.channel.delete(), 5000);
      } catch (error) {
        console.error('Errore chiusura ticket:', error);
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: '❌ Errore durante la chiusura del ticket.', ephemeral: true });
        } else {
          await interaction.editReply('❌ Errore durante la chiusura del ticket.');
        }
      }
      return;
    }

    if (interaction.customId === 'cancel_close') {
      await interaction.reply({ content: '❌ Chiusura ticket annullata.', ephemeral: true });
      return;
    }

    if (interaction.customId === 'close_ticket') {
      if (!interaction.channel.name.startsWith('ticket-')) {
        return interaction.reply({ content: '❌ Errore: questo non è un canale ticket.', ephemeral: true });
      }

      try {

      const embed = new EmbedBuilder()
        .setColor('#ff0000')
        .setTitle('🔒 Chiusura Ticket')
        .setDescription('Sei sicuro di voler chiudere questo ticket?')
        .setFooter({ text: 'Questa azione è irreversibile' });

      const row = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId('confirm_close')
            .setLabel('Conferma')
            .setStyle(ButtonStyle.Danger)
            .setEmoji('✅'),
          new ButtonBuilder()
            .setCustomId('cancel_close')
            .setLabel('Annulla')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('❌')
        );

      await interaction.reply({ embeds: [embed], components: [row] });
      } catch (error) {
        console.error('Errore bottone close ticket:', error);
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: '❌ Errore durante l\'operazione.', ephemeral: true });
        }
      }
      return;
    }

    // Gestione bottoni dashboard temporary voice chat
    if (interaction.customId.startsWith('tempvoice_')) {
      const tempVoiceConfig = config.tempvoice?.[interaction.guild.id];
      if (!tempVoiceConfig) {
        return interaction.reply({ content: '❌ Sistema temporary voice non configurato.', ephemeral: true });
      }

      const [action, voiceChannelId] = interaction.customId.replace('tempvoice_', '').split('_');
      const roomInfo = tempVoiceConfig.activeRooms[voiceChannelId];

      if (!roomInfo) {
        return interaction.reply({ content: '❌ Stanza vocale non trovata.', ephemeral: true });
      }

      if (interaction.user.id !== roomInfo.ownerId) {
        return interaction.reply({ content: '❌ Solo il proprietario della stanza può usare questi controlli.', ephemeral: true });
      }

      const voiceChannel = interaction.guild.channels.cache.get(voiceChannelId);
      if (!voiceChannel) {
        return interaction.reply({ content: '❌ Canale vocale non trovato.', ephemeral: true });
      }

      try {
        switch (action) {
          case 'lock':
            await voiceChannel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
              Connect: false
            });
            await interaction.reply({ content: '🔒 Stanza bloccata!', ephemeral: true });
            break;

          case 'unlock':
            await voiceChannel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
              Connect: true
            });
            await interaction.reply({ content: '🔓 Stanza sbloccata!', ephemeral: true });
            break;

          case 'limit':
            await interaction.reply({ content: '💬 Scrivi il numero massimo di utenti (0=99):', ephemeral: true });

            const limitCollector = interaction.channel.createMessageCollector({
              filter: m => m.author.id === interaction.user.id,
              time: 30000,
              max: 1
            });

            limitCollector.on('collect', async msg => {
              const limit = parseInt(msg.content);
              if (isNaN(limit) || limit < 0 || limit > 99) {
                await msg.reply('❌ Bro che cazzo non ti è chiaro.. ti ho detto da 0 a 99');
                return;
              }

              // Se è 0, rimuovi il limite (Discord usa 0 per nessun limite)
              const actualLimit = limit === 0 ? 0 : limit;
              await voiceChannel.setUserLimit(actualLimit);
              await msg.reply(`✅ Limite utenti impostato a: **${limit === 0 ? 'Nessun limite' : limit}**`);
              await msg.delete();
            });
            break;

          case 'rename':
            await interaction.reply({ 
              content: '✏️ Scrivi il nuovo nome per la stanza:', 
              ephemeral: true 
            });

            const nameCollector = interaction.channel.createMessageCollector({
              filter: m => m.author.id === interaction.user.id,
              time: 30000,
              max: 1
            });

            nameCollector.on('collect', async msg => {
              const newName = msg.content.slice(0, 32);
              await voiceChannel.setName(`🔊 ${newName}`);
              await msg.reply(`✅ Stanza rinominata in: **${newName}**`);
              await msg.delete();
            });
            break;

          case 'hide':
            const isHidden = !voiceChannel.permissionsFor(interaction.guild.roles.everyone).has(PermissionsBitField.Flags.ViewChannel);

            await voiceChannel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
              ViewChannel: isHidden
            });

            await interaction.reply({ 
              content: isHidden ? '👁️ Stanza ora visibile!' : '🙈 Stanza nascosta!', 
              ephemeral: true 
            });
            break;

          case 'kick':
            if (voiceChannel.members.size <= 1) {
              return interaction.reply({ content: '❌ Non ci sono utenti da kickare.', ephemeral: true });
            }

            const members = voiceChannel.members.filter(m => m.id !== interaction.user.id);
            if (members.size === 0) {
              return interaction.reply({ content: '❌ Non ci sono altri utenti da kickare.', ephemeral: true });
            }

            const memberList = members.map(m => `${m.user.tag}`).join('\n');
            await interaction.reply({ 
              content: `👢 Utenti nella stanza:\n\`\`\`${memberList}\`\`\`\nMenziona l'utente che vuoi kickare:`, 
              ephemeral: true 
            });

            const kickCollector = interaction.channel.createMessageCollector({
              filter: m => m.author.id === interaction.user.id,
              time: 30000,
              max: 1
            });

            kickCollector.on('collect', async msg => {
              const mentionedUser = msg.mentions.users.first();
              if (!mentionedUser) {
                return msg.reply('❌ Devi menzionare un utente valido.');
              }

              const memberToKick = voiceChannel.members.get(mentionedUser.id);
              if (!memberToKick) {
                return msg.reply('❌ Questo utente non è nella stanza vocale.');
              }

              if (memberToKick.id === interaction.user.id) {
                return msg.reply('❌ Non puoi kickare te stesso.');
              }

              await memberToKick.voice.disconnect();
              await msg.reply(`✅ ${mentionedUser.tag} è stato kickato dalla stanza.`);
              await msg.delete();
            });
            break;

          case 'invite':
            await interaction.reply({ 
              content: '📧 Menziona l\'utente che vuoi invitare:', 
              ephemeral: true 
            });

            const inviteCollector = interaction.channel.createMessageCollector({
              filter: m => m.author.id === interaction.user.id,
              time: 30000,
              max: 1
            });

            inviteCollector.on('collect', async msg => {
              const mentionedUser = msg.mentions.users.first();
              if (!mentionedUser) {
                await msg.reply('❌ Devi menzionare un utente valido.');
                return;
              }

              const member = interaction.guild.members.cache.get(mentionedUser.id);
              if (!member) {
                await msg.reply('❌ Utente non trovato nel server.');
                return;
              }

              await voiceChannel.permissionOverwrites.edit(member, {
                ViewChannel: true,
                Connect: true
              });

              // Send DM notification
              try {
                await mentionedUser.send(`Ciao Bro sei stato invitato a <#${voiceChannelId}> ⬅️ clicca qui per entrare nella vocale`);
              } catch (error) {
                console.log('Non è stato possibile inviare il DM all\'utente invitato');
              }

              await msg.reply(`✅ ${mentionedUser.tag} è stato invitato nella stanza.`);
              await msg.delete();
            });
            break;

          case 'delete':
            const confirmEmbed = new EmbedBuilder()
              .setColor('#ff0000')
              .setTitle('🗑️ Elimina Stanza')
              .setDescription('Sei sicuro di voler eliminare questa stanza vocale?')
              .setFooter({ text: 'Questa azione è irreversibile' });

            const confirmRow = new ActionRowBuilder()
              .addComponents(
                new ButtonBuilder()
                  .setCustomId(`tempvoice_confirm_delete_${voiceChannelId}`)
                  .setLabel('Conferma')
                  .setStyle(ButtonStyle.Danger)
                  .setEmoji('✅'),
                new ButtonBuilder()
                  .setCustomId('tempvoice_cancel_delete')
                  .setLabel('Annulla')
                  .setStyle(ButtonStyle.Secondary)
                  .setEmoji('❌')
              );

            await interaction.reply({ embeds: [confirmEmbed], components: [confirmRow], ephemeral: true });
            break;
        }
      } catch (error) {
        console.error('Errore gestione dashboard temp voice:', error);
        await interaction.reply({ content: '❌ Errore durante l\'operazione.', ephemeral: true });
      }
      return;
    }

    if (interaction.customId.startsWith('tempvoice_confirm_delete_')) {
      const voiceChannelId = interaction.customId.replace('tempvoice_confirm_delete_', '');
      const tempVoiceConfig = config.tempvoice?.[interaction.guild.id];
      const roomInfo = tempVoiceConfig?.activeRooms[voiceChannelId];

      if (roomInfo && interaction.user.id === roomInfo.ownerId) {
        try {
          const voiceChannel = interaction.guild.channels.cache.get(voiceChannelId);
          const textChannel = interaction.guild.channels.cache.get(roomInfo.textChannelId);

          if (textChannel) await textChannel.delete();
          if (voiceChannel) await voiceChannel.delete();

          delete tempVoiceConfig.activeRooms[voiceChannelId];
          saveConfig();

          await interaction.reply({ content: '✅ Stanza eliminata con successo!', ephemeral: true });
        } catch (error) {
          console.error('Errore eliminazione manuale stanza:', error);
          await interaction.reply({ content: '❌ Errore durante l\'eliminazione.', ephemeral: true });
        }
      }
      return;
    }

    if (interaction.customId === 'tempvoice_cancel_delete') {
      await interaction.reply({ content: '❌ Eliminazione annullata.', ephemeral: true });
      return;
    }
  }

  // Execute slash commands
  if (interaction.isChatInputCommand()) {
    const command = client.commands.get(interaction.commandName);
    if (!command) return;

    try {
      await command.execute(interaction, {
        userRoles,
        bannedWords,
        config,
        messaggi,
        reactionRolesDB,
        storedInvites,
        moderazione,
        logImmuni,
        getOrCreateCustomRole,
        saveRoles,
        saveConfig,
        saveMessaggi,
        saveReactionRoles,
        saveInvites,
        saveModerazione,
        saveLogImmuni,
        EXCLUDED_GUILD_ID,
        client,
        tts_channels,
        ttsConnections,
        saveTTSConfig,
        loadTTSConfig
      });
    } catch (error) {
      console.error('Errore eseguendo comando:', error);
      if (!interaction.replied && !interaction.deferred) {
        try {
          await interaction.reply({ content: '❌ Errore del client Discord: ' + error.message, ephemeral: true });
        } catch (replyError) {
          console.error('Errore nella risposta di errore:', replyError);
        }
      }
    }
    return; // Importante: esce dalla funzione dopo aver gestito un comando
  }
});

// Message delete event for logging
client.on('messageDelete', async message => {
  if (message.author?.bot) return;
  
  // Check if user is immune from logs
  if (logImmuni.immuneUsers?.includes(message.author?.id)) return;
  
  const logConfig = config.messageLog?.[message.guild?.id];
  if (!logConfig?.enabled) return;
  
  const logChannel = message.guild.channels.cache.get(logConfig.channelId);
  if (!logChannel) return;
  
  try {
    const deleteEmbed = new EmbedBuilder()
      .setColor('#ff0000')
      .setTitle('🗑️ Messaggio Eliminato')
      .setDescription(`Un messaggio è stato eliminato nel canale ${message.channel}`)
      .addFields(
        { name: '👤 Autore', value: `${message.author || 'Utente Sconosciuto'} (${message.author?.id || 'ID non disponibile'})`, inline: true },
        { name: '📅 Data Creazione', value: message.createdAt ? `<t:${Math.floor(message.createdAt.getTime() / 1000)}:F>` : 'Non disponibile', inline: true },
        { name: '📍 Canale', value: `${message.channel}`, inline: true },
        { name: '💬 Contenuto', value: message.content ? (message.content.length > 1024 ? `${message.content.substring(0, 1021)}...` : message.content) : '*Nessun contenuto testuale*', inline: false }
      )
      .setTimestamp()
      .setFooter({ text: `ID Messaggio: ${message.id}` });

    // Prima invia l'embed del messaggio eliminato
    await logChannel.send({ embeds: [deleteEmbed] });

    // Poi gestisci gli allegati se presenti
    if (message.attachments.size > 0) {
      const attachments = message.attachments.map(att => `${att.name} (${(att.size / 1024).toFixed(1)} KB)`).join('\n');
      
      const attachmentEmbed = new EmbedBuilder()
        .setColor('#ff6600')
        .setTitle('📎 Allegati del Messaggio Eliminato')
        .setDescription(`**File trovati:**\n\`\`\`${attachments}\`\`\``)
        .setFooter({ text: `Messaggio ID: ${message.id}` });

      await logChannel.send({ embeds: [attachmentEmbed] });
      
      // Scarica e salva gli allegati
      const attachmentFiles = [];
      const failedAttachments = [];
      
      for (const attachment of message.attachments.values()) {
        if (attachment.size < 25000000) { // Max 25MB per Discord
          try {
            console.log(`🔄 Scaricando allegato: ${attachment.name} (${attachment.size} bytes)`);
            
            // Implementa timeout manuale per compatibilità
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 15000);
            
            const response = await fetch(attachment.url, {
              method: 'GET',
              headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': '*/*',
                'Accept-Encoding': 'gzip, deflate, br',
                'Connection': 'keep-alive'
              },
              signal: controller.signal
            });
            
            clearTimeout(timeoutId);
            
            if (response.ok) {
              const arrayBuffer = await response.arrayBuffer();
              const buffer = Buffer.from(arrayBuffer);
              
              attachmentFiles.push({
                attachment: buffer,
                name: attachment.name,
                description: `File dal messaggio eliminato di ${message.author?.tag || 'Utente Sconosciuto'}`
              });
              
              console.log(`✅ Allegato scaricato: ${attachment.name}`);
            } else {
              console.error(`❌ Errore HTTP ${response.status} scaricando ${attachment.name}`);
              failedAttachments.push({ name: attachment.name, reason: `HTTP ${response.status}` });
            }
          } catch (error) {
            console.error(`❌ Errore scaricando allegato ${attachment.name}:`, error.message);
            failedAttachments.push({ name: attachment.name, reason: error.message });
          }
        } else {
          console.log(`⚠️ Allegato ${attachment.name} troppo grande (${attachment.size} bytes), saltato`);
          failedAttachments.push({ 
            name: attachment.name, 
            reason: `Troppo grande (${(attachment.size / 1024 / 1024).toFixed(1)} MB)` 
          });
        }
      }
      
      // Invia gli allegati se scaricati con successo
      if (attachmentFiles.length > 0) {
        try {
          await logChannel.send({ 
            content: `📁 **File recuperati dal messaggio eliminato:**\n👤 **Autore:** ${message.author?.tag || 'Sconosciuto'}\n📅 **Data:** <t:${Math.floor((message.createdAt?.getTime() || Date.now()) / 1000)}:F>\n✅ **Recuperati:** ${attachmentFiles.length}/${message.attachments.size}`,
            files: attachmentFiles 
          });
          console.log(`✅ ${attachmentFiles.length} allegati inviati nel log`);
        } catch (fileError) {
          console.error('❌ Errore inviando file al canale log:', fileError.message);
          await logChannel.send(`❌ **Errore nell'invio dei file:** ${fileError.message}`);
        }
      }
      
      // Invia dettagli sui file non recuperati
      if (failedAttachments.length > 0) {
        const failedList = failedAttachments.map(f => `• **${f.name}** - ${f.reason}`).join('\n');
        await logChannel.send(`⚠️ **File non recuperati (${failedAttachments.length}/${message.attachments.size}):**\n${failedList}`);
      }
      
      // Se nessun file è stato recuperato
      if (attachmentFiles.length === 0 && message.attachments.size > 0) {
        await logChannel.send('❌ **Nessun file recuperato** - Tutti gli allegati erano inaccessibili');
      }
    }

    // Aggiungi informazioni sugli embed se presenti
    if (message.embeds.length > 0) {
      const embedInfo = new EmbedBuilder()
        .setColor('#9932cc')
        .setTitle('📋 Embed del Messaggio Eliminato')
        .setDescription(`Il messaggio conteneva ${message.embeds.length} embed(s)`)
        .setFooter({ text: `Messaggio ID: ${message.id}` });
      
      await logChannel.send({ embeds: [embedInfo] });
    }

    console.log(`📝 Log messaggio eliminato inviato per ${message.author?.tag || 'utente sconosciuto'}`);
  } catch (error) {
    console.error('❌ Errore invio log messaggio eliminato:', error);
  }
});

// Message update event for logging
client.on('messageUpdate', async (oldMessage, newMessage) => {
  if (newMessage.author?.bot) return;
  if (oldMessage.content === newMessage.content) return; // Ignora aggiornamenti senza cambio contenuto
  
  // Check if user is immune from logs
  if (logImmuni.immuneUsers?.includes(newMessage.author?.id)) return;
  
  const logConfig = config.messageLog?.[newMessage.guild?.id];
  if (!logConfig?.enabled) return;
  
  const logChannel = newMessage.guild.channels.cache.get(logConfig.channelId);
  if (!logChannel) return;
  
  try {
    const updateEmbed = new EmbedBuilder()
      .setColor('#ffaa00')
      .setTitle('✏️ Messaggio Modificato')
      .setDescription(`Un messaggio è stato modificato nel canale ${newMessage.channel}`)
      .addFields(
        { name: '👤 Autore', value: `${newMessage.author} (${newMessage.author.id})`, inline: true },
        { name: '📅 Data Modifica', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true },
        { name: '📍 Canale', value: `${newMessage.channel}`, inline: true },
        { name: '💬 Prima', value: oldMessage.content ? (oldMessage.content.length > 1024 ? `${oldMessage.content.substring(0, 1021)}...` : oldMessage.content) : '*Nessun contenuto testuale*', inline: false },
        { name: '💬 Dopo', value: newMessage.content ? (newMessage.content.length > 1024 ? `${newMessage.content.substring(0, 1021)}...` : newMessage.content) : '*Nessun contenuto testuale*', inline: false }
      )
      .setTimestamp()
      .setFooter({ text: `ID Messaggio: ${newMessage.id}` });

    // Aggiungi link al messaggio
    updateEmbed.addFields({ name: '🔗 Link', value: `[Vai al messaggio](https://discord.com/channels/${newMessage.guild.id}/${newMessage.channel.id}/${newMessage.id})`, inline: true });

    // Gestisci allegati nel messaggio modificato
    const attachmentFiles = [];
    if (newMessage.attachments.size > 0) {
      const attachments = newMessage.attachments.map(att => `${att.name} (${att.size} bytes)`).join('\n');
      updateEmbed.addFields({ name: '📎 Allegati Attuali', value: attachments.length > 1024 ? `${attachments.substring(0, 1021)}...` : attachments, inline: false });
      
      // Scarica e salva allegati se sono immagini/file piccoli
      for (const attachment of newMessage.attachments.values()) {
        if (attachment.size < 8000000) { // Max 8MB per Discord
          try {
            // Scarica l'allegato
            const response = await fetch(attachment.url);
            if (response.ok) {
              const buffer = await response.buffer();
              attachmentFiles.push({
                attachment: buffer,
                name: attachment.name
              });
            }
          } catch (error) {
            console.error('Errore scaricando allegato:', error);
          }
        }
      }
    }

    await logChannel.send({ embeds: [updateEmbed] });
    
    if (attachmentFiles.length > 0) {
      await logChannel.send({ 
        content: '📎 **Allegati del messaggio modificato:**',
        files: attachmentFiles 
      });
    }
    console.log(`📝 Log messaggio modificato inviato per ${newMessage.author.tag}`);
  } catch (error) {
    console.error('❌ Errore invio log messaggio modificato:', error);
  }
});

// Message events
client.on('messageCreate', async message => {
  if (message.author.bot) return;

  // Count messages
  const id = message.author.id;
  messaggi[id] = (messaggi[id] || 0) + 1;
  saveMessaggi();

  // TTS automatico
  if (tts_channels[message.channel.id]) {
    // Controlla se l'autore del messaggio è in un canale vocale
    const member = message.guild.members.cache.get(message.author.id);
    if (member && member.voice && member.voice.channel) {
      const userVoiceChannel = member.voice.channel;
      await playTTS(message.content, userVoiceChannel, message.guild);
    }
  }

  // Delete messages in specific channel except keep message
  if (CHANNEL_ID && message.channel.id === CHANNEL_ID) {
    if (message.id === KEEP_MESSAGE_ID) return;
    try {
      await message.delete();
    } catch (error) {
      if (error.code !== 10008) { // Ignore "Unknown Message" errors
        console.error(`❌ Impossibile eliminare messaggio ${message.id}:`, error.message);
      }
    }
    return;
  }

  // Auto-react to messages in specific channel
  if (message.channel.id === '1397950524862763018') {
    try {
      await message.react('📢');
    } catch (error) {
      console.error('Errore aggiungendo reazione 📢:', error);
    }
  }

  // Sistema di moderazione
  const userId = message.author.id;
  const content = message.content.toLowerCase();

  // Controllo whitelist
  const isWhitelisted = moderazione.whitelist?.includes(userId);

  if (!isWhitelisted) {
    // Rimuovi menzioni utenti dal contenuto prima di controllare parole bannate
    const contentWithoutUserMentions = content.replace(/<@!?\d+>/g, '').trim();




    // Controllo link Discord
    const hasDiscordLinks = /discord\.(gg|com)|discordapp\.com/.test(content);

    // Controllo @here e @everyone (ma non menzioni utenti normali)
    const hasMassPings = /@(here|everyone)/.test(message.content);

    // Controllo tutto maiuscolo (minimo 8 caratteri)
    const isAllCaps = message.content.length >= 8 && /^[A-Z\s!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]+$/.test(message.content);

    let deleteReason = null;


    if (hasDiscordLinks) deleteReason = 'Link Discord non autorizzato';
    else if (hasMassPings) deleteReason = 'Utilizzo di @here/@everyone';
    else if (isAllCaps) deleteReason = 'Scrittura in tutto MAIUSCOLO';

    if (deleteReason) {
      try {
        await message.delete();

        // Messaggio in DM
        try {
          await message.author.send(`🗑️ Il tuo messaggio è stato eliminato nel server **${message.guild.name}**\n**Motivo:** ${deleteReason}\n**Messaggio:** "${message.content}"\n**Canale:** ${message.channel.name}`);
        } catch (error) {
          console.log(`Non posso inviare DM a ${message.author.tag}`);
        }

        // Log nel canale moderazione messaggi
        if (MODERATION_CHANNEL_ID) {
          const moderationChannel = client.channels.cache.get(MODERATION_CHANNEL_ID);
          if (moderationChannel) {
            const logMessage = `----------------------\n🗑️ Messaggio eliminato\n👤 Utente: ${message.author}\n📄 Messaggio: "${message.content}"\n❗ Motivo: ${deleteReason}\n📅 Canale: ${message.channel}\n----------------------`;
            await moderationChannel.send(logMessage);
          }
        }

      } catch (error) {
        console.error('Errore eliminazione messaggio:', error);
      }
      return;
    }

    // Sistema anti-spam
    if (!userMessages.has(userId)) {
      userMessages.set(userId, []);
    }

    const userMsgHistory = userMessages.get(userId);
    const now = Date.now();

    // Rimuovi messaggi vecchi (più di 10 secondi)
    const recentMessages = userMsgHistory.filter(msg => now - msg.timestamp < 10000);

    // Aggiungi messaggio corrente
    recentMessages.push({ content: message.content, timestamp: now });
    userMessages.set(userId, recentMessages);

    // Controllo spam (5+ messaggi identici in 10 secondi)
    const identicalMessages = recentMessages.filter(msg => msg.content === message.content);

    if (identicalMessages.length >= 5) {
      const member = message.guild.members.cache.get(userId);
      if (member && !member.permissions.has(PermissionsBitField.Flags.Administrator)) {

        // Calcola durata mute basata sulla cronologia
        if (!moderazione.muteHistory[userId]) {
          moderazione.muteHistory[userId] = 0;
        }
        moderazione.muteHistory[userId]++;

        const muteCount = moderazione.muteHistory[userId];
        const muteDuration = Math.min(muteCount * 5, 60); // 5, 10, 15... minuti, max 60

        try {
          await member.timeout(muteDuration * 60 * 1000, 'Spam rilevato');

          // Elimina messaggi spam
          const messagesToDelete = recentMessages.filter(msg => msg.content === message.content);
          for (const msgData of messagesToDelete) {
            try {
              const channelMessages = await message.channel.messages.fetch({ limit: 50 });
              const spamMsg = channelMessages.find(m => m.content === msgData.content && m.author.id === userId);
              if (spamMsg) await spamMsg.delete();
            } catch (e) {
              console.error('Errore eliminazione spam:', e);
            }
          }

          // Reset cronologia messaggi utente
          userMessages.set(userId, []);

          // Messaggio in DM
          try {
            await message.author.send(`🔇 Sei stato mutato per spam nel server **${message.guild.name}**\n**Durata:** ${muteDuration} minuti\n**Motivo:** Invio ripetuto dello stesso messaggio\n**Numero di mute:** ${muteCount}`);
          } catch (error) {
            console.log(`Non posso inviare DM a ${message.author.tag}`);
          }

          // Log nel canale mute
          if (MUTE_CHANNEL_ID) {
            const muteChannel = client.channels.cache.get(MUTE_CHANNEL_ID);
            if (muteChannel) {
              const logMessage = `----------------------\n🔇 Utente mutato per spam\n👤 Utente: ${message.author}\n📄 Messaggio ripetuto: "${message.content}"\n❗ Motivo: Spam rilevato (${identicalMessages.length} messaggi identici)\n⏰ Durata: ${muteDuration} minuti\n📊 Numero di mute: ${muteCount}\n📅 Canale: ${message.channel}\n----------------------`;
              await muteChannel.send(logMessage);
            }
          }

          saveModerazione();

        } catch (error) {
          console.error('Errore mute spam:', error);
        }
      }
    }
  }

  // Sistema Counting
  const countingConfig = config.counting?.[message.guild.id];
  if (countingConfig && message.channel.id === countingConfig.channelId) {
    const content = message.content.trim();
    const number = parseInt(content);

    // Verifica se è un numero valido
    if (isNaN(number) || content !== number.toString()) {
      try {
        await message.delete();
        await message.author.send(`❌ **Counting Error!**\nPuoi inviare solo numeri nel canale counting di **${message.guild.name}**!\n\nNumero atteso: **${countingConfig.currentNumber}**`);
      } catch (error) {
        console.log('Impossibile inviare DM per counting error');
      }
      return;
    }

    // Verifica se è il numero corretto
    if (number !== countingConfig.currentNumber) {
      // Salva il numero atteso prima del reset
      const expectedNumber = countingConfig.currentNumber;
      
      // Reset counting
      countingConfig.currentNumber = 1;
      countingConfig.lastUserId = null;
      countingConfig.totalMessages++;
      saveConfig();

      const failEmbed = new EmbedBuilder()
        .setColor('#ff0000')
        .setTitle('💥 Counting Fallito!')
        .setDescription(`${message.author} ha sbagliato!\n\n**Numero atteso:** ${expectedNumber}\n**Numero inviato:** ${number}\n\n🔄 **Si ricomincia da 1!**`)
        .addFields(
          { name: '🏆 Record Massimo', value: `${countingConfig.highestNumber}`, inline: true },
          { name: '💬 Messaggi Totali', value: `${countingConfig.totalMessages}`, inline: true }
        )
        .setFooter({ text: 'Prossimo numero: 1' });

      await message.channel.send({ embeds: [failEmbed] });

      try {
        await message.delete();
      } catch (error) {
        console.log('Impossibile eliminare messaggio counting fallito');
      }
      return;
    }

    // Verifica se l'utente precedente è lo stesso
    if (countingConfig.lastUserId === message.author.id) {
      try {
        await message.delete();
        await message.author.send(`❌ **Counting Error!**\nNon puoi inviare due numeri consecutivi nel canale counting di **${message.guild.name}**!\n\nNumero atteso: **${countingConfig.currentNumber}** (da un altro utente)`);
      } catch (error) {
        console.log('Impossibile inviare DM per counting consecutive');
      }
      return;
    }

    // Numero corretto!
    countingConfig.currentNumber++;
    countingConfig.lastUserId = message.author.id;
    countingConfig.totalMessages++;

    // Aggiorna record se necessario
    if (number > countingConfig.highestNumber) {
      countingConfig.highestNumber = number;
    }

    saveConfig();

    // Aggiungi reazione di conferma
    try {
      await message.react('✅');

      // Milestone celebrations
      if (number % 100 === 0) {
        const milestoneEmbed = new EmbedBuilder()
          .setColor('#ffd700')
          .setTitle('🎉 Milestone Raggiunta!')
          .setDescription(`Congratulazioni! Avete raggiunto il numero **${number}**!`)
          .addFields(
            { name: '🏆 Record Massimo', value: `${countingConfig.highestNumber}`, inline: true },
            { name: '💬 Messaggi Totali', value: `${countingConfig.totalMessages}`, inline: true },
            { name: '🎯 Prossimo Numero', value: `${countingConfig.currentNumber}`, inline: true }
          )
          .setFooter({ text: 'Continuate così!' });

        await message.channel.send({ embeds: [milestoneEmbed] });
      } else if (number % 50 === 0) {
        await message.react('🎉');
      } else if (number % 25 === 0) {
        await message.react('🔥');
      }
    } catch (error) {
      console.log('Errore reazione counting:', error);
    }

    return;
  }

  // Help command
  if (message.content === '%help') {
    message.reply('Ah! Pensavi che facesse qualcosa? 😈');
    return;
  }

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
    return;
  }
});

// Voice State Update per temporary voice chat
client.on('voiceStateUpdate', async (oldState, newState) => {
  const guild = newState.guild || oldState.guild;
  const tempVoiceConfig = config.tempvoice?.[guild.id];

  if (!tempVoiceConfig) return;

  // Utente entra nel canale hub
  if (newState.channelId === tempVoiceConfig.hubChannelId && oldState.channelId !== tempVoiceConfig.hubChannelId) {
    const member = newState.member;
    const categoria = guild.channels.cache.get(tempVoiceConfig.categoryId);

    if (!categoria) return;

    try {
      // Crea canale vocale temporaneo
      const tempVoiceChannel = await guild.channels.create({
        name: `🔊 ${member.user.username}`,
        type: ChannelType.GuildVoice,
        parent: categoria,
        permissionOverwrites: [
          {
            id: guild.roles.everyone.id,
            allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.Connect]
          },
          {
            id: member.id,
            allow: [
              PermissionsBitField.Flags.ViewChannel,
              PermissionsBitField.Flags.Connect,
              PermissionsBitField.Flags.ManageChannels,
              PermissionsBitField.Flags.MoveMembers,
              PermissionsBitField.Flags.MuteMembers,
              PermissionsBitField.Flags.DeafenMembers
            ]
          }
        ]
      });

      // Crea chat testuale di controllo
      const tempTextChannel = await guild.channels.create({
        name: `💬-${member.user.username.toLowerCase()}`,
        type: ChannelType.GuildText,
        parent: categoria,
        permissionOverwrites: [
          {
            id: guild.roles.everyone.id,
            deny: [PermissionsBitField.Flags.ViewChannel]
          },
          {
            id: member.id,
            allow: [
              PermissionsBitField.Flags.ViewChannel,
              PermissionsBitField.Flags.SendMessages,
              PermissionsBitField.Flags.ReadMessageHistory,
              PermissionsBitField.Flags.ManageChannels
            ]
          }
        ]
      });

      // Sposta l'utente nel nuovo canale vocale
      await member.voice.setChannel(tempVoiceChannel);

      // Salva info della stanza temporanea
      tempVoiceConfig.activeRooms[tempVoiceChannel.id] = {
        ownerId: member.id,
        voiceChannelId: tempVoiceChannel.id,
        textChannelId: tempTextChannel.id,
        createdAt: Date.now()
      };
      saveConfig();

      // Crea dashboard nella chat testuale
      const dashboardEmbed = new EmbedBuilder()
        .setColor('#00ff00')
        .setTitle('🎛️ Dashboard Stanza Vocale')
        .setDescription(`Benvenuto nella tua stanza vocale temporanea, ${member}!\n\nUsa i bottoni qui sotto per gestire la tua stanza.`)
        .addFields(
          { name: '🔊 Canale Vocale', value: `${tempVoiceChannel}`, inline: true },
          { name: '👑 Proprietario', value: `${member}`, inline: true },
          { name: '⏰ Creata', value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true }
        )
        .setFooter({ text: 'La stanza si eliminerà automaticamente quando vuota' });

      const dashboardButtons = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId(`tempvoice_lock_${tempVoiceChannel.id}`)
            .setLabel('🔒 Blocca')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`tempvoice_unlock_${tempVoiceChannel.id}`)
            .setLabel('🔓 Sblocca')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`tempvoice_limit_${tempVoiceChannel.id}`)
            .setLabel('👥 Limite Utenti')
            .setStyle(ButtonStyle.Primary),
          new ButtonBuilder()
            .setCustomId(`tempvoice_rename_${tempVoiceChannel.id}`)
            .setLabel('✏️ Rinomina')
            .setStyle(ButtonStyle.Primary)
        );

      const dashboardButtons2 = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId(`tempvoice_kick_${tempVoiceChannel.id}`)
            .setLabel('👢 Kick Utente')
            .setStyle(ButtonStyle.Danger),
          new ButtonBuilder()
            .setCustomId(`tempvoice_invite_${tempVoiceChannel.id}`)
            .setLabel('📧 Invita Utente')
            .setStyle(ButtonStyle.Success),
          new ButtonBuilder()
            .setCustomId(`tempvoice_hide_${tempVoiceChannel.id}`)
            .setLabel('👁️ Nascondi')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`tempvoice_delete_${tempVoiceChannel.id}`)
            .setLabel('🗑️ Elimina')
            .setStyle(ButtonStyle.Danger)
        );

      await tempTextChannel.send({ 
        content: `${member}`, 
        embeds: [dashboardEmbed], 
        components: [dashboardButtons, dashboardButtons2] 
      });

    } catch (error) {
      console.error('Errore creazione stanza temporanea:', error);
    }
  }

  // Utente esce da canale vocale temporaneo
  if (oldState.channel && tempVoiceConfig.activeRooms[oldState.channelId]) {
    const roomInfo = tempVoiceConfig.activeRooms[oldState.channelId];
    const voiceChannel = guild.channels.cache.get(roomInfo.voiceChannelId);

    if (voiceChannel && voiceChannel.members.size === 0) {
      // Elimina canali se la stanza è vuota
      try {
        const textChannel = guild.channels.cache.get(roomInfo.textChannelId);
        if (textChannel) await textChannel.delete();
        await voiceChannel.delete();

        delete tempVoiceConfig.activeRooms[oldState.channelId];
        saveConfig();

        console.log(`🗑️ Stanza temporanea eliminata: ${voiceChannel.name}`);
      } catch (error) {
        console.error('Errore eliminazione stanza temporanea:', error);
      }
    }
  }
});

// Role creation event - notifica solo per ruoli creati dal bot
client.on('roleCreate', async role => {
  // Invia notifica solo per il server specifico
  if (role.guild.id !== GUILD_ID) return;

  const notificationChannelId = '1407727598456541294';
  const notificationChannel = role.guild.channels.cache.get(notificationChannelId);

  if (notificationChannel) {
    try {
      // Trova chi ha creato il ruolo tramite audit log
      const fetchedLogs = await role.guild.fetchAuditLogs({
        limit: 1,
        type: 10 // ROLE_CREATE
      });
      const roleCreateLog = fetchedLogs.entries.first();

      // Invia notifica SOLO se il ruolo è stato creato dal bot
      if (roleCreateLog && 
          roleCreateLog.target.id === role.id && 
          roleCreateLog.executor.id === client.user.id) {

        // Trova l'utente per cui è stato creato il ruolo
        const targetUser = Object.keys(userRoles).find(userId => userRoles[userId] === role.id);
        const member = targetUser ? role.guild.members.cache.get(targetUser) : null;
        const displayName = member ? `${member}` : 'Sconosciuto';

        await notificationChannel.send(`ruolo <@&${role.id}> creato per ${displayName}`);
        console.log(`✅ Notifica inviata per nuovo ruolo del bot: ${role.name} per ${displayName}`);
      }
    } catch (error) {
      console.error('❌ Errore invio notifica creazione ruolo:', error);
    }
  }
});

// Guild member events
client.on('guildMemberAdd', async member => {
  // Check for invite-specific roles and track invite usage
  let inviteRoleAssigned = false;
  let usedInviteCode = null;
  let usedInviteURL = null;
  let assignedRole = null;

  try {
    const newInvites = await member.guild.invites.fetch();
    const oldInvites = client.invites.get(member.guild.id);

    if (oldInvites) {
      const usedInvite = newInvites.find(inv => {
        const oldUses = oldInvites.get(inv.code) || 0;
        return inv.uses > oldUses;
      });

      if (usedInvite) {
        usedInviteCode = usedInvite.code;
        usedInviteURL = `https://discord.gg/${usedInvite.code}`;

        // Check if this invite has a specific role assigned
        if (storedInvites[usedInvite.code]) {
          const roleId = storedInvites[usedInvite.code];
          const role = member.guild.roles.cache.get(roleId);
          if (role) {
            try {
              await member.roles.add(role);
              assignedRole = role;
              console.log(`✅ Ruolo specifico ${role.name} assegnato a ${member.user.tag} tramite invito ${usedInvite.code}`);
              inviteRoleAssigned = true;
            } catch (error) {
              console.error(`❌ Errore assegnando ruolo specifico:`, error);
            }
          }
        }
      }
    }

    // Update invite caches properly
    client.invites.set(member.guild.id, new Map(newInvites.map(inv => [inv.code, inv.uses])));
    client.invitesCache.set(member.guild.id, new Map(newInvites.map(inv => [inv.code, inv.uses])));
  } catch (error) {
    console.error('❌ Errore gestione inviti nella sezione principale:', error);
  }

  // Auto-roles (only if no specific invite role was assigned)
  if (!inviteRoleAssigned) {
    const rolesToAssign = config.autorole?.[member.guild.id];
    if (Array.isArray(rolesToAssign)) {
      for (const roleId of rolesToAssign) {
        const role = member.guild.roles.cache.get(roleId);
        if (role) {
          try {
            await member.roles.add(role);
            console.log(`✅ Ruolo ${role.name} assegnato a ${member.user.tag}`);
          } catch (error) {
            console.error(`❌ Errore assegnando ruolo ${role.name}:`, error);
          }
        }
      }
    }
  }

  // Check if user had a custom role before and reassign it
  if (userRoles[member.id]) {
    const customRoleId = userRoles[member.id];
    const customRole = member.guild.roles.cache.get(customRoleId);
    if (customRole) {
      try {
        await member.roles.add(customRole);
        console.log(`✅ Ruolo personalizzato riassegnato a ${member.user.tag}: ${customRole.name}`);
      } catch (error) {
        console.error(`❌ Errore riassegnando ruolo personalizzato:`, error);
      }
    }
  }

  // Specific autoroles for main guild
  if (member.guild.id === EXCLUDED_GUILD_ID) {
    const specificRoles = ['1396600732987424788', '1399370966831988776', '1399374773393428684'];
    for (const roleId of specificRoles) {
      const role = member.guild.roles.cache.get(roleId);
      if (role) {
        try {
          await member.roles.add(role);
        } catch (err) {
          console.error(`❌ Errore nell'assegnazione del ruolo ${roleId}:`, err);
        }
      }
    }

    // Welcome message
    const welcomeEmbed = new EmbedBuilder()
      .setColor('#9b59b6')
      .setTitle('NUOVO MEMBRO! 🎉')
      .setDescription(`${member.user} Benvenuto nel server **${member.guild.name}**!\n\nPrima di scrivere, ti consigliamo di scegliere dei ruoli personalizzati nella chat <#1399056115509104720>.\n\nMi raccomando, leggi anche le regole in <#1398296345709641820>.\n\nTi auguriamo una buona permanenza nel server! 💖`)
      .setThumbnail(member.user.displayAvatarURL())
      .setImage('https://cdn.discordapp.com/emojis/1052314377841287218.gif');

    const welcomeChannel = member.guild.channels.cache.get('1396116623995441174');
    if (welcomeChannel) {
      await welcomeChannel.send({ embeds: [welcomeEmbed] });

      // Temporary ping
      const tempPing = await welcomeChannel.send({ content: `${member}` });
      setTimeout(() => tempPing.delete().catch(() => {}), 1000);
    }
  }

  // Custom role creation and assignment for specific guild
  if (member.guild.id === GUILD_ID) {
    try {
      // Check if user already has a custom role recorded
      const existingRoleId = userRoles[member.id];

      if (existingRoleId) {
        // User had a role before, try to reassign it
        const existingRole = member.guild.roles.cache.get(existingRoleId);
        if (existingRole && !member.roles.cache.has(existingRoleId)) {
          await member.roles.add(existingRole);
          console.log(`✅ Ruolo personalizzato riassegnato a ${member.user.tag}: ${existingRole.name}`);
        }
      } else {
        // User doesn't have a custom role, create one
        console.log(`🔄 Creando ruolo personalizzato per nuovo membro: ${member.user.tag}`);
        await getOrCreateCustomRole(member.guild, member);
        console.log(`✅ Ruolo personalizzato creato e assegnato per ${member.user.tag}`);
      }
    } catch (error) {
      console.error(`❌ Errore gestendo ruolo personalizzato per ${member.user.tag}:`, error);
    }
  }

  // Handle invite tracking for unify feature
  try {
    const cachedInvites = client.invitesCache.get(member.guild.id) || new Map();
    const newInvites = await member.guild.invites.fetch();

    const usedInvite = newInvites.find(inv => {
      const prevUses = cachedInvites.get(inv.code) || 0;
      return inv.uses > prevUses;
    });

    if (usedInvite && storedInvites[usedInvite.code]) {
      const roleId = storedInvites[usedInvite.code];
      const role = member.guild.roles.cache.get(roleId);
      if (role) {
        try {
          await member.roles.add(role);
          console.log(`✅ Assegnato ruolo "Survivor" ${role.name} a ${member.user.tag} tramite invito ${usedInvite.code}`);
        } catch (roleErr) {
          console.error(`❌ Errore assegnando ruolo survivor a ${member.user.tag}:`, roleErr);
        }
      } else {
        console.warn(`❌ Ruolo con ID ${roleId} non trovato per l'invito ${usedInvite.code}`);
      }
    } else {
      console.log(`ℹ️ Nessun ruolo survivor da assegnare per ${member.user.tag} (invito: ${usedInvite?.code || 'non trovato'})`);
    }

    // Aggiorna la cache degli inviti
    client.invitesCache.set(
      member.guild.id,
      new Map(newInvites.map(inv => [inv.code, inv.uses]))
    );
  } catch (err) {
    console.error('❌ Errore nel sistema unify (invite tracking):', err);
  }

  // Send invite tracking notification message
  try {
    // Use specific notification channel
    const notificationChannel = member.guild.channels.cache.get('1408504377760808982');

    if (notificationChannel && usedInviteCode) {
      let notificationMessage;

      if (assignedRole) {
        notificationMessage = `${member} è entrato nel server con il link: "${usedInviteCode}" assegnato ${assignedRole}`;
      } else {
        notificationMessage = `${member} è entrato nel server con il link: "${usedInviteCode}" nessun ruolo assegnato`;
      }

      await notificationChannel.send(notificationMessage);
      console.log(`✅ Notifica invito inviata per ${member.user.tag}: ${usedInviteCode}`);
    } else if (notificationChannel && !usedInviteCode) {
      // If no invite was detected, still send a notification
      const fallbackMessage = `${member} è entrato nel server - invito non rilevato`;
      await notificationChannel.send(fallbackMessage);
      console.log(`ℹ️ Notifica ingresso inviata per ${member.user.tag}: invito non rilevato`);
    }
  } catch (notificationError) {
    console.error('❌ Errore invio notifica tracking invito:', notificationError);
  }
});

// Message pin event
client.on('channelPinsUpdate', async (channel, time) => {
  try {
    // Ottieni i messaggi pinnati
    const pinnedMessages = await channel.messages.fetchPinned();
    const latestPinnedMessage = pinnedMessages.first();

    if (latestPinnedMessage && !latestPinnedMessage.reactions.cache.has('📌')) {
      await latestPinnedMessage.react('📌');
      console.log(`✅ Reazione 📌 aggiunta al messaggio pinnato di ${latestPinnedMessage.author.tag}`);
    }
  } catch (error) {
    console.error('❌ Errore aggiungendo reazione pin:', error);
  }
});

// Message pin event (duplicate, removed one)
// client.on('channelPinsUpdate', async (channel, time) => {
//   try {
//     // Ottieni i messaggi pinnati
//     const pinnedMessages = await channel.messages.fetchPinned();
//     const latestPinnedMessage = pinnedMessages.first();

//     if (latestPinnedMessage && !latestPinnedMessage.reactions.cache.has('📌')) {
//       await latestPinnedMessage.react('📌');
//       console.log(`✅ Reazione 📌 aggiunta al messaggio pinnato di ${latestPinnedMessage.author.tag}`);
//     }
//   } catch (error) {
//     console.error('❌ Errore aggiungendo reazione pin:', error);
//   }
// });


// Global error handlers
client.on('error', error => {
  console.error('❌ Errore del client Discord:', error.message);
});

process.on('unhandledRejection', (reason, promise) => {
  // Ignora gli errori specifici di connessione vocale che sono comuni
  if (reason && reason.message && reason.message.includes('IP discovery')) {
    console.log('⚠️ Errore connessione vocale ignorato (IP discovery)');
    return;
  }
  if (reason && reason.message && reason.message.includes('socket closed')) {
    console.log('⚠️ Errore connessione vocale ignorato (socket closed)');
    return;
  }
  
  console.error('❌ Unhandled promise rejection:', reason);
});

process.on('uncaughtException', error => {
  console.error('❌ Uncaught exception:', error.message);
});




const validStatuses = ['online', 'idle', 'dnd'];
const validActivityTypes = {
  playing: ActivityType.Playing,
  listening: ActivityType.Listening,
  watching: ActivityType.Watching,
  competing: ActivityType.Competing,
};



// Login
client.login(TOKEN);