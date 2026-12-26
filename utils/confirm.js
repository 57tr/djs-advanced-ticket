const { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');

/** Asks before doing something. Only who pressed the button sees it, and it still works after a restart. */
function askConfirmation(interaction, { question, customId, label }) {
    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(customId)
            .setLabel(label)
            .setStyle(ButtonStyle.Danger)
    );

    return interaction.reply({ content: question, components: [row], flags: MessageFlags.Ephemeral });
}

module.exports = { askConfirmation };
