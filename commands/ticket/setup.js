const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelType,
    ChatInputCommandInteraction,
    Client,
    EmbedBuilder,
    InteractionContextType,
    MessageFlags,
    PermissionFlagsBits,
    SlashCommandBuilder
} = require('discord.js');

const setupSchema = require('../../schemas/setupSchema');
const { replyError, safely } = require('../../utils/replies');

const DEFAULT_DESCRIPTION = 'Click the `Create Ticket` button below to create a ticket and our support team will get back to you. Please be patient.';

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setup')
        .setDescription('Set up the ticket system.')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .setContexts(InteractionContextType.Guild)
        .addChannelOption(channel =>
            channel
                .setName('channel')
                .setDescription('Channel where the bot will send the ticket message.')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(true)
        )
        .addChannelOption(category =>
            category
                .setName('category')
                .setDescription('Category where the tickets will be created.')
                .addChannelTypes(ChannelType.GuildCategory)
                .setRequired(true)
        )
        .addStringOption(description =>
            description
                .setName('description')
                .setDescription('The description of the embed in the ticket system panel.')
                .setMaxLength(4096)
        ),
    /**
     * ! Check the order of how you pass parameters in your slash command handler
     *
     * @param {Client} client
     * @param {ChatInputCommandInteraction} interaction
     */
    async execute(client, interaction) {
        await safely(interaction, setUp);
    }
};

async function setUp(interaction) {
    const { options, guild } = interaction;
    const channel = options.getChannel('channel');
    const category = options.getChannel('category');
    const embedDescription = options.getString('description') ?? DEFAULT_DESCRIPTION;

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const previous = await setupSchema.findOne({ guildId: guild.id });

    let panel;
    try {
        panel = await channel.send(ticketPanel(guild, embedDescription));
    } catch (error) {
        console.error('Could not send the ticket panel:', error.message);
        return replyError(interaction, `I can't send messages in ${channel}. Check my permissions there and try again.`);
    }

    await setupSchema.updateOne(
        { guildId: guild.id },
        { channelId: channel.id, categoryId: category.id, messageId: panel.id, embedDescription },
        { upsert: true }
    );

    // The old panel goes last: if something fails before, the server still has one that works.
    if (previous) await deletePanel(guild, previous);

    const embed = new EmbedBuilder()
        .setAuthor({ name: 'Ticket setup completed successfully', iconURL: 'https://i.imgur.com/6gvcooF.gif' })
        .setDescription('> Correctly set up the ticket system.')
        .addFields(
            { name: 'Channel:', value: `${channel}` },
            { name: 'Category:', value: `${category}` }
        )
        .setColor('Green');

    return interaction.editReply({ embeds: [embed] });
}

async function deletePanel(guild, { channelId, messageId }) {
    if (!messageId) return;
    // Maybe someone already deleted it by hand.
    await guild.channels.cache.get(channelId)?.messages.delete(messageId).catch(() => {});
}

/** The public message with the "Create Ticket" button. */
function ticketPanel(guild, description) {
    const embed = new EmbedBuilder()
        .setAuthor({ name: `${guild.name}'s - Ticket Panel`, iconURL: 'https://i.imgur.com/xS1riaP.png' })
        .setDescription(description)
        .setColor('Red')
        .setFooter({ text: 'Coded by @juan.cc02' });

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('ticket-button')
            .setEmoji('🎟')
            .setLabel('Create Ticket')
            .setStyle(ButtonStyle.Danger)
    );

    return { embeds: [embed], components: [row] };
}
