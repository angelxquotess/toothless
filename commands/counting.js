
const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
  data: [
    new SlashCommandBuilder()
      .setName('counting-setup')
      .setDescription('Configura il sistema di counting')
      .addChannelOption(option =>
        option.setName('canale')
          .setDescription('Il canale dove fare il counting')
          .setRequired(true))
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

    new SlashCommandBuilder()
      .setName('counting-stats')
      .setDescription('Mostra le statistiche del counting')
  ],

  async execute(interaction, { config, saveConfig }) {
    if (interaction.commandName === 'counting-setup') {
      const channel = interaction.options.getChannel('canale');
      
      if (channel.type !== 0) { // GuildText
        return interaction.reply({ 
          content: '❌ Devi selezionare un canale di testo!', 
          ephemeral: true 
        });
      }

      // Inizializza counting config se non esiste
      if (!config.counting) config.counting = {};
      
      // Configura il sistema per questo server
      config.counting[interaction.guild.id] = {
        channelId: channel.id,
        currentNumber: 1,
        lastUserId: null,
        highestNumber: 0,
        totalMessages: 0
      };
      
      saveConfig();
      
      const embed = new EmbedBuilder()
        .setColor('#00ff00')
        .setTitle('✅ Sistema Counting Configurato')
        .setDescription(`Il sistema di counting è stato configurato nel canale ${channel}`)
        .addFields(
          { name: '📊 Numero Corrente', value: '1', inline: true },
          { name: '🏆 Record Massimo', value: '0', inline: true },
          { name: '💬 Messaggi Totali', value: '0', inline: true }
        )
        .setFooter({ text: 'Gli utenti possono iniziare a contare!' });
      
      await interaction.reply({ embeds: [embed] });
      
      // Invia messaggio iniziale nel canale counting
      try {
        await channel.send('🔢 **Sistema Counting Attivato!**\n\nInizia a contare da **1**!\n\n**Regole:**\n• Conta in ordine sequenziale\n• Non puoi inviare due numeri consecutivi\n• Solo numeri validi\n• Se sbagli, si ricomincia da 1!');
      } catch (error) {
        console.error('Errore invio messaggio iniziale counting:', error);
      }

    } else if (interaction.commandName === 'counting-stats') {
      const countingConfig = config.counting?.[interaction.guild.id];
      
      if (!countingConfig) {
        return interaction.reply({
          content: '❌ Il sistema counting non è configurato in questo server! Usa `/counting-setup` per configurarlo.',
          ephemeral: true
        });
      }
      
      const channel = interaction.guild.channels.cache.get(countingConfig.channelId);
      const lastUser = countingConfig.lastUserId ? 
        interaction.guild.members.cache.get(countingConfig.lastUserId) : null;
      
      const embed = new EmbedBuilder()
        .setColor('#0099ff')
        .setTitle('📊 Statistiche Counting')
        .setDescription(`Statistiche del sistema counting per **${interaction.guild.name}**`)
        .addFields(
          { name: '📍 Canale', value: channel ? `${channel}` : 'Non trovato', inline: true },
          { name: '🔢 Numero Corrente', value: `${countingConfig.currentNumber}`, inline: true },
          { name: '🏆 Record Massimo', value: `${countingConfig.highestNumber}`, inline: true },
          { name: '💬 Messaggi Totali', value: `${countingConfig.totalMessages}`, inline: true },
          { name: '👤 Ultimo Utente', value: lastUser ? `${lastUser}` : 'Nessuno', inline: true },
          { name: '🎯 Prossimo Numero', value: `${countingConfig.currentNumber}`, inline: true }
        )
        .setFooter({ text: 'Continua a contare per battere il record!' })
        .setTimestamp();
      
      await interaction.reply({ embeds: [embed] });
    }
  }
};
