
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const fs = require('fs');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('customize')
    .setDescription('Personalizza il tuo ruolo')
    .addStringOption(option =>
      option.setName('nome')
        .setDescription('Nuovo nome del tuo ruolo')
        .setRequired(false))
    .addStringOption(option =>
      option.setName('colore')
        .setDescription('Nuovo colore HEX del tuo ruolo, es. #FF0000')
        .setRequired(false)),

  async execute(interaction, { userRoles, bannedWords, getOrCreateCustomRole, saveRoles }) {
    const member = interaction.member;
    const nome = interaction.options.getString('nome');
    let colore = interaction.options.getString('colore');

    if (!nome && !colore) {
      await interaction.reply({
        content: '❗ Devi fornire almeno il nome o il colore da modificare.',
        ephemeral: true
      });
      return;
    }

    if (nome) {
      const nomeLower = nome.toLowerCase();
      if (bannedWords.some(word => nomeLower.includes(word))) {
        await interaction.reply({
          content: '🚫 Il nome del ruolo contiene una parola vietata.',
          ephemeral: true
        });
        return;
      }
    }

    const role = await getOrCreateCustomRole(interaction.guild, member);
    const risposta = [];

    if (nome) {
      try {
        await role.setName(nome);
        risposta.push(`✅ Nome cambiato in **${nome}**`);
      } catch {
        risposta.push('❌ Errore cambiando il nome del ruolo (permessi o gerarchia).');
      }
    }

    if (colore) {
      if (!/^#([0-9A-F]{6})$/i.test(colore)) {
        risposta.push('❌ Colore non valido. Usa formato HEX come #FF0000');
      } else {
        try {
          await role.setColor(colore);
          risposta.push(`✅ Colore cambiato in **${colore}**`);
        } catch {
          risposta.push('❌ Errore cambiando il colore del ruolo (permessi o gerarchia).');
        }
      }
    }

    // Save the custom role for this user
    userRoles[member.id] = role.id;
    saveRoles();

    await interaction.reply({
      content: risposta.join('\n'),
      ephemeral: true
    });
  }
};
