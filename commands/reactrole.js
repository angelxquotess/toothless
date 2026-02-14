
const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

const colorMap = {
  red: ButtonStyle.Danger,
  green: ButtonStyle.Success,
  blurple: ButtonStyle.Primary,
  blue: ButtonStyle.Primary,
  gray: ButtonStyle.Secondary,
  grey: ButtonStyle.Secondary,
  yellow: ButtonStyle.Primary,
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('reactrole')
    .setDescription('Crea un messaggio con bottoni per i ruoli')
    .addStringOption(option =>
      option.setName('titolo')
        .setDescription('Titolo del messaggio')
        .setRequired(true))
    .addStringOption(option =>
      option.setName('ruoli')
        .setDescription('Formato: emoji @ruolo colore, uno per riga')
        .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

  async execute(interaction, { reactionRolesDB, saveReactionRoles }) {
    const titolo = interaction.options.getString('titolo');
    const optionsRaw = interaction.options.getString('ruoli');

    let lines = optionsRaw.split('\n').filter(l => l.trim().length > 0);
    if (lines.length === 0) {
      lines = optionsRaw.split(',').filter(l => l.trim().length > 0);
    }

    const items = [];

    for (const line of lines) {
      const parts = line.trim().split(/\s+/);
      if (parts.length < 2) {
        return interaction.reply({
          content: `❌ Riga malformattata: "${line}". Usa: emoji @ruolo [colore]`,
          ephemeral: true
        });
      }
      
      const emoji = parts[0];
      const ruoloRaw = parts[1];
      const coloreRaw = parts[2] || 'blurple';

      const roleId = ruoloRaw.match(/\d+/)?.[0];
      if (!roleId) {
        return interaction.reply({
          content: `❌ Ruolo non valido: ${ruoloRaw}`,
          ephemeral: true
        });
      }

      const role = interaction.guild.roles.cache.get(roleId);
      if (!role) {
        return interaction.reply({
          content: `❌ Ruolo non trovato: ${ruoloRaw}`,
          ephemeral: true
        });
      }

      const buttonStyle = colorMap[coloreRaw.toLowerCase()] || ButtonStyle.Primary;
      
      items.push({
        emoji,
        role,
        buttonStyle
      });
    }

    if (items.length === 0) {
      return interaction.reply({
        content: '❌ Nessun ruolo valido fornito.',
        ephemeral: true
      });
    }

    // Create description with role mappings
    let description = '📖 **Clicca un bottone per aggiungere/rimuovere il ruolo corrispondente**\n\n';
    
    for (const item of items) {
      description += `${item.emoji} ➜ ${item.role}\n`;
    }

    const embed = new EmbedBuilder()
      .setTitle(`📌 ${titolo}`)
      .setColor('#0099ff')
      .setDescription(description);

    const rows = [];
    let currentRow = new ActionRowBuilder();
    let buttonsInRow = 0;

    for (const item of items) {
      if (buttonsInRow >= 5) {
        rows.push(currentRow);
        currentRow = new ActionRowBuilder();
        buttonsInRow = 0;
      }

      const button = new ButtonBuilder()
        .setCustomId(`rr_${item.role.id}`)
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(item.emoji);

      currentRow.addComponents(button);
      buttonsInRow++;
    }

    if (buttonsInRow > 0) {
      rows.push(currentRow);
    }

    // Send to specific channel
    const targetChannel = interaction.guild.channels.cache.get('1399056115509104720');
    if (!targetChannel) {
      return interaction.reply({
        content: '❌ Canale per reaction role non trovato.',
        ephemeral: true
      });
    }

    const message = await targetChannel.send({
      embeds: [embed],
      components: rows
    });

    await interaction.reply({
      content: `✅ Messaggio reaction role creato in ${targetChannel}!`,
      ephemeral: true
    });

    // Store reaction role data
    if (!reactionRolesDB[interaction.guildId]) {
      reactionRolesDB[interaction.guildId] = {};
    }

    reactionRolesDB[interaction.guildId][message.id] = {
      channelId: interaction.channelId,
      roles: items.map(item => ({ roleId: item.role.id }))
    };

    saveReactionRoles();
  }
};
