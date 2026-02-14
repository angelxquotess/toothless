
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('rolecr')
    .setDescription('Crea un nuovo ruolo con colore personalizzato')
    .addStringOption(option =>
      option.setName('nome')
        .setDescription('Nome del ruolo')
        .setRequired(true))
    .addStringOption(option =>
      option.setName('colore')
        .setDescription('Colore in formato HEX (es: #FF0000)')
        .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

  async execute(interaction) {
    const nomeRuolo = interaction.options.getString('nome');
    const colore = interaction.options.getString('colore');

    if (!/^#([0-9A-F]{6})$/i.test(colore)) {
      return interaction.reply({
        content: '❌ Il colore deve essere in formato esadecimale, es: #FF0000',
        ephemeral: true
      });
    }

    try {
      const nuovoRuolo = await interaction.guild.roles.create({
        name: nomeRuolo,
        color: colore,
        reason: `Ruolo creato da ${interaction.user.tag} con comando /rolecr`
      });

      await interaction.reply(`✅ Ruolo creato: <@&${nuovoRuolo.id}> con colore ${colore}`);
    } catch (error) {
      console.error(error);
      await interaction.reply({
        content: '❌ Errore durante la creazione del ruolo.',
        ephemeral: true
      });
    }
  }
};
