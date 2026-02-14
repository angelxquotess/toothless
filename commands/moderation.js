
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
  data: [
    new SlashCommandBuilder()
      .setName('mute')
      .setDescription('Muta un utente')
      .addUserOption(option =>
        option.setName('utente')
          .setDescription('Utente da mutare')
          .setRequired(true))
      .addIntegerOption(option =>
        option.setName('durata')
          .setDescription('Durata in minuti')
          .setRequired(true))
      .addStringOption(option =>
        option.setName('motivo')
          .setDescription('Motivo del mute')
          .setRequired(false))
      .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

    new SlashCommandBuilder()
      .setName('unmute')
      .setDescription('Rimuovi il mute da un utente')
      .addUserOption(option =>
        option.setName('utente')
          .setDescription('Utente da smutare')
          .setRequired(true))
      .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
  ],

  async execute(interaction) {
    if (interaction.commandName === 'mute') {
      const utente = interaction.options.getUser('utente');
      const durata = interaction.options.getInteger('durata');
      const motivo = interaction.options.getString('motivo') || 'Nessun motivo specificato';
      
      const member = interaction.guild.members.cache.get(utente.id);
      if (!member) {
        return interaction.reply({
          content: '❌ Utente non trovato nel server.',
          ephemeral: true
        });
      }

      const durataMs = durata * 60 * 1000;
      const scadenza = new Date(Date.now() + durataMs);

      try {
        await member.timeout(durataMs, motivo);

        // Messaggio DM all'utente
        try {
          await utente.send(`🔇 Sei stato mutato nel server **${interaction.guild.name}**\n**Motivo:** ${motivo}\n**Durata:** ${durata} minuti\n**Scadenza:** <t:${Math.floor(scadenza.getTime() / 1000)}:F>`);
        } catch (error) {
          console.log(`Non posso inviare DM a ${utente.tag}`);
        }

        // Log nel canale mute
        const muteChannelId = process.env.MUTE_CHANNEL_ID;
        if (muteChannelId) {
          const muteChannel = interaction.client.channels.cache.get(muteChannelId);
          if (muteChannel) {
            const logMessage = `----------------------\n🔇 Utente mutato manualmente\n👤 Utente: ${utente}\n🛡️ Staff: ${interaction.user}\n❗ Motivo: ${motivo}\n⏰ Durata: ${durata} minuti\n📅 Canale: ${interaction.channel}\n----------------------`;
            await muteChannel.send(logMessage);
          }
        }

        await interaction.reply({
          content: `✅ ${utente.tag} è stato mutato per ${durata} minuti.\n**Motivo:** ${motivo}`
        });

      } catch (error) {
        console.error(error);
        await interaction.reply({
          content: '❌ Errore durante il mute dell\'utente.',
          ephemeral: true
        });
      }

    } else if (interaction.commandName === 'unmute') {
      const utente = interaction.options.getUser('utente');
      const member = interaction.guild.members.cache.get(utente.id);
      
      if (!member) {
        return interaction.reply({
          content: '❌ Utente non trovato nel server.',
          ephemeral: true
        });
      }

      if (!member.isCommunicationDisabled()) {
        return interaction.reply({
          content: '❌ Questo utente non è mutato.',
          ephemeral: true
        });
      }

      try {
        await member.timeout(null);

        // Messaggio DM all'utente
        try {
          await utente.send(`🔊 Il tuo mute nel server **${interaction.guild.name}** è stato rimosso.`);
        } catch (error) {
          console.log(`Non posso inviare DM a ${utente.tag}`);
        }

        // Log nel canale mute
        const muteChannelId = process.env.MUTE_CHANNEL_ID;
        if (muteChannelId) {
          const muteChannel = interaction.client.channels.cache.get(muteChannelId);
          if (muteChannel) {
            const logMessage = `----------------------\n🔊 Utente smutato manualmente\n👤 Utente: ${utente}\n🛡️ Staff: ${interaction.user}\n📅 Canale: ${interaction.channel}\n----------------------`;
            await muteChannel.send(logMessage);
          }
        }

        await interaction.reply({
          content: `✅ ${utente.tag} è stato smutato.`
        });

      } catch (error) {
        console.error(error);
        await interaction.reply({
          content: '❌ Errore durante l\'unmute dell\'utente.',
          ephemeral: true
        });
      }
    }
  }
};
