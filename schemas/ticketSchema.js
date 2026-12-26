const { Schema, model } = require('mongoose');

const ticket = new Schema({
    guildId: { type: String, required: true },
    userId: { type: String, required: true },
    channelId: { type: String, required: true, index: true },
    isClose: { type: Boolean, default: false }
});

module.exports = model('ticketSchema', ticket);
