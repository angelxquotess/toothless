
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('delroles')
    .setDescription('Elimina uno o più ruoli specifici')
    .addStringOption(option =>
      option.setName('ruoli')
        .setDescription('ID dei ruoli da eliminare separati da spazi')
        .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

  async execute(interaction) {
    const ruoliInput = interaction.options.getString('ruoli');
    const roleIds = ruoliInput.trim().split(/\s+/).map(arg => {
      const match = arg.match(/\d+/);
      return match ? match[0] : null;
    }).filter(id => id !== null);

    if (roleIds.length === 0) {
      return interaction.reply({ 
        content: '⚠️ Devi specificare almeno un ID ruolo valido.', 
        ephemeral: true 
      });
    }

    await interaction.deferReply();

    const deletedRoles = [];
    const errors = [];

    for (const roleId of roleIds) {
      const role = interaction.guild.roles.cache.get(roleId);
      if (!role) {
        errors.push(`❌ Ruolo con ID \`${roleId}\` non trovato.`);
        continue;
      }

      try {
        await role.delete(`Eliminato da ${interaction.user.tag} tramite comando`);
        deletedRoles.push(role.name);
      } catch (error) {
        console.error(`Errore eliminando ruolo ${role.name}:`, error);
        errors.push(`⚠️ Errore nel cancellare il ruolo \`${role.name}\`.`);
      }
    }

    let response = '';
    if (deletedRoles.length > 0) {
      response += `✅ Ruoli eliminati: ${deletedRoles.join(', ')}\n`;
    }
    if (errors.length > 0) {
      response += errors.join('\n');
    }

    await interaction.editReply(response || '❌ Nessun ruolo è stato eliminato.');
  }
};
