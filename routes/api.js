const express = require('express');
const { getAccessibleGuilds, assertGuildAccess } = require('../services/guildService');
const {
    getGuildOverview,
    getGuildConfigSummary,
    updateGuildPrefix,
    getModuleSettings
} = require('../services/systemService');
const {
    getGuildCommands,
    updateGuildCommand
} = require('../services/commandService');
const { getGuildResources } = require('../services/resourceService');
const {
    getGuildLogging,
    updateGuildLogModule
} = require('../services/loggingService');
const {
    getGuildWelcome,
    updateGuildWelcome
} = require('../services/welcomeService');
const {
    getGuildNewAccounts,
    updateGuildNewAccounts
} = require('../services/newAccountsService');
const {
    getGuildRoleSettings,
    updateGuildRoleSettings
} = require('../services/roleSettingsService');
const {
    getGuildLevelingRoles,
    updateGuildLevelingRoles
} = require('../services/levelingService');
const {
    getGuildProtections,
    updateGuildProtections
} = require('../services/protectionService');
const {
    getGuildEmbedBuilders,
    createGuildEmbedBuilder,
    updateGuildEmbedBuilder,
    deleteGuildEmbedBuilder,
    sendEmbedBuilderToChannel
} = require('../services/embedBuilderService');
const { invalidateAllowedUsersCache } = require('../config/allowedUsers');

const router = express.Router();

router.get('/me', (req, res) => {
    const user = req.user;
    res.json({
        id: user.id,
        username: user.username,
        discriminator: user.discriminator,
        globalName: user.globalName,
        avatar: user.avatar
    });
});

router.get('/guilds', async (req, res, next) => {
    try {
        const guilds = await getAccessibleGuilds(req.user);
        res.json({ guilds });
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/overview', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const overview = await getGuildOverview(guildId);
        res.json({ overview });
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/config', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const summary = await getGuildConfigSummary(guildId);
        res.json({ config: summary });
    } catch (error) {
        next(error);
    }
});

router.put('/guild/:guildId/settings/prefix', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        const { prefix } = req.body;

        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }
        if (!prefix || typeof prefix !== 'string') {
            return res.status(400).json({ error: 'prefix is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const updated = await updateGuildPrefix(guildId, prefix);
        res.json({ success: true, prefix: updated?.prefix || prefix });
    } catch (error) {
        if (error.message && error.message.includes('Prefix must')) {
            return res.status(400).json({ error: error.message });
        }
        next(error);
    }
});

router.get('/guild/:guildId/modules', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const modules = await getModuleSettings(guildId);
        res.json({ modules });
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/commands', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const commands = await getGuildCommands(guildId);
        res.json({ commands });
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/resources', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const resources = await getGuildResources(guildId);
        res.json({ resources });
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/embed-builders', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const builders = await getGuildEmbedBuilders(guildId);
        res.json({ builders });
    } catch (error) {
        next(error);
    }
});

router.post('/guild/:guildId/embed-builders', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        const payload = req.body;

        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const builder = await createGuildEmbedBuilder(guildId, payload);
        res.status(201).json({ builder });
    } catch (error) {
        if (error.message && error.message.includes('Maximum')) {
            return res.status(400).json({ error: error.message });
        }
        next(error);
    }
});

router.put('/guild/:guildId/embed-builders/:builderId', async (req, res, next) => {
    try {
        const { guildId, builderId } = req.params;
        const payload = req.body;

        if (!guildId || !builderId) {
            return res.status(400).json({ error: 'guildId and builderId are required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const builder = await updateGuildEmbedBuilder(guildId, builderId, payload);
        res.json({ builder });
    } catch (error) {
        if (error.message && error.message.includes('not found')) {
            return res.status(404).json({ error: error.message });
        }
        next(error);
    }
});

router.delete('/guild/:guildId/embed-builders/:builderId', async (req, res, next) => {
    try {
        const { guildId, builderId } = req.params;

        if (!guildId || !builderId) {
            return res.status(400).json({ error: 'guildId and builderId are required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        await deleteGuildEmbedBuilder(guildId, builderId);
        res.status(204).send();
    } catch (error) {
        if (error.message && error.message.includes('not found')) {
            return res.status(404).json({ error: error.message });
        }
        next(error);
    }
});

router.post('/guild/:guildId/embed-builders/:builderId/send', async (req, res, next) => {
    try {
        const { guildId, builderId } = req.params;
        const { channelId } = req.body || {};

        if (!guildId || !builderId) {
            return res.status(400).json({ error: 'guildId and builderId are required' });
        }
        if (!channelId) {
            return res.status(400).json({ error: 'channelId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const result = await sendEmbedBuilderToChannel(guildId, builderId, channelId);
        res.json({ success: true, result });
    } catch (error) {
        if (error.message && (error.message.includes('not found') || error.message.includes('required'))) {
            return res.status(400).json({ error: error.message });
        }
        next(error);
    }
});

router.get('/guild/:guildId/logging', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const logging = await getGuildLogging(guildId);
        res.json({ logging });
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/welcome', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const welcome = await getGuildWelcome(guildId);
        res.json({ welcome });
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/new-accounts', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const newAccounts = await getGuildNewAccounts(guildId);
        res.json({ newAccounts });
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/roles', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const { roles, reasons } = await getGuildRoleSettings(guildId);
        res.json({ roles, reasons });
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/leveling/roles', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const roleRewards = await getGuildLevelingRoles(guildId);
        res.json({ roleRewards });
    } catch (error) {
        next(error);
    }
});

router.put('/guild/:guildId/leveling/roles', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        const payload = req.body;

        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const roleRewards = await updateGuildLevelingRoles(guildId, payload);
        res.json({ roleRewards });
    } catch (error) {
        if (error.message && /level|role|configure/i.test(error.message)) {
            return res.status(400).json({ error: error.message });
        }
        next(error);
    }
});

router.get('/guild/:guildId/protections', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const protections = await getGuildProtections(guildId);
        res.json({ protections });
    } catch (error) {
        next(error);
    }
});

router.put('/guild/:guildId/commands/:commandName', async (req, res, next) => {
    try {
        const { guildId, commandName } = req.params;

        if (!guildId || !commandName) {
            return res.status(400).json({ error: 'guildId and commandName are required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const updated = await updateGuildCommand(guildId, commandName, req.body || {});
        res.json({ success: true, command: updated });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ error: error.message });
        }
        next(error);
    }
});

router.put('/guild/:guildId/logging/:moduleName', async (req, res, next) => {
    try {
        const { guildId, moduleName } = req.params;

        if (!guildId || !moduleName) {
            return res.status(400).json({ error: 'guildId and moduleName are required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const module = await updateGuildLogModule(guildId, moduleName, req.body || {});
        res.json({ success: true, module });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ error: error.message });
        }
        next(error);
    }
});

router.put('/guild/:guildId/welcome', async (req, res, next) => {
    try {
        const { guildId } = req.params;

        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const welcome = await updateGuildWelcome(guildId, req.body || {});
        res.json({ success: true, welcome });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ error: error.message });
        }
        next(error);
    }
});

router.put('/guild/:guildId/new-accounts', async (req, res, next) => {
    try {
        const { guildId } = req.params;

        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const newAccounts = await updateGuildNewAccounts(guildId, req.body || {});
        res.json({ success: true, newAccounts });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ error: error.message });
        }
        next(error);
    }
});

router.put('/guild/:guildId/roles', async (req, res, next) => {
    try {
        const { guildId } = req.params;

        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const { roles, reasons } = await updateGuildRoleSettings(guildId, req.body || {});
        res.json({ success: true, roles, reasons });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ error: error.message });
        }
        if (error.message === 'Guild configuration not found') {
            return res.status(404).json({ error: error.message });
        }
        next(error);
    }
});

router.put('/guild/:guildId/protections', async (req, res, next) => {
    try {
        const { guildId } = req.params;

        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        if (config.protections?.ownerprot && !config.__access?.isOwner) {
            return res.status(403).json({ error: 'Only the guild owner can modify protections while owner guard is enabled' });
        }

    const protections = await updateGuildProtections(guildId, req.body || {});
    invalidateAllowedUsersCache();
        res.json({ success: true, protections });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ error: error.message });
        }
        next(error);
    }
});

module.exports = router;
