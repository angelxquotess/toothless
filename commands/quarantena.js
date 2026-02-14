
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('quarantena')
    .setDescription('Mette un utente in quarantena')
    .addUserOption(option =>
      option.setName('utente')
        .setDescription('Utente da mettere in quarantena')
        .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  async execute(interaction) {
    const targetUser = interaction.options.getUser('utente');
    const member = interaction.guild.members.cache.get(targetUser.id);

    if (!member) {
      return interaction.reply({ content: '❌ Utente non trovato nel server.', ephemeral: true });
    }

    const quarantenaRoleId = '1407737088996147321';
    const memberRoleId = '1396600732987424788';
    
    const quarantenaRole = interaction.guild.roles.cache.get(quarantenaRoleId);
    const memberRole = interaction.guild.roles.cache.get(memberRoleId);

    if (!quarantenaRole) {
      return interaction.reply({ content: '❌ Ruolo quarantena non trovato.', ephemeral: true });
    }

    try {
      if (member.roles.cache.has(quarantenaRoleId)) {
        // Rimuovi quarantena e rimetti il ruolo membro
        await member.roles.remove(quarantenaRole);
        if (memberRole && !member.roles.cache.has(memberRoleId)) {
          await member.roles.add(memberRole);
        }
        await interaction.reply({ content: `✅ ${targetUser.tag} è stato rimosso dalla quarantena.` });
        console.log(`✅ ${targetUser.tag} rimosso dalla quarantena da ${interaction.user.tag}`);
      } else {
        // Metti in quarantena e rimuovi il ruolo membro
        await member.roles.add(quarantenaRole);
        if (memberRole && member.roles.cache.has(memberRoleId)) {
          await member.roles.remove(memberRole);
        }
        await interaction.reply({ content: `🔒 ${targetUser.tag} è stato messo in quarantena.` });
        console.log(`🔒 ${targetUser.tag} messo in quarantena da ${interaction.user.tag}`);
      }
    } catch (error) {
      console.error('Errore gestione quarantena:', error);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: '❌ Errore durante l\'operazione.', ephemeral: true });
      }
    }
  }
};
