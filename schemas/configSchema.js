const { Schema, model } = require('mongoose');

/** The optional settings of each server: support role, logs and transcripts. */
const config = new Schema({
    guildId: { type: String, required: true, unique: true },
    channelTranscript: { type: String, required: true },
    channelLog: { type: String, required: true },
    supportRoleId: { type: String, required: true }
});

module.exports = model('configSchema', config);
