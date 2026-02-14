
const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ChannelType } = require('discord.js');

module.exports = {
  data: [
    new SlashCommandBuilder()
      .setName('log-setup')
      .setDescription('Configura il sistema di log per messaggi eliminati/modificati')
      .addChannelOption(option =>
        option.setName('canale')
          .setDescription('Il canale dove inviare i log')
          .setRequired(true))
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

    new SlashCommandBuilder()
      .setName('log-disable')
      .setDescription('Disabilita il sistema di log')
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

    new SlashCommandBuilder()
      .setName('log-status')
      .setDescription('Mostra lo stato del sistema di log')
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

    new SlashCommandBuilder()
      .setName('log-immune-add')
      .setDescription('Aggiungi un utente all\'immunità dai log')
      .addUserOption(option =>
        option.setName('utente')
          .setDescription('L\'utente da rendere immune dai log')
          .setRequired(true))
      .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    new SlashCommandBuilder()
      .setName('log-immune-remove')
      .setDescription('Rimuovi un utente dall\'immunità dai log')
      .addUserOption(option =>
        option.setName('utente')
          .setDescription('L\'utente da rimuovere dall\'immunità dai log')
          .setRequired(true))
      .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    new SlashCommandBuilder()
      .setName('log-immune-list')
      .setDescription('Mostra tutti gli utenti immuni dai log')
      .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  ],

  async execute(interaction, { config, saveConfig, logImmuni, saveLogImmuni }) {
    if (interaction.commandName === 'log-setup') {
      const channel = interaction.options.getChannel('canale');
      
      if (channel.type !== ChannelType.GuildText) {
        return interaction.reply({ 
          content: '❌ Devi selezionare un canale di testo!', 
          ephemeral: true 
        });
      }

      if (!config.messageLog) {
        config.messageLog = {};
      }

      config.messageLog[interaction.guild.id] = {
        channelId: channel.id,
        enabled: true
      };

      saveConfig();

      const setupEmbed = new EmbedBuilder()
        .setColor('#00ff00')
        .setTitle('✅ Sistema Log Configurato')
        .setDescription(`Il sistema di log è stato configurato con successo!`)
        .addFields(
          { name: '📋 Canale Log', value: `${channel}`, inline: true },
          { name: '⚙️ Stato', value: 'Attivo', inline: true }
        )
        .setFooter({ text: 'I log dei messaggi eliminati/modificati verranno inviati in questo canale' });

      await interaction.reply({ embeds: [setupEmbed] });

    } else if (interaction.commandName === 'log-disable') {
      if (!config.messageLog?.[interaction.guild.id]) {
        return interaction.reply({ 
          content: '❌ Il sistema di log non è configurato!', 
          ephemeral: true 
        });
      }

      config.messageLog[interaction.guild.id].enabled = false;
      saveConfig();

      await interaction.reply({ 
        content: '✅ Sistema di log disabilitato.', 
        ephemeral: true 
      });

    } else if (interaction.commandName === 'log-status') {
      const logConfig = config.messageLog?.[interaction.guild.id];
      
      if (!logConfig) {
        return interaction.reply({ 
          content: '❌ Il sistema di log non è configurato. Usa `/log-setup` per configurarlo.', 
          ephemeral: true 
        });
      }

      const logChannel = interaction.guild.channels.cache.get(logConfig.channelId);
      const status = logConfig.enabled ? '🟢 Attivo' : '🔴 Disattivato';

      const statusEmbed = new EmbedBuilder()
        .setColor(logConfig.enabled ? '#00ff00' : '#ff0000')
        .setTitle('📊 Stato Sistema Log')
        .addFields(
          { name: '📋 Canale Log', value: logChannel ? `${logChannel}` : '❌ Canale non trovato', inline: true },
          { name: '⚙️ Stato', value: status, inline: true }
        );

      await interaction.reply({ embeds: [statusEmbed], ephemeral: true });

    } else if (interaction.commandName === 'log-immune-add') {
      const user = interaction.options.getUser('utente');
      
      if (!logImmuni.immuneUsers) {
        logImmuni.immuneUsers = [];
      }

      if (logImmuni.immuneUsers.includes(user.id)) {
        return interaction.reply({ 
          content: `❌ ${user.tag} è già immune dai log!`, 
          ephemeral: true 
        });
      }

      logImmuni.immuneUsers.push(user.id);
      saveLogImmuni();

      await interaction.reply({ 
        content: `✅ ${user.tag} è ora immune dai log!`, 
        ephemeral: true 
      });

    } else if (interaction.commandName === 'log-immune-remove') {
      const user = interaction.options.getUser('utente');
      
      if (!logImmuni.immuneUsers?.includes(user.id)) {
        return interaction.reply({ 
          content: `❌ ${user.tag} non è immune dai log!`, 
          ephemeral: true 
        });
      }

      logImmuni.immuneUsers = logImmuni.immuneUsers.filter(id => id !== user.id);
      saveLogImmuni();

      await interaction.reply({ 
        content: `✅ ${user.tag} non è più immune dai log!`, 
        ephemeral: true 
      });

    } else if (interaction.commandName === 'log-immune-list') {
      if (!logImmuni.immuneUsers?.length) {
        return interaction.reply({ 
          content: '📋 Nessun utente è immune dai log.', 
          ephemeral: true 
        });
      }

      const immuneUsersList = logImmuni.immuneUsers.map(userId => {
        const user = interaction.client.users.cache.get(userId);
        return user ? `• ${user.tag} (${userId})` : `• ID: ${userId}`;
      }).join('\n');

      const listEmbed = new EmbedBuilder()
        .setColor('#ffaa00')
        .setTitle('🛡️ Utenti Immuni dai Log')
        .setDescription(`\`\`\`${immuneUsersList}\`\`\``)
        .setFooter({ text: `Totale: ${logImmuni.immuneUsers.length} utenti` });

      await interaction.reply({ embeds: [listEmbed], ephemeral: true });
    }
  }
};
