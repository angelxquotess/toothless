
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('dailyreminder')
    .setDescription('Invia un reminder giornaliero casuale in #generale')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const messaggiCasuali = [
      "Vi ricordo di fare \"/customize nome:(nome che vuoi) colore:(il colore che vuoi)\" per avere il tuo ruolo customizzato. Grazie per essere dentro al server"
    ];

    // Seleziona un messaggio casuale
    const messaggioRandom = messaggiCasuali[Math.floor(Math.random() * messaggiCasuali.length)];

    // Cerca il canale #generale
    const canaleGenerale = interaction.guild.channels.cache.find(channel => 
      channel.name.toLowerCase().includes('generale') || 
      channel.name.toLowerCase().includes('general') ||
      channel.name.toLowerCase().includes('chat')
    );

    if (!canaleGenerale) {
      return interaction.reply({ content: '❌ Canale #generale non trovato.', ephemeral: true });
    }

    try {
      await canaleGenerale.send(`# 📢 **Daily Reminder**\n${messaggioRandom}`);
      await interaction.reply({ content: `✅ Daily reminder inviato in ${canaleGenerale}!`, ephemeral: true });
      console.log(`✅ Daily reminder inviato da ${interaction.user.tag} in ${canaleGenerale.name}`);
    } catch (error) {
      console.error('Errore inviando daily reminder:', error);
      await interaction.reply({ content: '❌ Errore durante l\'invio del reminder.', ephemeral: true });
    }
  }
};
