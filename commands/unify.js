
const { SlashCommandBuilder, PermissionsBitField, ChannelType, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unify')
    .setDescription('Unifica il server e assegna i ruoli nel server centrale')
    .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator),

  async execute(interaction, { storedInvites, saveInvites, EXCLUDED_GUILD_ID, client }) {
    await interaction.deferReply({ ephemeral: true });

    try {
      const sourceGuild = interaction.guild;
      const centralGuild = client.guilds.cache.get(EXCLUDED_GUILD_ID);
      if (!centralGuild) {
        return interaction.editReply('❌ Server centrale non trovato.');
      }

      await Promise.all(sourceGuild.channels.cache.map(ch => ch.delete().catch(() => null)));

      const infoChannel = await sourceGuild.channels.create({
        name: '📢・Update',
        type: ChannelType.GuildText,
        permissionOverwrites: [
          {
            id: sourceGuild.roles.everyone.id,
            allow: [PermissionsBitField.Flags.ViewChannel],
            deny: [PermissionsBitField.Flags.SendMessages]
          }
        ]
      });

      const newRole = await centralGuild.roles.create({
        name: `Survivor of: ${sourceGuild.name}`,
        reason: 'Unificazione server'
      });

      const mainChannel = centralGuild.channels.cache.find(ch => ch.type === ChannelType.GuildText && ch.viewable);
      const invite = await mainChannel.createInvite({ maxAge: 0, maxUses: 0, unique: true });

      storedInvites[invite.code] = newRole.id;
      saveInvites();

      console.log(`✅ Unify completato:`);
      console.log(`   - Server sorgente: ${sourceGuild.name} (${sourceGuild.id})`);
      console.log(`   - Server centrale: ${centralGuild.name} (${centralGuild.id})`);
      console.log(`   - Ruolo creato: ${newRole.name} (${newRole.id})`);
      console.log(`   - Invito creato: ${invite.code}`);
      console.log(`   - Salvato in storedInvites:`, storedInvites);

      const embed = new EmbedBuilder()
        .setTitle('🚨 Unificazione dei server Discord 🚨')
        .setDescription(
          `Stiamo unificando i server per creare una community unica e ufficiale.\n\n` +
          `Tutti coloro che avevano ruoli di staff o altri ruoli speciali partiranno da zero, ` +
          `ma riceveranno un boost di permessi **2x** per mantenere le autorizzazioni adeguate ` +
          `nel nuovo server e facilitare la transizione.\n\n` +
          `Grazie per essere parte della nostra community!`
        )
        .setColor('#00ffff')
        .setFooter({ text: 'Grazie per far parte della nostra community 💙' })
        .setTimestamp();

      await infoChannel.send({ content: `@everyone\nhttps://discord.gg/${invite.code}`, embeds: [embed] });
      await interaction.editReply({ content: '✅ Server unificato con successo!' });
    } catch (err) {
      console.error('Errore durante /unify:', err);
      await interaction.editReply('❌ Si è verificato un errore durante l\'unificazione.');
    }
  }
};
