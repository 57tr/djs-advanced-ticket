const { Schema, model } = require('mongoose');

/** The panel of each server: where it is and where its tickets are created. */
const setup = new Schema({
    guildId: { type: String, required: true, unique: true },
    channelId: { type: String, required: true },
    categoryId: { type: String, required: true },
    messageId: { type: String },
    embedDescription: { type: String }
});

module.exports = model('setupSchema', setup);
