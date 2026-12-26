const { EmbedBuilder, MessageFlags } = require('discord.js');

function errorEmbed(text) {
    return new EmbedBuilder()
        .setAuthor({ name: 'Error', iconURL: 'https://i.imgur.com/UhD2EUb.png' })
        .setDescription(text)
        .setColor('Red');
}

/** Shows an error only to the person who used the button or command. */
function replyError(interaction, text) {
    const message = { content: '', embeds: [errorEmbed(text)], components: [] };

    return interaction.deferred || interaction.replied
        ? interaction.editReply(message)
        : interaction.reply({ ...message, flags: MessageFlags.Ephemeral });
}

/** Runs a handler and, if something breaks, says so instead of leaving the person waiting. */
async function safely(interaction, handler) {
    try {
        await handler(interaction);
    } catch (error) {
        console.error('Ticket system error:', error);
        await replyError(interaction, 'Something went wrong. Check that I have the `Manage Channels` and `Manage Roles` permissions, and try again.').catch(() => {});
    }
}

module.exports = { replyError, safely };
