
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('leaderboard')
    .setDescription('Mostra la classifica dei messaggi del server')
    .addIntegerOption(option =>
      option.setName('posizioni')
        .setDescription('Numero di posizioni da mostrare (default: 10, max: 25)')
        .setRequired(false)),

  async execute(interaction, { messaggi, client }) {
    const posizioni = Math.min(interaction.options.getInteger('posizioni') || 10, 25);
    
    // Filtra solo gli utenti del server corrente e ordina per messaggi
    const membriServer = await interaction.guild.members.fetch();
    const leaderboardData = [];
    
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
    
    // Ordina per numero di messaggi (dal più alto al più basso)
    leaderboardData.sort((a, b) => b.messageCount - a.messageCount);
    
    if (leaderboardData.length === 0) {
      return interaction.reply({
        content: '❌ Nessun dato sui messaggi disponibile.',
        ephemeral: true
      });
    }
    
    // Crea l'embed della leaderboard
    const embed = new EmbedBuilder()
      .setTitle('🏆 Leaderboard Messaggi')
      .setColor('#FFD700')
      .setFooter({ 
        text: `${interaction.guild.name} • Top ${Math.min(posizioni, leaderboardData.length)}`,
        iconURL: interaction.guild.iconURL()
      })
      .setTimestamp();
    
    let description = '';
    const topPositions = leaderboardData.slice(0, posizioni);
    
    for (let i = 0; i < topPositions.length; i++) {
      const userData = topPositions[i];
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
    
    embed.setDescription(description);
    
    // Aggiungi statistiche totali
    const totalMessages = leaderboardData.reduce((sum, user) => sum + user.messageCount, 0);
    embed.addFields({
      name: '📊 Statistiche Totali',
      value: `👥 **Utenti attivi:** ${leaderboardData.length}\n💬 **Messaggi totali:** ${totalMessages.toLocaleString()}`,
      inline: false
    });
    
    await interaction.reply({ embeds: [embed] });
  }
};
