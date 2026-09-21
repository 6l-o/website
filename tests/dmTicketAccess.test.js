const test = require('node:test');
const assert = require('node:assert/strict');
const {
    SUPPORT_PERMISSIONS,
    MANAGER_PERMISSIONS,
    calculateAdministrator,
    collectionAccess,
    hasTicketOwnerGrant
} = require('../services/ticketAccessService');
const { analyticsCollectionIds } = require('../services/dmTicketAnalyticsService');

test('Discord owner and Administrator role receive administrator access', () => {
    const guild = { id: '10000000000000000', owner_id: '20000000000000000' };
    assert.equal(calculateAdministrator({ user: { id: guild.owner_id }, roles: [] }, guild, []), true);
    assert.equal(calculateAdministrator(
        { user: { id: '30000000000000000' }, roles: ['40000000000000000'] },
        guild,
        [{ id: '40000000000000000', permissions: '8' }]
    ), true);
});

test('existing Ticket Owner grants receive DM management configuration access', () => {
    const userId = '281802393446776833';
    assert.equal(hasTicketOwnerGrant({ manager_users_id: [userId] }, null, userId), true);
    assert.equal(hasTicketOwnerGrant({ owners_id: [userId] }, null, userId), true);
    assert.equal(hasTicketOwnerGrant({ auth_dash: [userId] }, null, userId), true);
    assert.equal(hasTicketOwnerGrant({}, { userId }, userId), true);
    assert.equal(hasTicketOwnerGrant({ manager_users_id: [] }, null, userId), false);
});

test('collection roles produce support and manager scopes without escalation', () => {
    const collection = {
        _id: '507f1f77bcf86cd799439011',
        name: 'Billing',
        support_role_ids: ['50000000000000000'],
        manager_role_ids: ['60000000000000000']
    };
    const support = collectionAccess(collection, new Set(['50000000000000000']), false);
    assert.equal(support.scope, 'support');
    assert.deepEqual(support.permissions, SUPPORT_PERMISSIONS);
    assert.equal(support.permissions.includes('analytics.view'), false);
    const manager = collectionAccess(collection, new Set(['60000000000000000']), false);
    assert.equal(manager.scope, 'manager');
    assert.deepEqual(manager.permissions, MANAGER_PERMISSIONS);
});

test('collection access stays scoped while administrators can see every collection', () => {
    const billing = {
        _id: '507f1f77bcf86cd799439011',
        name: 'Billing',
        support_role_ids: ['50000000000000000'],
        manager_role_ids: ['60000000000000000']
    };
    const appeals = {
        _id: '507f191e810c19729de860ea',
        name: 'Appeals',
        support_role_ids: ['70000000000000000'],
        manager_role_ids: ['80000000000000000']
    };
    const supportRoles = new Set(['50000000000000000']);
    assert.equal(collectionAccess(billing, supportRoles, false)?.scope, 'support');
    assert.equal(collectionAccess(appeals, supportRoles, false), null);
    assert.equal(collectionAccess(billing, new Set(), true)?.scope, 'admin');
    assert.equal(collectionAccess(appeals, new Set(), true)?.scope, 'admin');
});

test('analytics collection filters cannot escape the viewer scope', () => {
    const allowed = '507f1f77bcf86cd799439011';
    const denied = '507f191e810c19729de860ea';
    const access = { isGuildAdmin: false, collections: [{ collectionId: allowed, permissions: ['analytics.view'] }] };
    assert.deepEqual(analyticsCollectionIds(access), [allowed]);
    assert.throws(() => analyticsCollectionIds(access, denied), /analytics access/i);
});
