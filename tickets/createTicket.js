const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelType,
    EmbedBuilder,
    MessageFlags,
    OverwriteType,
    PermissionFlagsBits,
    TimestampStyles,
    time
} = require('discord.js');

const setupSchema = require('../schemas/setupSchema');
const configSchema = require('../schemas/configSchema');
const ticketSchema = require('../schemas/ticketSchema');
const { replyError } = require('../utils/replies');

const TICKET_PERMISSIONS = [
    PermissionFlagsBits.ViewChannel,
    PermissionFlagsBits.SendMessages,
    PermissionFlagsBits.ReadMessageHistory
];

/** People whose ticket is being created right now, so that a double click doesn't create two. */
const creating = new Set();

/** "Create Ticket" button of the panel. */
async function createTicket(interaction) {
    const { guild, user } = interaction;
    const key = `${guild.id}-${user.id}`;

    if (creating.has(key)) return replyError(interaction, 'Your ticket is already being created.');
    creating.add(key);
    try {
        await create(interaction);
    } finally {
        creating.delete(key);
    }
}

async function create(interaction) {
    const { guild, message, user } = interaction;

    await interaction.reply({ content: '⌛ Creating your ticket... **Please wait**.', flags: MessageFlags.Ephemeral });

    const [setup, config, tickets] = await Promise.all([
        setupSchema.findOne({ guildId: guild.id }),
        configSchema.findOne({ guildId: guild.id }),
        ticketSchema.find({ guildId: guild.id, userId: user.id, isClose: false })
    ]);

    if (setup?.messageId !== message.id) return replyError(interaction, 'This panel is no longer active.');

    const open = tickets.find(ticket => guild.channels.cache.has(ticket.channelId));
    if (open) return replyError(interaction, `You already have a ticket created in <#${open.channelId}>`);

    const channel = await guild.channels.create({
        name: `ticket-${user.username}`,
        type: ChannelType.GuildText,
        parent: guild.channels.cache.has(setup.categoryId) ? setup.categoryId : null,
        permissionOverwrites: whoCanSee(interaction, config)
    });

    try {
        await ticketSchema.create({ guildId: guild.id, userId: user.id, channelId: channel.id });
        await channel.send(welcomeMessage(interaction, channel, config));
    } catch (error) {
        // Without its record or its buttons the ticket is useless: better not to leave it there.
        await ticketSchema.deleteOne({ channelId: channel.id }).catch(() => {});
        await channel.delete().catch(() => {});
        throw error;
    }

    return interaction.editReply(`✅ Ticket created on **${channel}**.`);
}

/** The person, the support team and the bot. Nobody else. */
function whoCanSee({ client, guild, user }, config) {
    const overwrites = [
        { id: guild.id, type: OverwriteType.Role, deny: [PermissionFlagsBits.ViewChannel] },
        { id: client.user.id, type: OverwriteType.Member, allow: TICKET_PERMISSIONS },
        { id: user.id, type: OverwriteType.Member, allow: TICKET_PERMISSIONS }
    ];

    if (config && guild.roles.cache.has(config.supportRoleId)) {
        overwrites.push({ id: config.supportRoleId, type: OverwriteType.Role, allow: TICKET_PERMISSIONS });
    }

    return overwrites;
}

function welcomeMessage({ member, user }, channel, config) {
    const buttons = [
        { customId: 'ticket-close-button', emoji: '🔒', style: ButtonStyle.Danger, action: 'Close ticket' },
        { customId: 'ticket-delete-button', emoji: '🗑', style: ButtonStyle.Secondary, action: 'Delete ticket' }
    ];
    // Transcripts need the channel chosen in /config.
    if (config) buttons.push({ customId: 'ticket-transcript-button', emoji: '📝', style: ButtonStyle.Primary, action: 'Transcript ticket' });

    const embed = new EmbedBuilder()
        .setAuthor({ name: `${user.username}'s ticket`, iconURL: member.displayAvatarURL() })
        .setDescription([
            'Thanks for creating a ticket!',
            'Support will be with you shortly',
            '',
            ...buttons.map(({ emoji, action }) => `${emoji} - ${action}`)
        ].join('\n'))
        .addFields({ name: 'Created at:', value: time(channel.createdAt, TimestampStyles.RelativeTime) })
        .setColor('Green');

    const row = new ActionRowBuilder().addComponents(
        buttons.map(({ customId, emoji, style }) => new ButtonBuilder().setCustomId(customId).setEmoji(emoji).setStyle(style))
    );

    return { embeds: [embed], components: [row] };
}

module.exports = { createTicket };
