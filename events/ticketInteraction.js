const { ButtonInteraction, Client } = require('discord.js');

const { createTicket } = require('../tickets/createTicket');
const { askToClose, closeTicket } = require('../tickets/closeTicket');
const { askToDelete, deleteTicket } = require('../tickets/deleteTicket');
const { saveTranscript } = require('../tickets/saveTranscript');
const { safely } = require('../utils/replies');

/** What each button does. */
const buttons = new Map([
    ['ticket-button', createTicket],
    ['ticket-close-button', askToClose],
    ['ticket-close-confirm', closeTicket],
    ['ticket-delete-button', askToDelete],
    ['ticket-delete-confirm', deleteTicket],
    ['ticket-transcript-button', saveTranscript]
]);

module.exports = {
    name: 'interactionCreate',
    /**
     * ! Check the order of how you pass parameters in your event handler
     *
     * @param {Client} client
     * @param {ButtonInteraction} interaction
     */
    async execute(client, interaction) {
        if (!interaction.isButton() || !interaction.inCachedGuild()) return;

        const handler = buttons.get(interaction.customId);
        if (handler) await safely(interaction, handler);
    }
};
