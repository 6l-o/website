const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

const root = path.resolve(__dirname, '..', '..');
dotenv.config({ path: path.join(root, '.env'), override: false });
const fallbackPath = path.resolve(root, '..', 'data', 'config.json');
const fallback = fs.existsSync(fallbackPath) ? require(fallbackPath) : {};
const mongoUri = process.env.MONGO_URL || fallback.mongo_url;

const models = [
    require('../../models/dmTicketCollection'),
    require('../../models/dmTicketPanel'),
    require('../../models/dmTicket'),
    require('../../models/dmTicketMessage'),
    require('../../models/dmTicketCommand'),
    require('../../models/dmTicketEvent'),
    require('../../models/dmTicketAudit')
];

const collectionNames = [
    'dm_ticket_collections',
    'dm_ticket_panels',
    'dm_tickets',
    'dm_ticket_messages',
    'dm_ticket_commands',
    'dm_ticket_events',
    'dm_ticket_audits',
    'dm_ticket_attachments.files',
    'dm_ticket_attachments.chunks'
];

async function up() {
    const existing = await mongoose.connection.db.listCollections({}, { nameOnly: true }).toArray();
    const names = new Set(existing.map((entry) => entry.name));
    if (names.has('dm_tickets')) {
        await mongoose.connection.db.collection('dm_tickets').updateMany(
            { open_interaction_id: null },
            { $unset: { open_interaction_id: 1 } }
        );
    }
    if (names.has('dm_ticket_messages')) {
        await mongoose.connection.db.collection('dm_ticket_messages').updateMany(
            { source_discord_message_id: null },
            { $unset: { source_discord_message_id: 1 } }
        );
        await mongoose.connection.db.collection('dm_ticket_messages').updateMany(
            { command_id: null },
            { $unset: { command_id: 1 } }
        );
    }
    for (const model of models) await model.syncIndexes();
    console.log('[dm-ticket-migration] Indexes are synchronized.');
}

async function down(force) {
    const existing = await mongoose.connection.db.listCollections({}, { nameOnly: true }).toArray();
    const names = new Set(existing.map((entry) => entry.name));
    let documents = 0;
    for (const name of collectionNames) {
        if (!names.has(name)) continue;
        documents += await mongoose.connection.db.collection(name).estimatedDocumentCount();
    }
    if (documents > 0 && !force) {
        throw new Error(`Refusing to remove ${documents} DM-ticket records. Re-run down with --force only after taking a backup.`);
    }
    for (const name of collectionNames) {
        if (names.has(name)) await mongoose.connection.db.collection(name).drop();
    }
    console.log('[dm-ticket-migration] Standalone DM-ticket collections were removed.');
}

async function main() {
    if (!mongoUri) throw new Error('MONGO_URL or data/config.json mongo_url is required.');
    const direction = process.argv[2] || 'up';
    if (!['up', 'down'].includes(direction)) throw new Error('Usage: node scripts/migrations/dmTicketManagement.js up|down [--force]');
    await mongoose.connect(mongoUri);
    if (direction === 'up') await up();
    else await down(process.argv.includes('--force'));
}

main()
    .catch((error) => {
        console.error('[dm-ticket-migration]', error.message || error);
        process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
