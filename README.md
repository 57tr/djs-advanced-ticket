<p align="center">
  <img src="https://github.com/57tr/djs-advanced-ticket/assets/96021196/0b275415-dec1-4f5e-ae0f-ad6a0ab5dc37" alt="djs-advanced-ticket">
</p>

<h1 align="center">djs-advanced-ticket</h1>

<p align="center">An advanced ticket system with transcripts for discord.js bots. Easy to use and adapt, you can choose its channels, category and support role.</p>

<p align="center">
  <a href="https://github.com/57tr/djs-advanced-ticket/stargazers"><img src="https://img.shields.io/github/stars/57tr/djs-advanced-ticket?style=for-the-badge" alt="Stars"></a>
  <a href="https://github.com/57tr"><img src="https://img.shields.io/github/followers/57tr?style=for-the-badge" alt="Followers"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/57tr/djs-advanced-ticket?style=for-the-badge" alt="License"></a>
</p>

## Features

- Tickets with a button, one open ticket per member.
- Private channels: only the member, the support role and the bot can see them.
- Close, delete and transcript buttons, with confirmation before closing or deleting.
- Transcripts of the whole conversation in an HTML file.
- Logs of who closed or deleted each ticket.
- Works in several servers at once, each one with its own settings.
- Everything works after restarting the bot.

## Preview

https://github.com/57tr/djs-advanced-ticket/assets/96021196/184e3378-3c29-4290-9042-af16a5f29d09

## Requirements

- [Node.js](https://nodejs.org) 20.19 or newer.
- A [MongoDB](https://www.mongodb.com) database.
- A [discord.js](https://discord.js.org) v14 bot that already loads its own commands and events. This is not a complete bot, it is a system to add to yours.

## Installation

**1.** Copy the `commands`, `events`, `schemas`, `tickets` and `utils` folders to the root directory of your bot.

**2.** Install the dependencies:

```bash
npm i discord.js@14 mongoose@9 discord-html-transcripts@3.2.0 --save-exact
```

Don't update `discord-html-transcripts` to 3.3.0, its author marked that version as broken. Version 3.2.0 uses an old `undici` with known vulnerabilities, so add this to your `package.json` and run `npm i` again:

```json
"overrides": {
  "discord-html-transcripts": {
    "undici": "^6.29.2"
  }
}
```

**3.** Connect your bot to MongoDB, in your `index.js` or in your ready event:

```js
const { connect } = require('mongoose');

connect(process.env.MONGO_URI)
    .then(() => console.log('Successfully connected to MongoDB!'))
    .catch((error) => console.error('Error connecting to MongoDB!', error));
```

**4.** Restart the bot, register the slash commands and run `/setup`.

> [!IMPORTANT]
> Your handler has to call `execute(client, interaction)`. If yours passes the parameters in another order, change it in the commands and events. If you put the files in other folders, change the paths of the `require`.

## Commands

Only administrators can use them.

| Command | What it does |
| --- | --- |
| `/setup <channel> <category> [description]` | Sends the ticket panel to the channel and chooses the category of the tickets |
| `/config <transcription_channel> <logging_channel> <support_role>` | Optional. Turns on transcripts and logs, and chooses the support role |

## Bot permissions

| Type | Needed |
| --- | --- |
| Permissions | `Manage Channels`, `Manage Roles`, `View Channel`, `Send Messages`, `Read Message History`, `Embed Links`, `Attach Files` |
| Intents | `Guilds`, `GuildMessages`, `MessageContent` |

Without `MessageContent`, which you turn on in the [Developer Portal](https://discord.com/developers/applications), the transcripts come out empty.

## Structure

| Folder | What it has |
| --- | --- |
| `commands/ticket` | `/setup` and `/config` |
| `events` | Receives the buttons and calls the right function |
| `schemas` | What is saved in the database |
| `tickets` | One file per action: create, close, delete and transcript |
| `utils` | Confirmations, logs, permissions and error messages |

## Updating from v1

- Replace all the files and copy the new `tickets` and `utils` folders.
- Your panel, your settings and your open tickets are kept.

## Contributing

Found a bug? [Open an issue](https://github.com/57tr/djs-advanced-ticket/issues). If you want to contribute, fork the project, make your changes, check that `npm test` passes and create a pull request.

## License

[MIT](LICENSE) © [57tr](https://github.com/57tr)
