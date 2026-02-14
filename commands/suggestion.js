
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

// Canale predefinito per le suggestion
const SUGGESTION_CHANNEL_ID = '1407730794587361442';

module.exports = {
  data: new SlashCommandBuilder()
    .setName('suggestion')
    .setDescription('Invia una suggestion')
    .addStringOption(option =>
      option.setName('testo')
        .setDescription('Il testo della tua suggestion')
        .setRequired(true)),

  async execute(interaction) {
    const suggestion = interaction.options.getString('testo');

    const embed = new EmbedBuilder()
      .setColor('#ffff00')
      .setTitle('💡 Nuova Suggestion')
      .setDescription(suggestion)
      .setAuthor({ 
        name: interaction.user.username, 
        iconURL: interaction.user.displayAvatarURL() 
      })
      .setTimestamp();

    try {
      // Trova il canale predefinito per le suggestion
      const suggestionChannel = interaction.guild.channels.cache.get(SUGGESTION_CHANNEL_ID);
      
      if (!suggestionChannel) {
        return interaction.reply({ content: '❌ Canale suggestion non trovato.', ephemeral: true });
      }

      // Invia la suggestion nel canale predefinito
      const message = await suggestionChannel.send({ embeds: [embed] });
      
      // Aggiungi le reazioni
      await message.react('👍'); // thumbs up
      await message.react('👎'); // thumbs down  
      await message.react('🤔'); // thinking
      
      // Conferma all'utente
      await interaction.reply({ 
        content: `✅ Suggestion inviata in ${suggestionChannel}!`, 
        ephemeral: true 
      });
      
      console.log(`✅ Suggestion creata da ${interaction.user.tag}: ${suggestion}`);
    } catch (error) {
      console.error('Errore creando suggestion:', error);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: '❌ Errore durante la creazione della suggestion.', ephemeral: true });
      }
    }
  }
};
