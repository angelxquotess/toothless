const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('server')
        .setDescription('Mostra le informazioni dettagliate del server'),
    async execute(interaction) {
        const { guild } = interaction;

        // Ottieni alcune informazioni del server
        const owner = await guild.fetchOwner();
        const onlineMembers = guild.members.cache.filter(member => member.presence?.status === 'online').size;
        const totalMembers = guild.memberCount;
        const boostLevel = guild.premiumTier;
        const verificationLevel = guild.verificationLevel;
        const channels = {
            text: guild.channels.cache.filter(c => c.type === 0).size, // Text Channels
            voice: guild.channels.cache.filter(c => c.type === 2).size // Voice Channels
        };
        const roles = guild.roles.cache.sort((a, b) => b.position - a.position).map(role => role.name).slice(0, 5).join(', ');

        // Embed personalizzato
        const embed = new EmbedBuilder()
            .setTitle(`${guild.name} - Server Info`)
            .setThumbnail(guild.iconURL({ dynamic: true, size: 1024 }))
            .setColor('#00BFFF')
            .addFields(
                { name: '🆔 Server ID', value: guild.id, inline: true },
                { name: '📅 Created On', value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:R>`, inline: true },
                { name: '👑 Owner', value: `${owner.user.tag} e notvortex__`, inline: true },
                { name: '👥 Members', value: `${totalMembers} members\n${onlineMembers} online`, inline: true },
                { name: '💎 Boosts', value: `${guild.premiumSubscriptionCount} Boosts (Level ${boostLevel})`, inline: true },
                { name: '💬 Channels', value: `${channels.text} Text | ${channels.voice} Voice`, inline: true },
            )
            .setImage(guild.bannerURL({ size: 1024 }))
            .setFooter({ text: 'Server Info Command', iconURL: interaction.user.displayAvatarURL({ dynamic: true }) })
            .setTimestamp();

        await interaction.reply({ embeds: [embed] });
    },
};
