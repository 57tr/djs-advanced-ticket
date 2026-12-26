const { test, beforeEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const timers = require('node:timers/promises');
const { ChannelType, Client, Collection, PermissionFlagsBits, PermissionsBitField } = require('discord.js');

mock.method(timers, 'setTimeout', async () => {}); // no waiting 3 seconds before deleting

const setupSchema = require('../schemas/setupSchema');
const configSchema = require('../schemas/configSchema');
const ticketSchema = require('../schemas/ticketSchema');
const setup = require('../commands/ticket/setup');
const config = require('../commands/ticket/config');
const event = require('../events/ticketInteraction');

// ── A database in memory, with only what the bot uses ──
const db = new Map([[setupSchema, []], [configSchema, []], [ticketSchema, []]]);
const matching = (model, filter) => db.get(model).filter(doc => Object.entries(filter).every(([key, value]) => doc[key] === value));
for (const model of db.keys()) {
    mock.method(model, 'find', async filter => matching(model, filter));
    mock.method(model, 'findOne', async filter => { const [doc] = matching(model, filter); return doc ? { ...doc } : null; });
    mock.method(model, 'exists', async filter => matching(model, filter)[0] ?? null);
    mock.method(model, 'create', async doc => db.get(model).push({ ...new model(doc).toObject(), ...doc }));
    mock.method(model, 'deleteOne', async filter => { const [doc] = matching(model, filter); if (doc) db.get(model).splice(db.get(model).indexOf(doc), 1); });
    mock.method(model, 'updateOne', async (filter, update, { upsert } = {}) => {
        const [doc] = matching(model, filter);
        if (doc) Object.assign(doc, update);
        else if (upsert) db.get(model).push({ ...filter, ...update });
        return { modifiedCount: doc ? 1 : 0 };
    });
}
const errors = mock.method(console, 'error', () => {});

// ── A server ──
let guild, answers, nextId;
beforeEach(() => {
    for (const model of db.keys()) db.set(model, []);
    answers = [];
    nextId = 1000;
    errors.mock.resetCalls();
    guild = { id: 'guild', name: 'Server', roles: { cache: new Map([['support', {}]]) }, channels: { cache: new Map(), create: async options => createChannel(options) } };
    for (const name of ['panel', 'logs', 'transcripts', 'category']) createChannel({ name }, name);
});
function createChannel(options, id = String(nextId++)) {
    const channel = {
        id, ...options, guild, sent: [], hidden: [], createdAt: new Date(), toString: () => `<#${id}>`,
        async send(message) { if (channel.broken) throw new Error('Missing Access'); channel.sent.push(message); return { id: `message-${nextId++}` }; },
        async delete() { guild.channels.cache.delete(id); },
        permissionOverwrites: { edit: async userId => { channel.hidden.push(userId); } },
        messages: { deleted: [], delete: async messageId => { channel.messages.deleted.push(messageId); } }
    };
    guild.channels.cache.set(id, channel);
    return channel;
}
const createMember = (id, { roles = [], permissions = [] } = {}) => ({
    id, roles: { cache: new Set(roles) }, permissions: new PermissionsBitField(permissions), displayAvatarURL: () => 'https://example.com/a.png',
    user: { id, username: `user${id}`, displayAvatarURL: () => 'https://example.com/a.png', toString: () => `<@${id}>` }
});
const createInteraction = (member, channel, extra) => ({
    client: { user: { id: 'bot' } }, guild, guildId: guild.id, channel, channelId: channel.id, member, user: member.user, deferred: false, replied: false,
    isButton: () => true, inCachedGuild: () => true,
    async deferReply() { this.deferred = true; },
    async deferUpdate() { this.deferred = true; },
    async reply(message) { assert.ok(!this.replied && !this.deferred, 'answered twice'); this.replied = true; answers.push(message); },
    async editReply(message) { assert.ok(this.replied || this.deferred); answers.push(message); },
    ...extra
});
const press = (customId, member, channel, message) => event.execute(null, createInteraction(member, channel, { customId, message }));
const last = () => { const answer = answers.at(-1); return typeof answer === 'string' ? answer : answer.content || answer.embeds[0].data.description; };
const buttonsOf = message => message.components[0].toJSON().components.map(button => button.custom_id);

const runSetup = channel => setup.execute(null, createInteraction(createMember('admin'), channel, {
    options: { getChannel: name => guild.channels.cache.get(name === 'channel' ? channel.id : 'category'), getString: () => null }
}));
const runConfig = (role = 'support') => config.execute(null, createInteraction(createMember('admin'), guild.channels.cache.get('panel'), {
    options: { getChannel: name => guild.channels.cache.get(name === 'logging_channel' ? 'logs' : 'transcripts'), getRole: () => ({ id: role, toString: () => `<@&${role}>` }) }
}));
const openTicket = async member => {
    await press('ticket-button', member, guild.channels.cache.get('panel'), { id: db.get(setupSchema)[0].messageId });
    return guild.channels.cache.get(db.get(ticketSchema).at(-1)?.channelId);
};
const user = createMember('1');
const support = createMember('2', { roles: ['support'] });

test('from the panel to deleting the ticket', async () => {
    const panel = guild.channels.cache.get('panel');
    await runSetup(panel);
    assert.deepEqual(buttonsOf(panel.sent[0]), ['ticket-button']);
    await runConfig();

    const ticket = await openTicket(user);
    assert.equal(ticket.name, 'ticket-user1');
    assert.equal(ticket.type, ChannelType.GuildText);
    assert.equal(ticket.parent, 'category');
    assert.deepEqual(buttonsOf(ticket.sent[0]), ['ticket-close-button', 'ticket-delete-button', 'ticket-transcript-button']);
    assert.match(last(), /Ticket created/);

    await openTicket(user);
    assert.match(last(), /already have a ticket/);
    assert.equal(db.get(ticketSchema).length, 1);

    await press('ticket-close-button', user, ticket);
    assert.deepEqual(buttonsOf(answers.at(-1)), ['ticket-close-confirm']);
    assert.deepEqual(ticket.hidden, [], 'it asks first');
    await press('ticket-close-confirm', user, ticket);
    assert.deepEqual(ticket.hidden, ['1']);
    await press('ticket-close-confirm', support, ticket);
    assert.match(last(), /already \*\*closed/);
    await press('ticket-close-button', support, ticket);
    assert.match(last(), /already \*\*closed/);

    await press('ticket-delete-button', user, ticket);
    assert.match(last(), /support/);
    await press('ticket-delete-confirm', user, ticket);
    assert.ok(guild.channels.cache.has(ticket.id), 'only the staff can delete');
    await press('ticket-delete-button', support, ticket);
    await press('ticket-delete-confirm', support, ticket);
    assert.ok(!guild.channels.cache.has(ticket.id));
    assert.equal(db.get(ticketSchema).length, 0);

    const logs = guild.channels.cache.get('logs').sent.map(message => message.embeds[0].data.fields[0].value);
    assert.deepEqual(logs, ['Ticket: ticket-user1\nAction: Closed', 'Ticket: ticket-user1\nAction: Deleted']);
    assert.equal(errors.mock.callCount(), 0);
});

test('only the person, the support role and the bot can see the ticket', async () => {
    await runSetup(guild.channels.cache.get('panel'));
    await runConfig();
    const create = mock.method(guild.channels, 'create');
    await openTicket(user);
    const overwrites = create.mock.calls[0].arguments[0].permissionOverwrites;
    assert.deepEqual(overwrites.map(({ id, allow, deny }) => [id, Boolean(allow), Boolean(deny)]), [['guild', false, true], ['bot', true, false], ['1', true, false], ['support', true, false]]);

    guild.roles.cache.clear(); // the support role was deleted
    await openTicket(createMember('3'));
    assert.equal(create.mock.calls[1].arguments[0].permissionOverwrites.length, 3);
});

test('a double click creates a single ticket', async () => {
    await runSetup(guild.channels.cache.get('panel'));
    await Promise.all([openTicket(user), openTicket(user), openTicket(user)]);
    assert.equal(db.get(ticketSchema).length, 1);
    assert.deepEqual(buttonsOf(guild.channels.cache.get(db.get(ticketSchema)[0].channelId).sent[0]), ['ticket-close-button', 'ticket-delete-button'], 'no transcripts without /config');
});

test('when something fails there is an answer and nothing is left halfway', async () => {
    await runConfig();
    assert.match(last(), /have not created a ticket system/);

    await runSetup(guild.channels.cache.get('panel'));
    const create = guild.channels.create;
    guild.channels.create = async options => Object.assign(await create(options), { broken: true });
    await openTicket(user);
    assert.match(last(), /Something went wrong/);
    assert.equal(db.get(ticketSchema).length, 0);
    assert.equal(guild.channels.cache.size, 4, 'the broken ticket was deleted');

    guild.channels.create = create;
    assert.ok(await openTicket(user), 'and they can try again');

    await runConfig();
    guild.channels.cache.delete('logs');
    const [{ channelId }] = db.get(ticketSchema);
    await press('ticket-close-confirm', support, guild.channels.cache.get(channelId));
    assert.equal(db.get(ticketSchema)[0].isClose, true, 'without a log channel it is closed anyway');

    const before = answers.length;
    await press('another-button', user, guild.channels.cache.get('panel'));
    assert.equal(answers.length, before, 'the buttons of your other systems are ignored');
    await press('ticket-close-button', user, guild.channels.cache.get('panel'));
    assert.match(last(), /not a ticket/);
});

test('/setup again replaces the panel, but keeps the old one if the new one fails', async () => {
    const panel = guild.channels.cache.get('panel');
    await runSetup(panel);
    const [{ messageId }] = db.get(setupSchema);

    const other = createChannel({ name: 'other', broken: true }, 'other');
    await runSetup(other);
    assert.match(last(), /can't send messages/);
    assert.deepEqual([db.get(setupSchema)[0].messageId, panel.messages.deleted], [messageId, []]);

    other.broken = false;
    await runSetup(other);
    assert.deepEqual(panel.messages.deleted, [messageId]);
    assert.equal(db.get(setupSchema).length, 1);

    await press('ticket-button', user, panel, { id: messageId });
    assert.match(last(), /no longer active/);
    await runConfig('guild');
    assert.match(last(), /@everyone/);
    for (const { data } of [setup, config]) assert.equal(data.toJSON().default_member_permissions, String(PermissionFlagsBits.Administrator));
});

test('the transcript has the messages of the ticket', async () => {
    await runSetup(guild.channels.cache.get('panel'));
    await runConfig();

    // Real discord.js objects: the transcripts library reads a lot of things from them.
    const client = new Client({ intents: [] });
    const realGuild = client.guilds._add({ id: '1', name: 'Server', channels: [], roles: [{ id: '1', name: '@everyone', permissions: '0', colors: {} }], members: [], emojis: [], stickers: [] });
    const ticket = client.channels._add({ id: '2', type: ChannelType.GuildText, name: 'ticket-user1' }, realGuild);
    const messages = new Collection(['Hello, I need help', 'Sure <script>alert(1)</script>'].map((content, i) => [String(i), ticket.messages._add({
        id: String(1300000000000000000n + BigInt(i)), channel_id: '2', content, author: { id: '5', username: 'user1', discriminator: '0', avatar: null }, timestamp: new Date().toISOString(), attachments: [], embeds: [], mentions: [], mention_roles: [], type: 0
    })]));
    ticket.messages.fetch = async () => messages;
    const destination = guild.channels.cache.get('transcripts');

    await press('ticket-transcript-button', user, ticket);
    assert.equal(destination.sent.length, 0, 'only the staff can');
    await press('ticket-transcript-button', support, ticket);
    assert.equal(errors.mock.callCount(), 0, String(errors.mock.calls[0]?.arguments[1]?.stack));
    const [file] = destination.sent[0].files;
    const html = file.attachment.toString();
    assert.equal(file.name, 'ticket-user1.html');
    assert.match(html, /Hello, I need help/);
    assert.doesNotMatch(html, /<script>alert/);
    assert.match(last(), /Ticket saved/);
    client.destroy();
});
