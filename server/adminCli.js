// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import http from 'node:http';
import readline from 'node:readline/promises';

const USAGE = `BlockBattle admin commands (talks to the running server)

  admin.sh grant  <item>... (--user NAME... | --all) [--where ITEM | --where-not ITEM] [--reason TEXT] [--yes]
  admin.sh revoke <item>... (--user NAME... | --all) [--where ITEM | --where-not ITEM] [--reason TEXT] [--yes]
  admin.sh show <NAME>          a player's save, admin revision and removals
  admin.sh count <item>         how many accounts have it
  admin.sh items [filter]       every item you can grant or revoke
  admin.sh reset-password <NAME> [--reason TEXT] [--yes]
                                gives the account a temporary password and signs out all of its devices;
                                the player has to pick a new password after logging in with it

Items:
  ALPHA_TESTER                          any achievement id (same as achievement:ALPHA_TESTER)
  unlock:rockman:SAND                   a variant's unlock achievement
  mastery:rockman                       the mastery achievement and all of its CPU wins (gold skins come with it)
  botmaster:HARD                        a BOT MASTER level and all of its CPU wins
  botWin:HARD:rockman:SAND              one BOT MASTER win ("VERY HARD" needs quotes)
  masteryWin:rockman:rockman:SAND       one mastery win (as rockman, beat rockman:SAND)

Without --yes nothing changes: it only shows who would be changed.
Every real change backs up accounts.json first and goes in admin-log.jsonl.
Removals stick: the server also strips them from that player's other devices when they sync.`;

function fail(message) {
    console.error(message);
    process.exit(1);
}

function request(socketPath, route, body) {
    return new Promise((resolve, reject) => {
        const payload = JSON.stringify(body);
        const call = http.request({
            socketPath,
            path: route,
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
        }, response => {
            const chunks = [];
            response.on('data', chunk => chunks.push(chunk));
            response.on('end', () => {
                try {
                    resolve({ status: response.statusCode, body: JSON.parse(Buffer.concat(chunks).toString('utf8')) });
                } catch (error) {
                    reject(error);
                }
            });
        });
        call.on('error', reject);
        call.end(payload);
    });
}

function parseChange(args) {
    const options = { items: [], users: [], all: false, where: null, reason: '', yes: false };
    for (let index = 0; index < args.length; index++) {
        const arg = args[index];
        const next = () => {
            index += 1;
            if (index >= args.length) fail(`${arg} needs a value`);
            return args[index];
        };
        if (arg === '--user') options.users.push(next());
        else if (arg === '--all') options.all = true;
        else if (arg === '--where') options.where = { item: next(), has: true };
        else if (arg === '--where-not') options.where = { item: next(), has: false };
        else if (arg === '--reason') options.reason = next();
        else if (arg === '--yes') options.yes = true;
        else if (arg.startsWith('--')) fail(`Unknown option ${arg}\n\n${USAGE}`);
        else options.items.push(arg);
    }
    if (!options.items.length) fail(`Name at least one item.\n\n${USAGE}`);
    if (!options.all && !options.users.length) fail('Pick players with --user NAME (repeatable) or --all.');
    if (options.all && options.users.length) fail('Use --user or --all, not both.');
    return options;
}

const ERRORS = {
    bad_item: reply => `Unknown item: ${reply.item}. Run "admin.sh items" to see them.`,
    bad_where: reply => `--where needs exactly one item (not a shortcut that expands to many): ${reply.item}`,
    no_users: () => 'No players picked.',
    not_found: () => 'No account with that name.',
    unknown_command: () => 'The server doesn\'t know that command. Is it up to date?'
};

function check(reply) {
    if (reply.status === 200) return reply.body;
    const explain = ERRORS[reply.body.error];
    if (explain) fail(explain(reply.body));
    fail(`Server said: ${JSON.stringify(reply.body)}`);
}

function shortList(list, max) {
    let more = '';
    if (list.length > max) more = ' ...';
    return `${list.slice(0, max).join(', ')}${more}`;
}

function describeChange(result) {
    let verb;
    if (result.action === 'grant') {
        verb = 'get';
    } else {
        verb = 'lose';
    }
    console.log(`Items (${result.keys.length}): ${shortList(result.keys, 8)}`);
    console.log(`Accounts matched: ${result.targeted}`);
    if (result.missing.length) console.log(`No account named: ${result.missing.join(', ')}`);
    console.log(`Accounts that would ${verb} something: ${result.changed.length}`);
    if (result.changed.length) console.log(`  ${shortList(result.changed, 40)}`);
}

async function confirmAll(options, count) {
    if (!options.all) return true;
    const ask = readline.createInterface({ input: process.stdin, output: process.stdout });
    const answer = await ask.question(`This changes ${count} account(s). Type ALL to go ahead: `);
    ask.close();
    return answer.trim() === 'ALL';
}

async function runChange(socketPath, action, args) {
    const options = parseChange(args);
    const body = { items: options.items, users: options.users, all: options.all, where: options.where, reason: options.reason };
    const preview = check(await request(socketPath, `/${action}`, { ...body, dryRun: true }));
    describeChange(preview);
    if (!options.yes) {
        console.log('\nDry run: nothing changed. Add --yes to do it.');
        return;
    }
    if (!preview.changed.length) {
        console.log('\nNothing to change.');
        return;
    }
    if (!(await confirmAll(options, preview.changed.length))) {
        console.log('Stopped. Nothing changed.');
        return;
    }
    const done = check(await request(socketPath, `/${action}`, { ...body, dryRun: false }));
    console.log(`\nDone: ${done.changed.length} account(s) changed. Online players get it right away, everyone else within 30 seconds of opening the game.`);
    if (done.backup) console.log(`Backup: ${done.backup}`);
}

async function runResetPassword(socketPath, args) {
    let name = null;
    let reason = '';
    let yes = false;
    for (let index = 0; index < args.length; index++) {
        const arg = args[index];
        if (arg === '--yes') {
            yes = true;
        } else if (arg === '--reason') {
            index += 1;
            if (index >= args.length) fail('--reason needs a value');
            reason = args[index];
        } else if (arg.startsWith('--')) {
            fail(`Unknown option ${arg}\n\n${USAGE}`);
        } else if (name === null) {
            name = arg;
        } else {
            fail('Reset one account at a time.');
        }
    }
    if (!name) fail('admin.sh reset-password <NAME> [--reason TEXT] [--yes]');
    const preview = check(await request(socketPath, '/reset-password', { name, dryRun: true }));
    console.log(`Account: ${preview.name}`);
    if (!yes) {
        console.log('\nDry run: nothing changed. Add --yes to reset this password.');
        return;
    }
    const done = check(await request(socketPath, '/reset-password', { name, reason, dryRun: false }));
    console.log(`\nTemporary password for ${done.name}: ${done.password}`);
    console.log('Every device on this account is signed out now. Their progress stays on each device and merges back when they log in.');
    console.log('After logging in with it, they have to pick a new password. Send it to them privately. It is not saved anywhere else.');
    if (done.backup) console.log(`Backup: ${done.backup}`);
}

async function main() {
    const socketPath = process.env.BB_ADMIN_SOCKET;
    const [command, ...args] = process.argv.slice(2);
    if (!command || command === 'help' || command === '--help') {
        console.log(USAGE);
        return;
    }
    if (command === 'grant' || command === 'revoke') {
        await runChange(socketPath, command, args);
    } else if (command === 'show') {
        if (!args[0]) fail('admin.sh show <NAME>');
        const found = check(await request(socketPath, '/show', { name: args.join(' ') }));
        console.log(JSON.stringify(found, null, 2));
    } else if (command === 'count') {
        if (!args[0]) fail('admin.sh count <item>');
        const counted = check(await request(socketPath, '/count', { item: args[0] }));
        console.log(`${counted.item}: ${counted.has} of ${counted.total} accounts`);
    } else if (command === 'reset-password') {
        await runResetPassword(socketPath, args);
    } else if (command === 'items') {
        const listed = check(await request(socketPath, '/items', {}));
        const filter = (args[0] ?? '').toLowerCase();
        console.log(`Shortcuts: ${listed.shortcuts.join('  ')}\n`);
        listed.items.filter(item => item.toLowerCase().includes(filter)).forEach(item => console.log(item));
    } else {
        fail(`Unknown command ${command}\n\n${USAGE}`);
    }
}

main().catch(error => {
    if (error.code === 'ENOENT' || error.code === 'ECONNREFUSED') {
        fail(`Can't reach the server's admin socket at ${process.env.BB_ADMIN_SOCKET}. Is the server running?`);
    }
    if (error.code === 'EACCES') fail('No permission to use the admin socket. Run this as the server\'s user (the script tries sudo for you).');
    fail(error.stack ?? error.message);
});
