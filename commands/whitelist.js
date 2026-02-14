
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
  data: [
    new SlashCommandBuilder()
      .setName('whitelist-add')
      .setDescription('Aggiungi un utente alla whitelist moderazione')
      .addUserOption(option =>
        option.setName('utente')
          .setDescription('Utente da aggiungere alla whitelist')
          .setRequired(true))
      .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    new SlashCommandBuilder()
      .setName('whitelist-remove')
      .setDescription('Rimuovi un utente dalla whitelist moderazione')
      .addUserOption(option =>
        option.setName('utente')
          .setDescription('Utente da rimuovere dalla whitelist')
          .setRequired(true))
      .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    new SlashCommandBuilder()
      .setName('whitelist-list')
      .setDescription('Mostra gli utenti nella whitelist')
      .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  ],

  async execute(interaction, { moderazione, saveModerazione }) {
    if (interaction.commandName === 'whitelist-add') {
      const utente = interaction.options.getUser('utente');
      
      if (!moderazione.whitelist) {
        moderazione.whitelist = [];
      }
      
      if (moderazione.whitelist.includes(utente.id)) {
        return interaction.reply({
          content: '❌ Questo utente è già nella whitelist.',
          ephemeral: true
        });
      }
      
      moderazione.whitelist.push(utente.id);
      saveModerazione();
      
      await interaction.reply({
        content: `✅ ${utente.tag} è stato aggiunto alla whitelist moderazione.`,
        ephemeral: true
      });
      
    } else if (interaction.commandName === 'whitelist-remove') {
      const utente = interaction.options.getUser('utente');
      
      if (!moderazione.whitelist || !moderazione.whitelist.includes(utente.id)) {
        return interaction.reply({
          content: '❌ Questo utente non è nella whitelist.',
          ephemeral: true
        });
      }
      
      moderazione.whitelist = moderazione.whitelist.filter(id => id !== utente.id);
      saveModerazione();
      
      await interaction.reply({
        content: `✅ ${utente.tag} è stato rimosso dalla whitelist moderazione.`,
        ephemeral: true
      });
      
    } else if (interaction.commandName === 'whitelist-list') {
      if (!moderazione.whitelist || moderazione.whitelist.length === 0) {
        return interaction.reply({
          content: '📋 La whitelist è vuota.',
          ephemeral: true
        });
      }
      
      const utenti = [];
      for (const userId of moderazione.whitelist) {
        try {
          const user = await interaction.client.users.fetch(userId);
          utenti.push(`- ${user.tag} (${userId})`);
        } catch (error) {
          utenti.push(`- Utente sconosciuto (${userId})`);
        }
      }
      
      await interaction.reply({
        content: `📋 **Whitelist Moderazione:**\n${utenti.join('\n')}`,
        ephemeral: true
      });
    }
  }
};
