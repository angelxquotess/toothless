
const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionsBitField } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('tempvoice-setup')
    .setDescription('Configura il sistema temporary voice chat')
    .addChannelOption(option =>
      option.setName('hub-vocale')
        .setDescription('Canale vocale hub per creare stanze temporanee')
        .addChannelTypes(ChannelType.GuildVoice)
        .setRequired(true))
    .addChannelOption(option =>
      option.setName('categoria')
        .setDescription('Categoria dove creare le stanze temporanee')
        .addChannelTypes(ChannelType.GuildCategory)
        .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction, { config, saveConfig }) {
    const hubVocale = interaction.options.getChannel('hub-vocale');
    const categoria = interaction.options.getChannel('categoria');

    if (hubVocale.type !== ChannelType.GuildVoice) {
      return interaction.reply({
        content: '❌ Devi selezionare un canale vocale come hub.',
        ephemeral: true
      });
    }

    if (categoria.type !== ChannelType.GuildCategory) {
      return interaction.reply({
        content: '❌ Devi selezionare una categoria per le stanze temporanee.',
        ephemeral: true
      });
    }

    // Salva configurazione temp voice
    if (!config.tempvoice) config.tempvoice = {};
    config.tempvoice[interaction.guild.id] = {
      hubChannelId: hubVocale.id,
      categoryId: categoria.id,
      activeRooms: {}
    };
    saveConfig();

    await interaction.reply({
      content: `✅ Sistema temporary voice configurato!\n🎤 Hub vocale: ${hubVocale}\n📁 Categoria: ${categoria}`,
      ephemeral: true
    });
  }
};
