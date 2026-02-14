const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
  data: [
    new SlashCommandBuilder()
      .setName('giverole')
      .setDescription('Assegna un ruolo a un utente')
      .addUserOption(option =>
        option.setName('utente')
          .setDescription('L\'utente a cui assegnare il ruolo')
          .setRequired(true))
      .addRoleOption(option =>
        option.setName('ruolo')
          .setDescription('Il ruolo da assegnare')
          .setRequired(true))
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

    new SlashCommandBuilder()
      .setName('giveroleall')
      .setDescription('Assegna un ruolo a tutti i membri del server')
      .addRoleOption(option =>
        option.setName('ruolo')
          .setDescription('Il ruolo da assegnare a tutti')
          .setRequired(true))
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
  ],

  async execute(interaction) {
    if (interaction.commandName === 'giverole') {
      const user = interaction.options.getUser('utente');
      const role = interaction.options.getRole('ruolo');
      const member = interaction.guild.members.cache.get(user.id);

      if (!member) {
        return interaction.reply({
          content: '❌ Utente non trovato nel server.',
          ephemeral: true
        });
      }

      try {
        await member.roles.add(role);
        await interaction.reply({
          content: `✅ Ruolo ${role.name} assegnato a ${user.username}.`
        });
      } catch (err) {
        console.error(err);
        await interaction.reply({
          content: '❌ Errore durante l\'assegnazione del ruolo.',
          ephemeral: true
        });
      }
    } else if (interaction.commandName === 'giveroleall') {
      const role = interaction.options.getRole('ruolo');

      await interaction.deferReply();

      const membri = await interaction.guild.members.fetch();
      let assegnati = 0;

      for (const membro of membri.values()) {
        if (!membro.roles.cache.has(role.id)) {
          try {
            await membro.roles.add(role);
            assegnati++;
          } catch (err) {
            console.error(`Errore con ${membro.user.username}:`, err);
          }
        }
      }

      await interaction.editReply({
        content: `✅ Ruolo ${role.name} assegnato a ${assegnati} membri.`
      });
    }
  }
};