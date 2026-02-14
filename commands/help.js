const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription('Mostra tutti i comandi disponibili'),

  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setTitle('📋 Lista Comandi')
      .setDescription('Ecco tutti i comandi disponibili:')
      .setColor('#0099ff')
      .addFields(
        { name: '🎨 **Personalizzazione**', value: '`/customize` - Personalizza il tuo ruolo con colore e nome\n`/avatar` - Mostra avatar utente', inline: false },
        { name: '🌐 **Server**', value: '`/server` - Mostra informazioni dettagliate sul server', inline: false },
        { name: '📊 **Sondaggi**', value: '`/poll` - Crea un sondaggio con opzioni', inline: false },
        { name: '💡 **Suggerimenti**', value: '`/suggestion` - Sistema suggerimenti', inline: false }
      )
      .setFooter({ text: 'Help commands🤖' })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  },
};