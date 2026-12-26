const { PermissionFlagsBits } = require('discord.js');

/** Administrators, and whoever has the support role chosen in /config. */
function isStaff(member, config) {
    return member.permissions.has(PermissionFlagsBits.Administrator)
        || Boolean(config && member.roles.cache.has(config.supportRoleId));
}

module.exports = { isStaff };
