const { OverwriteType, TimestampStyles, time } = require('discord.js');

const setupSchema = require('../schemas/setupSchema');
const configSchema = require('../schemas/configSchema');
const ticketSchema = require('../schemas/ticketSchema');
const { askConfirmation } = require('../utils/confirm');
const { logTicket } = require('../utils/logTicket');
const { replyError } = require('../utils/replies');

/** 🔒 button: anyone in the ticket can close it. */
async function askToClose(interaction) {
    const ticket = await ticketSchema.findOne({ channelId: interaction.channelId });

    if (!ticket) return replyError(interaction, 'This channel is not a ticket.');
    if (ticket.isClose) return replyError(interaction, 'This ticket is already **closed**!');

    return askConfirmation(interaction, {
        question: '🔒 Close this ticket? Whoever opened it will no longer see it.',
        customId: 'ticket-close-confirm',
        label: 'Close ticket'
    });
}

/** The ticket stays there for the support team, hidden from who opened it. */
async function closeTicket(interaction) {
    const { guild, channel, user } = interaction;

    await interaction.deferUpdate();

    const ticket = await ticketSchema.findOne({ channelId: channel.id });
    if (!ticket) return replyError(interaction, 'This channel is not a ticket.');

    await channel.permissionOverwrites.edit(ticket.userId, { ViewChannel: false }, { type: OverwriteType.Member });

    // In a single operation: if two people confirm at once, only one closes it.
    const { modifiedCount } = await ticketSchema.updateOne({ channelId: channel.id, isClose: false }, { isClose: true });
    if (!modifiedCount) return replyError(interaction, 'This ticket is already **closed**!');

    // If who opened it closes it, they can't see this channel anymore, not even this answer.
    await interaction.editReply({ content: '✅ Ticket closed.', components: [] }).catch(() => {});
    await channel.send(`✅ Ticket **closed** by ${user} ${time(new Date(), TimestampStyles.RelativeTime)}.`);

    const [setup, config] = await Promise.all([
        setupSchema.findOne({ guildId: guild.id }),
        configSchema.findOne({ guildId: guild.id })
    ]);
    await logTicket(interaction, 'Closed', setup, config);
}

module.exports = { askToClose, closeTicket };
