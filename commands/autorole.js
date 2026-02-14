
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
  data: [
    new SlashCommandBuilder()
      .setName('setautorole')
      .setDescription('Imposta un ruolo da assegnare automaticamente ai nuovi membri')
      .addRoleOption(option =>
        option.setName('ruolo')
          .setDescription('Il ruolo da assegnare automaticamente')
          .setRequired(true))
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    new SlashCommandBuilder()
      .setName('unsetautorole')
      .setDescription('Rimuove un ruolo dalla lista dei ruoli automatici')
      .addRoleOption(option =>
        option.setName('ruolo')
          .setDescription('Il ruolo da rimuovere')
          .setRequired(true))
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    new SlashCommandBuilder()
      .setName('listautorole')
      .setDescription('Mostra la lista dei ruoli automatici configurati per questo server')
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  ],

  async execute(interaction, { config, saveConfig }) {
    const guildId = interaction.guild.id;

    if (interaction.commandName === 'setautorole') {
      const role = interaction.options.getRole('ruolo');

      if (!config.autorole) config.autorole = {};
      if (!Array.isArray(config.autorole[guildId])) config.autorole[guildId] = [];

      if (config.autorole[guildId].includes(role.id)) {
        return interaction.reply({ 
          content: `ℹ️ Il ruolo **${role.name}** è già presente nella lista dei ruoli automatici.`, 
          ephemeral: true 
        });
      }

      config.autorole[guildId].push(role.id);
      saveConfig();

      return interaction.reply(`✅ Il ruolo **${role.name}** è stato aggiunto alla lista dei ruoli automatici.`);
    }

    if (interaction.commandName === 'unsetautorole') {
      const role = interaction.options.getRole('ruolo');

      if (!config.autorole || !Array.isArray(config.autorole[guildId])) {
        return interaction.reply({ 
          content: 'ℹ️ Nessun ruolo automatico configurato per questo server.', 
          ephemeral: true 
        });
      }

      const index = config.autorole[guildId].indexOf(role.id);
      if (index === -1) {
        return interaction.reply({ 
          content: `ℹ️ Il ruolo **${role.name}** non è nella lista dei ruoli automatici.`, 
          ephemeral: true 
        });
      }

      config.autorole[guildId].splice(index, 1);

      if (config.autorole[guildId].length === 0) {
        delete config.autorole[guildId];
      }

      saveConfig();

      return interaction.reply(`✅ Il ruolo **${role.name}** è stato rimosso dalla lista dei ruoli automatici.`);
    }

    if (interaction.commandName === 'listautorole') {
      if (!config.autorole || !config.autorole[guildId] || config.autorole[guildId].length === 0) {
        return interaction.reply({ 
          content: '❌ Non ci sono ruoli automatici configurati per questo server.', 
          ephemeral: true 
        });
      }

      const roleIds = config.autorole[guildId];
      const roles = roleIds
        .map(id => interaction.guild.roles.cache.get(id))
        .filter(role => role);

      if (roles.length === 0) {
        return interaction.reply({ 
          content: '❌ Nessun ruolo valido trovato nella lista dei ruoli automatici.', 
          ephemeral: true 
        });
      }

      const roleList = roles.map(role => `- ${role.name} (<@&${role.id}>)`).join('\n');

      return interaction.reply({ 
        content: `📋 Ruoli automatici per questo server:\n${roleList}`, 
        ephemeral: true 
      });
    }
  }
};
