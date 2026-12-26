const { EmbedBuilder } = require('discord.js');

/** Writes in the log channel who did what. If the channel is gone, the ticket still gets closed or deleted. */
async function logTicket(interaction, action, setup, config) {
    if (!config) return;

    const { guild, channel, user } = interaction;
    const embed = new EmbedBuilder()
        .setAuthor({ name: user.username, iconURL: user.displayAvatarURL() })
        .addFields(
            { name: 'Logged Info', value: `Ticket: ${channel.name}\nAction: ${action}`, inline: true },
            { name: 'Panel', value: setup ? `<#${setup.channelId}>` : 'Unknown', inline: true }
        )
        .setColor('Red')
        .setTimestamp();

    try {
        await guild.channels.cache.get(config.channelLog)?.send({ embeds: [embed] });
    } catch (error) {
        console.error('Could not send the ticket log:', error.message);
    }
}

module.exports = { logTicket };
