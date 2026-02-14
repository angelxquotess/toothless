
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('avatar')
    .setDescription('Mostra l\'avatar di un utente')
    .addUserOption(option =>
      option.setName('utente')
        .setDescription('L\'utente di cui vuoi vedere l\'avatar')
        .setRequired(false)),

  async execute(interaction) {
    const user = interaction.options.getUser('utente') || interaction.user;

    const embed = new EmbedBuilder()
      .setColor(0x0099ff)
      .setTitle(`Avatar di ${user.tag}`)
      .setImage(user.displayAvatarURL({ dynamic: false, size: 512, extension: 'png' }))
      .setFooter({ text: 'Powered by The SuperNatural' });

    await interaction.reply({ embeds: [embed] });
  }
};
