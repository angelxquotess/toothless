
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

// Canale predefinito per i poll
const POLL_CHANNEL_ID = '1402963171307950170';

module.exports = {
  data: new SlashCommandBuilder()
    .setName('poll')
    .setDescription('Crea un sondaggio con opzioni')
    .addStringOption(option =>
      option.setName('domanda')
        .setDescription('La domanda del sondaggio')
        .setRequired(true))
    .addStringOption(option =>
      option.setName('opzioni')
        .setDescription('Le opzioni separate da virgola (max 10)')
        .setRequired(true)),

  async execute(interaction) {
    const domanda = interaction.options.getString('domanda');
    const opzioniString = interaction.options.getString('opzioni');
    
    // Dividi le opzioni per virgola e rimuovi spazi extra
    const opzioni = opzioniString.split(',').map(opt => opt.trim()).filter(opt => opt.length > 0);
    
    if (opzioni.length < 2) {
      return interaction.reply({ content: '❌ Devi fornire almeno 2 opzioni separate da virgola.', ephemeral: true });
    }
    
    if (opzioni.length > 10) {
      return interaction.reply({ content: '❌ Massimo 10 opzioni permesse.', ephemeral: true });
    }

    // Emoji numeri per le opzioni
    const emojiNumeri = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];

    // Crea la descrizione con le opzioni numerate
    let descrizione = domanda + '\n\n';
    for (let i = 0; i < opzioni.length; i++) {
      descrizione += `${emojiNumeri[i]} ${opzioni[i]}\n`;
    }
    descrizione += `\nCreato da ${interaction.user.username}`;

    const embed = new EmbedBuilder()
      .setColor('#00ff00')
      .setTitle('📊 Nuovo Sondaggio')
      .setDescription(descrizione)
      .setTimestamp();

    try {
      // Trova il canale predefinito per i poll
      const pollChannel = interaction.guild.channels.cache.get(POLL_CHANNEL_ID);
      
      if (!pollChannel) {
        return interaction.reply({ content: '❌ Canale poll non trovato.', ephemeral: true });
      }

      // Invia il poll nel canale predefinito
      const message = await pollChannel.send({ embeds: [embed] });
      
      // Aggiungi le reazioni
      for (let i = 0; i < opzioni.length; i++) {
        await message.react(emojiNumeri[i]);
      }
      
      // Conferma all'utente
      await interaction.reply({ 
        content: `✅ Sondaggio creato in ${pollChannel}!`, 
        ephemeral: true 
      });
      
      console.log(`✅ Sondaggio creato da ${interaction.user.tag}: ${domanda}`);
    } catch (error) {
      console.error('Errore creando sondaggio:', error);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: '❌ Errore durante la creazione del sondaggio.', ephemeral: true });
      }
    }
  }
};
