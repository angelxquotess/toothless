
const { Client, GatewayIntentBits, SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const { joinVoiceChannel, createAudioPlayer, createAudioResource, AudioPlayerStatus, VoiceConnectionStatus } = require('@discordjs/voice');
const gtts = require('node-gtts')('it');
const fs = require('fs');
const path = require('path');
const { promisify } = require('util');
require('dotenv').config();

// Configurazione del bot
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates
    ]
});

// Dizionario per tenere traccia dei canali attivi per TTS automatico
let tts_channels = {};

// File per salvare le configurazioni
const CONFIG_FILE = 'tts_config.json';

// Map per tenere traccia delle connessioni vocali
const connections = new Map();

function saveConfig() {
    try {
        const config_data = {};
        for (const [channel_id, data] of Object.entries(tts_channels)) {
            config_data[channel_id] = {
                guild_id: data.guild_id,
                enabled: true
            };
        }
        
        fs.writeFileSync(CONFIG_FILE, JSON.stringify(config_data, null, 2));
        console.log(`Configurazione salvata: ${Object.keys(config_data).length} canali`);
    } catch (error) {
        console.error(`Errore nel salvare la configurazione: ${error}`);
    }
}

async function loadConfig() {
    try {
        if (fs.existsSync(CONFIG_FILE)) {
            const config_data = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
            
            let loaded_count = 0;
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
                    console.log(`❌ Canale testuale non trovato: ${channel_id}`);
                }
            }
            
            console.log(`🔄 Configurazione caricata: ${loaded_count}/${Object.keys(config_data).length} canali attivi`);
        }
    } catch (error) {
        console.error(`❌ Errore nel caricare la configurazione: ${error}`);
    }
}

async function playTTS(text, voiceChannel, guild) {
    try {
        let connection = connections.get(guild.id);
        
        if (!connection || connection.state.status === VoiceConnectionStatus.Destroyed) {
            connection = joinVoiceChannel({
                channelId: voiceChannel.id,
                guildId: guild.id,
                adapterCreator: guild.voiceAdapterCreator,
            });
            connections.set(guild.id, connection);
        }

        // Aspetta che la connessione sia pronta
        await new Promise((resolve, reject) => {
            connection.on(VoiceConnectionStatus.Ready, resolve);
            connection.on(VoiceConnectionStatus.Disconnected, reject);
            if (connection.state.status === VoiceConnectionStatus.Ready) resolve();
        });

        // Genera il file audio TTS
        const filename = `tts_${Date.now()}.wav`;
        const filepath = path.join(__dirname, filename);
        
        await new Promise((resolve, reject) => {
            gtts.save(filepath, text, (err) => {
                if (err) reject(err);
                else resolve();
            });
        });

        // Crea il player audio
        const player = createAudioPlayer();
        const resource = createAudioResource(filepath);
        
        connection.subscribe(player);
        player.play(resource);

        // Aspetta che l'audio finisca
        await new Promise((resolve) => {
            player.on(AudioPlayerStatus.Idle, () => {
                // Pulisci il file temporaneo
                try {
                    fs.unlinkSync(filepath);
                } catch (err) {
                    console.error('Errore nella pulizia del file:', err);
                }
                resolve();
            });
        });

    } catch (error) {
        console.error(`Errore nel riprodurre il TTS automatico: ${error}`);
    }
}

client.once('ready', async () => {
    console.log(`🤖 ${client.user.tag} è connesso e pronto!`);
    
    // Aspetta un momento per assicurarsi che tutti i canali siano caricati
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Carica la configurazione salvata
    await loadConfig();
    
    // Registra i comandi slash
    const commands = [
        new SlashCommandBuilder()
            .setName('help')
            .setDescription('Mostra tutti i comandi disponibili del bot TTS'),
        new SlashCommandBuilder()
            .setName('join')
            .setDescription('Il bot entra nel tuo canale vocale'),
        new SlashCommandBuilder()
            .setName('leave')
            .setDescription('Il bot esce dal canale vocale'),
        new SlashCommandBuilder()
            .setName('stop')
            .setDescription('Ferma l\'audio attualmente in riproduzione'),
        new SlashCommandBuilder()
            .setName('setchannel')
            .setDescription('Attiva TTS automatico per i messaggi di questo canale (Solo Amministratori)')
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
        new SlashCommandBuilder()
            .setName('unsetchannel')
            .setDescription('Disattiva la lettura automatica dei messaggi in questo canale'),
        new SlashCommandBuilder()
            .setName('listacanali')
            .setDescription('Mostra tutti i canali con TTS automatico attivo'),
        new SlashCommandBuilder()
            .setName('reload')
            .setDescription('Ricarica la configurazione TTS salvata (Solo Admin)')
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    ];

    try {
        console.log('Registrando comandi slash...');
        await client.application.commands.set(commands);
        console.log(`⚡ Registrati ${commands.length} comandi slash`);
    } catch (error) {
        console.error(`❌ Errore nella registrazione: ${error}`);
    }
    
    console.log(`🎉 Bot completamente operativo! TTS attivo su ${Object.keys(tts_channels).length} canali.`);
});

client.on('messageCreate', async (message) => {
    // Non rispondere ai propri messaggi
    if (message.author.bot) return;
    
    // Controlla se il canale è impostato per TTS automatico
    if (tts_channels[message.channel.id]) {
        // Controlla se l'autore del messaggio è in un canale vocale
        const member = message.guild.members.cache.get(message.author.id);
        if (member && member.voice && member.voice.channel) {
            const userVoiceChannel = member.voice.channel;
            await playTTS(message.content, userVoiceChannel, message.guild);
        }
    }
});

client.on('interactionCreate', async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    const { commandName } = interaction;

    if (commandName === 'help') {
        const embed = new EmbedBuilder()
            .setTitle('🔊 TTS Bot - Comandi Disponibili')
            .setDescription('Ecco tutti i comandi disponibili per il bot Text-to-Speech:')
            .setColor(0x3498db)
            .setTimestamp()
            .setThumbnail(client.user.displayAvatarURL())
            .setFooter({ text: `Richiesto da ${interaction.user.displayName}`, iconURL: interaction.user.displayAvatarURL() })
            .addFields(
                {
                    name: '🎤 Comandi TTS',
                    value: '`/setchannel` - Attiva TTS automatico per questo canale (Solo Admin)\n`/unsetchannel` - Disattiva TTS automatico per questo canale\n`/listacanali` - Mostra canali con TTS automatico attivo\n`/reload` - Ricarica configurazione TTS salvata (Solo Admin)',
                    inline: false
                },
                {
                    name: '🎵 Controllo Audio',
                    value: '`/join` - Il bot entra nel tuo canale vocale\n`/leave` - Il bot esce dal canale vocale\n`/stop` - Ferma l\'audio attualmente in riproduzione',
                    inline: false
                },
                {
                    name: 'ℹ️ Informazioni Utili',
                    value: '• Per sentire il TTS devi essere in un canale vocale quando scrivi\n• Il TTS automatico legge tutti i messaggi del canale impostato\n• Il bot entrerà automaticamente nel tuo canale vocale\n• Solo gli amministratori possono impostare canali TTS automatici\n• **Le configurazioni vengono salvate permanentemente**\n• Il bot supporta l\'Italiano per il text-to-speech',
                    inline: false
                },
                {
                    name: '💡 Esempio di Utilizzo',
                    value: '1. Un admin usa `/setchannel` per attivare TTS automatico\n2. Entra in un canale vocale\n3. Scrivi un messaggio nel canale configurato\n4. Il bot entrerà automaticamente e leggerà il messaggio',
                    inline: false
                }
            );

        await interaction.reply({ embeds: [embed], ephemeral: true });
    }

    else if (commandName === 'join') {
        const member = interaction.guild.members.cache.get(interaction.user.id);
        if (!member.voice || !member.voice.channel) {
            await interaction.reply({ content: '❌ Devi essere in un canale vocale!', ephemeral: true });
            return;
        }

        const voiceChannel = member.voice.channel;

        try {
            let connection = connections.get(interaction.guild.id);
            
            if (connection && connection.joinConfig.channelId === voiceChannel.id) {
                await interaction.reply({ content: `✅ Sono già connesso a ${voiceChannel}!`, ephemeral: true });
                return;
            }

            connection = joinVoiceChannel({
                channelId: voiceChannel.id,
                guildId: interaction.guild.id,
                adapterCreator: interaction.guild.voiceAdapterCreator,
            });
            
            connections.set(interaction.guild.id, connection);

            const embed = new EmbedBuilder()
                .setTitle('✅ Connesso al Canale Vocale')
                .setDescription(`Mi sono unito a ${voiceChannel}`)
                .setColor(0x00ff00);

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            await interaction.reply({ content: `❌ Errore durante la connessione: ${error.message}`, ephemeral: true });
        }
    }

    else if (commandName === 'leave') {
        const connection = connections.get(interaction.guild.id);
        if (!connection) {
            await interaction.reply({ content: '❌ Non sono connesso a nessun canale vocale!', ephemeral: true });
            return;
        }

        try {
            connection.destroy();
            connections.delete(interaction.guild.id);

            const embed = new EmbedBuilder()
                .setTitle('👋 Disconnesso')
                .setDescription('Ho lasciato il canale vocale\n✅ I canali TTS configurati rimangono attivi.')
                .setColor(0xff9900)
                .addFields({
                    name: 'ℹ️ Nota',
                    value: 'Il bot continuerà a leggere i messaggi dei canali configurati quando qualcuno scrive e si trova in un canale vocale.',
                    inline: false
                });

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            await interaction.reply({ content: `❌ Errore durante la disconnessione: ${error.message}`, ephemeral: true });
        }
    }

    else if (commandName === 'setchannel') {
        if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
            const embed = new EmbedBuilder()
                .setTitle('❌ Permessi Insufficienti')
                .setDescription('Solo gli **amministratori** possono impostare i canali TTS automatici.')
                .setColor(0xff0000)
                .addFields({
                    name: 'Permessi Richiesti',
                    value: '🛡️ Amministratore',
                    inline: false
                });

            await interaction.reply({ embeds: [embed], ephemeral: true });
            return;
        }

        const channelId = interaction.channel.id;
        
        tts_channels[channelId] = {
            guild_id: interaction.guild.id
        };
        
        saveConfig();

        const embed = new EmbedBuilder()
            .setTitle('✅ TTS Automatico Attivato')
            .setDescription('Il TTS automatico è stato configurato con successo e **salvato permanentemente**!')
            .setColor(0x00ff00)
            .addFields(
                { name: '📝 Canale Testo', value: `${interaction.channel}`, inline: true },
                { name: '👤 Configurato da', value: `${interaction.user}`, inline: true },
                {
                    name: 'ℹ️ Come Funziona',
                    value: '• Ora tutti i messaggi scritti in questo canale verranno letti automaticamente\n• Il bot entrerà automaticamente nel canale vocale di chi scrive\n• Per sentire il TTS, devi essere in un canale vocale quando scrivi',
                    inline: false
                }
            )
            .setFooter({ text: 'Solo gli amministratori possono modificare questa impostazione' });

        await interaction.reply({ embeds: [embed] });
    }

    else if (commandName === 'unsetchannel') {
        const channelId = interaction.channel.id;

        if (tts_channels[channelId]) {
            delete tts_channels[channelId];
            saveConfig();

            const embed = new EmbedBuilder()
                .setTitle('❌ TTS Automatico Disattivato')
                .setDescription(`Il TTS automatico è stato **permanentemente disattivato** per ${interaction.channel}`)
                .setColor(0xff9900)
                .setFooter({ text: `Disattivato da ${interaction.user.displayName}` });

            await interaction.reply({ embeds: [embed] });
        } else {
            await interaction.reply({ content: '❌ Questo canale non ha il TTS automatico attivato.', ephemeral: true });
        }
    }

    else if (commandName === 'listacanali') {
        if (Object.keys(tts_channels).length === 0) {
            const embed = new EmbedBuilder()
                .setTitle('📝 Nessun Canale TTS')
                .setDescription('Nessun canale ha il TTS automatico attivato in questo server.')
                .setColor(0xff9900)
                .addFields({
                    name: 'Come attivare',
                    value: 'Usa `/setchannel` per attivare il TTS automatico (richiede permessi admin)',
                    inline: false
                });

            await interaction.reply({ embeds: [embed], ephemeral: true });
            return;
        }

        const embed = new EmbedBuilder()
            .setTitle('🔊 Canali TTS Automatico Attivi')
            .setDescription('Ecco tutti i canali con TTS automatico attivo:')
            .setColor(0x00ff00)
            .setTimestamp()
            .setFooter({ text: `Richiesto da ${interaction.user.displayName}` });

        const guildChannels = Object.entries(tts_channels).filter(([channelId, data]) => data.guild_id === interaction.guild.id);

        if (guildChannels.length === 0) {
            embed.setDescription('Nessun canale TTS attivo in questo server.');
            embed.setColor(0xff9900);
        } else {
            guildChannels.forEach(([channelId, data], index) => {
                const channel = client.channels.cache.get(channelId);
                if (channel) {
                    embed.addFields({
                        name: `📝 ${channel.name}`,
                        value: `📍 Canale: ${channel}\n🔊 Il bot entrerà nel canale vocale di chi scrive`,
                        inline: false
                    });
                }
            });
        }

        await interaction.reply({ embeds: [embed], ephemeral: true });
    }

    else if (commandName === 'reload') {
        if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
            await interaction.reply({ content: '❌ Solo gli amministratori possono ricaricare la configurazione!', ephemeral: true });
            return;
        }

        await interaction.deferReply();

        try {
            const oldCount = Object.keys(tts_channels).length;
            await loadConfig();
            const newCount = Object.keys(tts_channels).length;

            const embed = new EmbedBuilder()
                .setTitle('🔄 Configurazione Ricaricata')
                .setDescription('Configurazione TTS ricaricata con successo!')
                .setColor(0x00ff00)
                .addFields(
                    { name: 'Canali prima', value: oldCount.toString(), inline: true },
                    { name: 'Canali dopo', value: newCount.toString(), inline: true },
                    { name: 'Status', value: '✅ Successo', inline: true }
                );

            await interaction.followUp({ embeds: [embed] });
        } catch (error) {
            const embed = new EmbedBuilder()
                .setTitle('❌ Errore nel Ricaricamento')
                .setDescription(`Errore durante il ricaricamento: ${error.message}`)
                .setColor(0xff0000);

            await interaction.followUp({ embeds: [embed], ephemeral: true });
        }
    }
});

// Avvio del bot
const token = process.env.DISCORD_BOT_TOKEN;
if (!token) {
    console.error('ERRORE: Token Discord non trovato!');
    console.error('Aggiungi il token Discord nelle variabili d\'ambiente come DISCORD_BOT_TOKEN');
    process.exit(1);
} else {
    client.login(token);
}
