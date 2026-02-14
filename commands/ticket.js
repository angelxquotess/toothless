
const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionsBitField } = require('discord.js');

module.exports = {
  data: [
    new SlashCommandBuilder()
      .setName('ticket-setup')
      .setDescription('Configura il sistema ticket')
      .addChannelOption(option =>
        option.setName('canale')
          .setDescription('Canale dove inviare il messaggio per creare ticket')
          .setRequired(true))
      .addChannelOption(option =>
        option.setName('categoria')
          .setDescription('Categoria dove creare i ticket')
          .addChannelTypes(ChannelType.GuildCategory)
          .setRequired(true))
      .addRoleOption(option =>
        option.setName('ruolo-staff')
          .setDescription('Ruolo staff che può vedere i ticket')
          .setRequired(true))
      .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    new SlashCommandBuilder()
      .setName('ticket-close')
      .setDescription('Chiudi il ticket corrente')
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

    new SlashCommandBuilder()
      .setName('rename')
      .setDescription('Rinomina il ticket corrente')
      .addStringOption(option =>
        option.setName('nome')
          .setDescription('Il nuovo nome del ticket')
          .setRequired(true))
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
  ],

  async execute(interaction, { config, saveConfig }) {
    if (interaction.commandName === 'ticket-setup') {
      const canale = interaction.options.getChannel('canale');
      const categoria = interaction.options.getChannel('categoria');
      const ruoloStaff = interaction.options.getRole('ruolo-staff');

      if (categoria.type !== ChannelType.GuildCategory) {
        return interaction.reply({
          content: '❌ Devi selezionare una categoria per i ticket.',
          ephemeral: true
        });
      }

      // Salva configurazione ticket
      if (!config.ticket) config.ticket = {};
      config.ticket[interaction.guild.id] = {
        channelId: canale.id,
        categoryId: categoria.id,
        staffRoleId: ruoloStaff.id
      };
      saveConfig();

      const embed = new EmbedBuilder()
        .setColor('#00ff00')
        .setTitle('🎫 Sistema Ticket')
        .setDescription('Clicca il bottone qui sotto per creare un nuovo ticket.')
        .setFooter({ text: 'Sistema Ticket - Powered by The SuperNatural' });

      const row = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId('create_ticket')
            .setLabel('Crea Ticket')
            .setStyle(ButtonStyle.Primary)
            .setEmoji('🎫')
        );

      await canale.send({ embeds: [embed], components: [row] });

      await interaction.reply({
        content: `✅ Sistema ticket configurato! Messaggio inviato in ${canale}.`,
        ephemeral: true
      });

    } else if (interaction.commandName === 'ticket-close') {
      if (!interaction.channel.name.startsWith('ticket-')) {
        return interaction.reply({
          content: '❌ Questo comando può essere usato solo nei canali ticket.',
          ephemeral: true
        });
      }

      const embed = new EmbedBuilder()
        .setColor('#ff0000')
        .setTitle('🔒 Chiusura Ticket')
        .setDescription('Sei sicuro di voler chiudere questo ticket?')
        .setFooter({ text: 'Questa azione è irreversibile' });

      const row = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId('confirm_close')
            .setLabel('Conferma')
            .setStyle(ButtonStyle.Danger)
            .setEmoji('✅'),
          new ButtonBuilder()
            .setCustomId('cancel_close')
            .setLabel('Annulla')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('❌')
        );

      try {
        await interaction.reply({ embeds: [embed], components: [row] });
      } catch (error) {
        console.error('Errore risposta chiusura ticket:', error);
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: '❌ Errore durante la chiusura del ticket.', ephemeral: true });
        }
      }

    } else if (interaction.commandName === 'rename') {
      if (!interaction.channel.name.startsWith('ticket-')) {
        return interaction.reply({
          content: '❌ Questo comando può essere usato solo nei canali ticket.',
          ephemeral: true
        });
      }

      const nuovoNome = interaction.options.getString('nome');
      const nomeFormattato = `ticket-${nuovoNome.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;

      try {
        await interaction.channel.setName(nomeFormattato);
        await interaction.reply({
          content: `✅ Nome del ticket cambiato in: **${nomeFormattato}**`,
          ephemeral: true
        });
      } catch (error) {
        console.error('Errore rinominando ticket:', error);
        await interaction.reply({
          content: '❌ Errore durante la rinomina del ticket.',
          ephemeral: true
        });
      }
    }
  }
};
