
const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('leaderboard-setup')
    .setDescription('Configura il canale per la leaderboard automatica')
    .addChannelOption(option =>
      option.setName('canale')
        .setDescription('Il canale dove verrà aggiornata la leaderboard automaticamente')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction, { config, saveConfig }) {
    // Se non viene specificato un canale, usa l'ID predefinito
    const channel = interaction.options.getChannel('canale') || 
                   interaction.guild.channels.cache.get('1407818403183464550');

    if (!channel) {
      return interaction.reply({
        content: '❌ Canale non trovato. Specifica un canale valido.',
        ephemeral: true
      });
    }

    if (!config.leaderboard) {
      config.leaderboard = {};
    }

    config.leaderboard[interaction.guild.id] = {
      channelId: channel.id,
      enabled: true
    };

    saveConfig();

    // Invia immediatamente la prima leaderboard
    try {
      // Carica messaggi dal file
      const fs = require('fs');
      let messaggi = {};
      const MESSAGGI_FILE = './messaggi.json';
      
      if (fs.existsSync(MESSAGGI_FILE)) {
        messaggi = JSON.parse(fs.readFileSync(MESSAGGI_FILE));
      }

      // Fetch membri del server
      await interaction.guild.members.fetch();
      const membriServer = interaction.guild.members.cache;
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
      
      if (leaderboardData.length > 0) {
        const { EmbedBuilder } = require('discord.js');
        
        // Crea l'embed
        const embed = new EmbedBuilder()
          .setTitle('🏆 Leaderboard Messaggi - Live (Completa)')
          .setColor('#FFD700')
          .setFooter({ 
            text: `${interaction.guild.name} • Aggiornato ogni 10 minuti • Tutti gli utenti`,
            iconURL: interaction.guild.iconURL()
          })
          .setTimestamp();
        
        let description = '';
        
        // Mostra TUTTI gli utenti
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
        
        // Gestisci messaggi lunghi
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
          
          // Primo embed con statistiche
          embed.setDescription(chunks[0]);
          
          const totalMessages = leaderboardData.reduce((sum, user) => sum + user.messageCount, 0);
          embed.addFields({
            name: '📊 Statistiche Totali',
            value: `👥 **Utenti attivi:** ${leaderboardData.length}\n💬 **Messaggi totali:** ${totalMessages.toLocaleString()}\n⏰ **Prossimo aggiornamento:** <t:${Math.floor((Date.now() + 600000) / 1000)}:R>`,
            inline: false
          });

          // Invia tutti i chunk
          await channel.send({ embeds: [embed] });
          
          // Embed aggiuntivi se necessario
          for (let i = 1; i < chunks.length; i++) {
            const additionalEmbed = new EmbedBuilder()
              .setTitle(`🏆 Leaderboard Messaggi - Live (Parte ${i + 1})`)
              .setColor('#FFD700')
              .setDescription(chunks[i]);
            
            await channel.send({ embeds: [additionalEmbed] });
          }
        } else {
          embed.setDescription(description);
          
          const totalMessages = leaderboardData.reduce((sum, user) => sum + user.messageCount, 0);
          embed.addFields({
            name: '📊 Statistiche Totali',
            value: `👥 **Utenti attivi:** ${leaderboardData.length}\n💬 **Messaggi totali:** ${totalMessages.toLocaleString()}\n⏰ **Prossimo aggiornamento:** <t:${Math.floor((Date.now() + 600000) / 1000)}:R>`,
            inline: false
          });

          await channel.send({ embeds: [embed] });
        }
      }
    } catch (error) {
      console.error('Errore invio leaderboard iniziale:', error);
    }

    await interaction.reply({
      content: `✅ Leaderboard automatica configurata per aggiornarsi in ${channel}!\n\n📋 La leaderboard si aggiornerà automaticamente ogni 10 minuti con TUTTI gli utenti attivi del server per un controllo completo.\n\n🚀 Prima leaderboard inviata immediatamente!`,
      ephemeral: true
    });
  }
};
