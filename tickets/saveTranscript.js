const { MessageFlags } = require('discord.js');
const { createTranscript } = require('discord-html-transcripts');

const configSchema = require('../schemas/configSchema');
const { replyError } = require('../utils/replies');
const { isStaff } = require('../utils/staff');

/** 📝 button: saves the whole conversation as an HTML file in the transcripts channel. */
async function saveTranscript(interaction) {
    const { guild, channel, member, user } = interaction;

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const config = await configSchema.findOne({ guildId: guild.id });
    if (!isStaff(member, config)) return replyError(interaction, 'You need the **support** role or the **administrator** permission to save a transcript.');

    const destination = guild.channels.cache.get(config?.channelTranscript);
    if (!destination) return replyError(interaction, 'There is no transcripts channel. Choose one with `/config`.');

    await interaction.editReply(`⌛ Saving ticket in the channel: ${destination}...`);

    const transcript = await createTranscript(channel, {
        limit: -1, // All the messages
        filename: `${channel.name}.html`
    });

    await destination.send({
        content: `Ticket saved **${channel.name}** by **${user.username} - (${user.id})**:`,
        files: [transcript]
    });

    return interaction.editReply(`✅ Ticket saved on the channel: ${destination}.`);
}

module.exports = { saveTranscript };
