
const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const { joinVoiceChannel, VoiceConnectionStatus } = require('@discordjs/voice');

module.exports = {
  data: [
    new SlashCommandBuilder()
      .setName('tts-help')
      .setDescription('Mostra tutti i comandi TTS disponibili'),

    new SlashCommandBuilder()
      .setName('tts-join')
      .setDescription('Il bot entra nel tuo canale vocale'),

    new SlashCommandBuilder()
      .setName('tts-leave')
      .setDescription('Il bot esce dal canale vocale'),

    new SlashCommandBuilder()
      .setName('tts-setchannel')
      .setDescription('Attiva TTS automatico per i messaggi di questo canale')
      .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    new SlashCommandBuilder()
      .setName('tts-unsetchannel')
      .setDescription('Disattiva la lettura automatica dei messaggi in questo canale'),

    new SlashCommandBuilder()
      .setName('tts-listacanali')
      .setDescription('Mostra tutti i canali con TTS automatico attivo'),

    new SlashCommandBuilder()
      .setName('tts-reload')
      .setDescription('Ricarica la configurazione TTS salvata')
      .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  ],

  async execute(interaction, { client, tts_channels, ttsConnections, saveTTSConfig, loadTTSConfig }) {
    const fs = require('fs');
    const path = require('path');
    
    // Usa le variabili globali TTS passate come parametri
    const TTS_CONFIG_FILE = './tts_config.json';

    // Usa le funzioni globali per la configurazione TTS
    // Le funzioni saveTTSConfig() e loadTTSConfig() vengono passate come parametri

    if (interaction.commandName === 'tts-help') {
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
            value: '`/tts-setchannel` - Attiva TTS automatico per questo canale (Solo Admin)\n`/tts-unsetchannel` - Disattiva TTS automatico per questo canale\n`/tts-listacanali` - Mostra canali con TTS automatico attivo\n`/tts-reload` - Ricarica configurazione TTS salvata (Solo Admin)',
            inline: false
          },
          {
            name: '🎵 Controllo Audio',
            value: '`/tts-join` - Il bot entra nel tuo canale vocale\n`/tts-leave` - Il bot esce dal canale vocale',
            inline: false
          },
          {
            name: 'ℹ️ Informazioni Utili',
            value: '• Per sentire il TTS devi essere in un canale vocale quando scrivi\n• Il TTS automatico legge tutti i messaggi del canale impostato\n• Il bot entrerà automaticamente nel tuo canale vocale\n• Solo gli amministratori possono impostare canali TTS automatici\n• **Le configurazioni vengono salvate permanentemente**\n• Il bot supporta l\'Italiano per il text-to-speech',
            inline: false
          },
          {
            name: '💡 Esempio di Utilizzo',
            value: '1. Un admin usa `/tts-setchannel` per attivare TTS automatico\n2. Entra in un canale vocale\n3. Scrivi un messaggio nel canale configurato\n4. Il bot entrerà automaticamente e leggerà il messaggio',
            inline: false
          }
        );

      await interaction.reply({ embeds: [embed], ephemeral: true });
    }

    else if (interaction.commandName === 'tts-join') {
      const member = interaction.guild.members.cache.get(interaction.user.id);
      if (!member.voice || !member.voice.channel) {
        await interaction.reply({ content: '❌ Devi essere in un canale vocale!', ephemeral: true });
        return;
      }

      const voiceChannel = member.voice.channel;

      try {
        let connection = ttsConnections.get(interaction.guild.id);
        
        if (connection && connection.joinConfig.channelId === voiceChannel.id) {
          await interaction.reply({ content: `✅ Sono già connesso a ${voiceChannel}!`, ephemeral: true });
          return;
        }

        connection = joinVoiceChannel({
          channelId: voiceChannel.id,
          guildId: interaction.guild.id,
          adapterCreator: interaction.guild.voiceAdapterCreator,
        });
        
        ttsConnections.set(interaction.guild.id, connection);

        const embed = new EmbedBuilder()
          .setTitle('✅ Connesso al Canale Vocale')
          .setDescription(`Mi sono unito a ${voiceChannel}`)
          .setColor(0x00ff00);

        await interaction.reply({ embeds: [embed] });
      } catch (error) {
        await interaction.reply({ content: `❌ Errore durante la connessione: ${error.message}`, ephemeral: true });
      }
    }

    else if (interaction.commandName === 'tts-leave') {
      const connection = ttsConnections.get(interaction.guild.id);
      if (!connection) {
        await interaction.reply({ content: '❌ Non sono connesso a nessun canale vocale!', ephemeral: true });
        return;
      }

      try {
        connection.destroy();
        ttsConnections.delete(interaction.guild.id);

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

    else if (interaction.commandName === 'tts-setchannel') {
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
      
      saveTTSConfig();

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

    else if (interaction.commandName === 'tts-unsetchannel') {
      const channelId = interaction.channel.id;

      if (tts_channels[channelId]) {
        delete tts_channels[channelId];
        saveTTSConfig();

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

    else if (interaction.commandName === 'tts-listacanali') {
      if (Object.keys(tts_channels).length === 0) {
        const embed = new EmbedBuilder()
          .setTitle('📝 Nessun Canale TTS')
          .setDescription('Nessun canale ha il TTS automatico attivato in questo server.')
          .setColor(0xff9900)
          .addFields({
            name: 'Come attivare',
            value: 'Usa `/tts-setchannel` per attivare il TTS automatico (richiede permessi admin)',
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

    else if (interaction.commandName === 'tts-reload') {
      if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
        await interaction.reply({ content: '❌ Solo gli amministratori possono ricaricare la configurazione!', ephemeral: true });
        return;
      }

      await interaction.deferReply();

      try {
        const oldCount = Object.keys(tts_channels).length;
        await loadTTSConfig();
        const newCount = Object.keys(tts_channels).length;

        const embed = new EmbedBuilder()
          .setTitle('🔄 Configurazione TTS Ricaricata')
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
          .setTitle('❌ Errore nel Ricaricamento TTS')
          .setDescription(`Errore durante il ricaricamento: ${error.message}`)
          .setColor(0xff0000);

        await interaction.followUp({ embeds: [embed], ephemeral: true });
      }
    }
  }
};
