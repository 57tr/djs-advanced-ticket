const {
    ChannelType,
    ChatInputCommandInteraction,
    Client,
    EmbedBuilder,
    InteractionContextType,
    MessageFlags,
    PermissionFlagsBits,
    SlashCommandBuilder
} = require('discord.js');

const configSchema = require('../../schemas/configSchema');
const setupSchema = require('../../schemas/setupSchema');
const { replyError, safely } = require('../../utils/replies');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('config')
        .setDescription('Config the ticket system.')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .setContexts(InteractionContextType.Guild)
        .addChannelOption(channel =>
            channel
                .setName('transcription_channel')
                .setDescription('Channel to send the transcript of closed tickets.')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(true)
        )
        .addChannelOption(channel =>
            channel
                .setName('logging_channel')
                .setDescription('Channel to send the log of the tickets.')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(true)
        )
        .addRoleOption(role =>
            role
                .setName('support_role')
                .setDescription('Select the role that will support the tickets.')
                .setRequired(true)
        ),
    /**
     * ! Check the order of how you pass parameters in your slash command handler
     *
     * @param {Client} client
     * @param {ChatInputCommandInteraction} interaction
     */
    async execute(client, interaction) {
        await safely(interaction, saveConfig);
    }
};

async function saveConfig(interaction) {
    const { options, guild } = interaction;
    const channelTranscript = options.getChannel('transcription_channel');
    const channelLog = options.getChannel('logging_channel');
    const supportRole = options.getRole('support_role');

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    if (!await setupSchema.exists({ guildId: guild.id })) {
        return replyError(interaction, 'You have not created a ticket system yet!\nTo create one run: `/setup <channel> <category>`.');
    }

    // Everyone in the server has the @everyone role: they would all see and delete every ticket.
    if (supportRole.id === guild.id) return replyError(interaction, 'The support role can\'t be `@everyone`.');

    await configSchema.updateOne(
        { guildId: guild.id },
        { channelTranscript: channelTranscript.id, channelLog: channelLog.id, supportRoleId: supportRole.id },
        { upsert: true }
    );

    const embed = new EmbedBuilder()
        .setTitle('Ticket System Config')
        .setDescription('Ticket config complete!')
        .addFields(
            { name: 'Channel transcript:', value: `${channelTranscript}`, inline: true },
            { name: 'Channel log:', value: `${channelLog}`, inline: true },
            { name: 'Support role:', value: `${supportRole}` }
        )
        .setColor('Green');

    return interaction.editReply({ embeds: [embed] });
}
