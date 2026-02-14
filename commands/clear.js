
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('clear')
    .setDescription('Elimina un numero di messaggi')
    .addIntegerOption(option =>
      option.setName('amount')
        .setDescription('Numero di messaggi da eliminare (max 100)')
        .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  async execute(interaction) {
    const amount = interaction.options.getInteger('amount');

    if (amount < 1 || amount > 100) {
      return interaction.reply({ 
        content: '⚠️ Puoi eliminare da 1 a 100 messaggi per volta.', 
        ephemeral: true 
      });
    }

    try {
      const fetched = await interaction.channel.messages.fetch({ limit: amount });
      const deleted = await interaction.channel.bulkDelete(fetched, true);

      await interaction.reply({ 
        content: `🗑️ Ho eliminato ${deleted.size} messaggi!`, 
        ephemeral: true 
      });
    } catch (error) {
      console.error(error);
      if (!interaction.replied && !interaction.deferred) {
        try {
          await interaction.reply({ 
            content: '❌ Errore durante l\'eliminazione dei messaggi.', 
            ephemeral: true 
          });
        } catch (replyError) {
          console.error('❌ Errore nella risposta dell\'interazione:', replyError.message);
        }
      }
    }
  }
};
