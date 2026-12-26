const { setTimeout: wait } = require('node:timers/promises');
const { TimestampStyles, time } = require('discord.js');

const setupSchema = require('../schemas/setupSchema');
const configSchema = require('../schemas/configSchema');
const ticketSchema = require('../schemas/ticketSchema');
const { askConfirmation } = require('../utils/confirm');
const { logTicket } = require('../utils/logTicket');
const { replyError } = require('../utils/replies');
const { isStaff } = require('../utils/staff');

const SECONDS_BEFORE_DELETING = 3;
const ONLY_STAFF = 'You need the **support** role or the **administrator** permission to delete a ticket.';

/** 🗑 button: only for the support team. */
async function askToDelete(interaction) {
    const [config, ticket] = await Promise.all([
        configSchema.findOne({ guildId: interaction.guildId }),
        ticketSchema.findOne({ channelId: interaction.channelId })
    ]);

    if (!isStaff(interaction.member, config)) return replyError(interaction, ONLY_STAFF);
    if (!ticket) return replyError(interaction, 'This channel is not a ticket.');

    return askConfirmation(interaction, {
        question: '🗑 Delete this ticket? The channel and its messages will be lost.',
        customId: 'ticket-delete-confirm',
        label: 'Delete ticket'
    });
}

async function deleteTicket(interaction) {
    const { guild, channel, member, user } = interaction;

    await interaction.deferUpdate();

    const [setup, config, ticket] = await Promise.all([
        setupSchema.findOne({ guildId: guild.id }),
        configSchema.findOne({ guildId: guild.id }),
        ticketSchema.findOne({ channelId: channel.id })
    ]);

    if (!isStaff(member, config)) return replyError(interaction, ONLY_STAFF);
    if (!ticket) return replyError(interaction, 'This channel is not a ticket.');

    await interaction.editReply({ content: '✅ Deleting the ticket...', components: [] });
    await channel.send(`✅ The ticket will be **deleted** in ${SECONDS_BEFORE_DELETING} seconds.\nAction carried out by ${user} ${time(new Date(), TimestampStyles.RelativeTime)}.`);
    await wait(SECONDS_BEFORE_DELETING * 1000);

    await channel.delete();
    await ticketSchema.deleteOne({ channelId: channel.id });
    await logTicket(interaction, 'Deleted', setup, config);
}

module.exports = { askToDelete, deleteTicket };
